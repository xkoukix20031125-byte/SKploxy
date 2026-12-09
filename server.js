const express = require("express");
const cheerio = require("cheerio");
const crypto = require("node:crypto");
const net = require("node:net");
const { URL } = require("node:url");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOSTS = (process.env.ALLOWED_HOSTS || "")
  .split(",")
  .map((x) => x.trim().toLowerCase().replace(/^\*\./, ""))
  .filter(Boolean);

const sessions = new Map();
const SESSION_TTL = 6 * 60 * 60 * 1000;
const MAX_BODY = 12 * 1024 * 1024;
const FETCH_TIMEOUT = 18000;

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(express.static("public", { etag: true, maxAge: "1h" }));

function isPrivateAddress(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  const family = net.isIP(h);
  if (family === 4) {
    const p = h.split(".").map(Number);
    return p[0] === 10 || p[0] === 127 || p[0] === 0 ||
      (p[0] === 169 && p[1] === 254) ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) || p[0] >= 224;
  }
  if (family === 6) {
    return h === "::1" || h.startsWith("fc") || h.startsWith("fd") ||
      h.startsWith("fe80:") || h === "::";
  }
  return false;
}

function validateTarget(raw) {
  let target;
  try { target = new URL(raw); } catch { throw new Error("有効なURLを入力してください。"); }
  if (!["http:", "https:"].includes(target.protocol)) throw new Error("HTTP/HTTPSのみ利用できます。");
  if (target.username || target.password) throw new Error("URLにユーザー名やパスワードは含められません。");
  if (target.port && !["80", "443"].includes(target.port)) throw new Error("80/443以外のポートには接続できません。");

  const hostname = target.hostname.toLowerCase();
  if (isPrivateAddress(hostname)) throw new Error("ローカル・プライベートネットワークには接続できません。");
  const allowed = HOSTS.some((entry) => hostname === entry || hostname.endsWith("." + entry));
  if (!allowed) {
    throw new Error(HOSTS.length
      ? `接続先 ${hostname} は許可リストにありません。Renderの ALLOWED_HOSTS にドメインを追加してください。`
      : "管理者が Render の ALLOWED_HOSTS に許可ドメインを設定する必要があります。");
  }
  return target;
}

function getSession(req, res) {
  let id = req.cookies?.nphsid;
  let session = id && sessions.get(id);
  if (!session || Date.now() - session.lastSeen > SESSION_TTL) {
    id = crypto.randomBytes(24).toString("hex");
    session = { cookies: new Map(), lastSeen: Date.now() };
    sessions.set(id, session);
    res.cookie("nphsid", id, {
      httpOnly: true, secure: true, sameSite: "lax",
      maxAge: SESSION_TTL, path: "/"
    });
  }
  session.lastSeen = Date.now();
  return session;
}

// Minimal cookie parser; the session cookie is only used for the allowlisted
// target origin. Cookies are in memory and disappear when the Render instance restarts.
app.use((req, _res, next) => {
  req.cookies = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) req.cookies[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  next();
});

function cookieHeader(session, origin) {
  const jar = session.cookies.get(origin);
  if (!jar) return "";
  const pairs = [];
  for (const [name, item] of jar) {
    if (item.expires && item.expires < Date.now()) { jar.delete(name); continue; }
    pairs.push(`${name}=${item.value}`);
  }
  return pairs.join("; ");
}

function storeCookies(session, origin, response) {
  const setCookies = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : (response.headers.get("set-cookie") ? [response.headers.get("set-cookie")] : []);
  if (!setCookies.length) return;
  let jar = session.cookies.get(origin);
  if (!jar) { jar = new Map(); session.cookies.set(origin, jar); }

  for (const line of setCookies) {
    const parts = line.split(";").map((x) => x.trim());
    const first = parts.shift();
    const i = first.indexOf("=");
    if (i <= 0) continue;
    const name = first.slice(0, i);
    const value = first.slice(i + 1);
    const lower = parts.join(";").toLowerCase();
    if (/max-age=0/.test(lower) || /expires=thu, 01 jan 1970/i.test(lower)) {
      jar.delete(name);
      continue;
    }
    const maxAge = lower.match(/max-age=(\d+)/);
    jar.set(name, {
      value,
      expires: maxAge ? Date.now() + Number(maxAge[1]) * 1000 : null
    });
  }
}

async function fetchTarget(rawUrl, session, method = "GET", extraHeaders = {}) {
  let current = validateTarget(rawUrl);
  for (let hop = 0; hop < 6; hop++) {
    const headers = {
      "User-Agent": "Mozilla/5.0 (compatible; NodeProxyHub/2.0; +https://render.com)",
      "Accept": extraHeaders.accept || "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": extraHeaders["accept-language"] || "ja,en-US;q=0.8,en;q=0.6"
    };
    const cookies = cookieHeader(session, current.origin);
    if (cookies) headers.Cookie = cookies;
    if (extraHeaders.range) headers.Range = extraHeaders.range;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    let response;
    try {
      response = await fetch(current, { method, headers, redirect: "manual", signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    storeCookies(session, current.origin, response);

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) return { response, target: current };
      current = validateTarget(new URL(location, current).toString());
      if (response.status === 303 || ((response.status === 301 || response.status === 302) && method !== "GET")) {
        method = "GET";
      }
      continue;
    }
    return { response, target: current };
  }
  throw new Error("リダイレクト回数が上限を超えました。");
}

function proxyUrl(raw, base) {
  const value = raw.trim();
  if (!value || value.startsWith("#") || /^(data:|blob:|javascript:|mailto:|tel:)/i.test(value)) return raw;
  try {
    const absolute = new URL(value, base);
    if (!["http:", "https:"].includes(absolute.protocol)) return raw;
    return `/_proxy?url=${encodeURIComponent(absolute.toString())}`;
  } catch {
    return raw;
  }
}

function rewriteCss(css, base) {
  return css
    .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (_m, q, u) => `url("${proxyUrl(u, base)}")`)
    .replace(/@import\s+(?:url\()?(['"])(.*?)\1\)?/gi, (_m, q, u) => `@import url("${proxyUrl(u, base)}")`);
}

function rewriteHtml(html, base) {
  const $ = cheerio.load(html, { decodeEntities: false });
  $("base").remove();

  const urlAttrs = ["src", "href", "poster", "data-src", "data-original"];
  $("*").each((_i, el) => {
    for (const attr of urlAttrs) {
      const value = $(el).attr(attr);
      if (value) $(el).attr(attr, proxyUrl(value, base));
    }
    const style = $(el).attr("style");
    if (style) $(el).attr("style", rewriteCss(style, base));
    const srcset = $(el).attr("srcset");
    if (srcset) {
      const rewritten = srcset.split(",").map((part) => {
        const bits = part.trim().split(/\s+/);
        bits[0] = proxyUrl(bits[0], base);
        return bits.join(" ");
      }).join(", ");
      $(el).attr("srcset", rewritten);
    }
  });

  $("style").each((_i, el) => $(el).text(rewriteCss($(el).text(), base)));

  // This proxy is intentionally read-only: remote scripts and form submissions
  // are disabled to avoid running untrusted code on the proxy's origin or relaying passwords.
  $("script").remove();
  $("form").each((_i, el) => {
    $(el).replaceWith($(el).contents());
  });
  $("button[type=submit],input[type=submit],input[type=image]").prop("disabled", true);
  $("meta[http-equiv='Content-Security-Policy']").remove();

  $("body").prepend(
    '<div style="position:sticky;top:0;z-index:2147483647;background:#14253a;color:#e8f0ff;padding:7px 10px;font:12px sans-serif;border-bottom:1px solid #38516d">Node Proxy Hub · 読み取りモード（JavaScript・フォーム送信は無効）</div>'
  );
  return $.html();
}

function sendError(res, error) {
  const status = error.name === "AbortError" ? 504 : 400;
  res.status(status).type("text/plain; charset=utf-8").send(`Proxy error: ${error.message || "request failed"}`);
}

app.get("/health", (_req, res) => res.json({ ok: true, service: "node-proxy-hub", version: "2.0.0" }));

app.get("/browse", (req, res) => {
  if (!req.query.url) return res.status(400).send("URLを入力してください。");
  res.redirect(`/_proxy?url=${encodeURIComponent(String(req.query.url))}`);
});

app.get("/_proxy", async (req, res) => {
  try {
    if (!req.query.url) return res.status(400).send("url パラメータが必要です。");
    const session = getSession(req, res);
    const { response, target } = await fetchTarget(String(req.query.url), session, "GET", {
      accept: req.headers.accept || undefined,
      "accept-language": req.headers["accept-language"],
      range: req.headers.range
    });
    const contentType = response.headers.get("content-type") || "application/octet-stream";
    const type = contentType.toLowerCase();

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (location) return res.redirect(302, `/_proxy?url=${encodeURIComponent(new URL(location, target).toString())}`);
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BODY) return res.status(413).send("ファイルが大きすぎます（上限12MB）。");

    res.status(response.status);
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "no-referrer");
    res.set("Cache-Control", "no-store");

    if (type.includes("text/html") || type.includes("application/xhtml")) {
      res.set("Content-Type", "text/html; charset=utf-8");
      return res.send(rewriteHtml(bytes.toString("utf8"), target.toString()));
    }
    if (type.includes("text/css")) {
      res.set("Content-Type", contentType);
      return res.send(rewriteCss(bytes.toString("utf8"), target.toString()));
    }
    if (type.startsWith("image/") || type.startsWith("font/") ||
        type.includes("javascript") || type.includes("ecmascript") ||
        type.includes("application/octet-stream") || type.includes("application/pdf") ||
        type.includes("text/plain") || type.includes("xml")) {
      res.set("Content-Type", contentType);
      return res.send(bytes);
    }
    res.status(415).type("text/plain").send(`未対応のコンテンツ形式です: ${contentType}`);
  } catch (error) {
    sendError(res, error);
  }
});

// JSON API relay retained from version 1.0. Only allowlisted destinations are accepted.
app.post("/api/proxy", async (req, res) => {
  try {
    const { url, method = "GET", headers = {}, body } = req.body || {};
    if (!url) return res.status(400).json({ error: "url は必須です。" });
    const normalizedMethod = String(method).toUpperCase();
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(normalizedMethod)) {
      return res.status(400).json({ error: "許可されていないHTTPメソッドです。" });
    }
    const outgoingHeaders = { "Accept": "application/json, text/plain, */*" };
    for (const [name, value] of Object.entries(headers || {})) {
      if (["content-type", "accept", "x-api-key", "authorization"].includes(name.toLowerCase()) &&
          typeof value === "string" && value.length < 4000) outgoingHeaders[name] = value;
    }
    const options = { method: normalizedMethod, headers: outgoingHeaders, redirect: "manual" };
    if (["POST", "PUT", "PATCH"].includes(normalizedMethod) && body !== undefined) {
      options.body = typeof body === "string" ? body : JSON.stringify(body);
      if (!outgoingHeaders["Content-Type"] && !outgoingHeaders["content-type"]) {
        outgoingHeaders["Content-Type"] = "application/json";
      }
    }
    let target = validateTarget(String(url));
    let response;
    for (let hop = 0; hop < 6; hop++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
      try { response = await fetch(target, { ...options, redirect: "manual", signal: controller.signal }); }
      finally { clearTimeout(timer); }
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      if (!location) break;
      target = validateTarget(new URL(location, target).toString());
      if (response.status === 303 || ((response.status === 301 || response.status === 302) && options.method !== "GET")) {
        options.method = "GET";
        delete options.body;
      }
      if (hop === 5) throw new Error("リダイレクト回数が上限を超えました。");
    }
    const text = await response.text();
    res.status(200).json({
      upstreamStatus: response.status,
      upstreamContentType: response.headers.get("content-type"),
      body: text.slice(0, 1_000_000)
    });
  } catch (error) {
    sendError(res, error);
  }
});

app.listen(PORT, () => {
  console.log(`Node Proxy Hub 2.0 listening on ${PORT}`);
  console.log(`Allowed hosts: ${HOSTS.length ? HOSTS.join(", ") : "(none configured)"}`);
});
