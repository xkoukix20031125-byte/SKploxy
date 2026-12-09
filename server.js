const express = require("express");
const { URL } = require("node:url");

const app = express();
const PORT = process.env.PORT || 3000;
const HOSTS = (process.env.ALLOWED_HOSTS || "")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

function validateTarget(rawUrl) {
  let target;
  try {
    target = new URL(rawUrl);
  } catch {
    throw new Error("有効なURLを入力してください。");
  }

  if (!["http:", "https:"].includes(target.protocol)) {
    throw new Error("HTTPまたはHTTPSのURLのみ利用できます。");
  }
  if (target.username || target.password) {
    throw new Error("認証情報をURLに含めることはできません。");
  }

  const hostname = target.hostname.toLowerCase();
  const allowed = HOSTS.some((entry) =>
    hostname === entry || hostname.endsWith(`.${entry}`)
  );

  if (!allowed) {
    throw new Error(
      HOSTS.length
        ? `接続先 ${hostname} は許可リストにありません。`
        : "管理者が ALLOWED_HOSTS 環境変数に接続可能なホストを設定する必要があります。"
    );
  }
  return target;
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(url, {
      ...options,
      redirect: "manual",
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function safeFetch(rawUrl, options = {}) {
  let current = validateTarget(rawUrl);

  // Redirects are revalidated so an allowed host cannot redirect to an
  // unapproved destination.
  for (let i = 0; i < 4; i++) {
    const response = await fetchWithTimeout(current, options);
    if (![301, 302, 303, 307, 308].includes(response.status)) {
      return response;
    }

    const location = response.headers.get("location");
    if (!location) return response;
    current = validateTarget(new URL(location, current).toString());
  }
  throw new Error("リダイレクト回数が上限を超えました。");
}

app.use(express.static("public"));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "node-render-proxy" });
});

// Web proxy: retrieves an HTML page from an explicitly allowed host.
// This starter does not rewrite page assets or execute remote page scripts.
app.get("/web-proxy", async (req, res) => {
  try {
    if (!req.query.url) return res.status(400).send("url パラメータが必要です。");
    const response = await safeFetch(String(req.query.url), {
      headers: { "User-Agent": "NodeRenderProxy/1.0", "Accept": "text/html,*/*;q=0.8" }
    });

    const contentType = response.headers.get("content-type") || "application/octet-stream";
    if (!contentType.toLowerCase().includes("text/html")) {
      return res.status(415).send("このWebプロキシはHTMLレスポンスのみ表示します。");
    }

    const html = await response.text();
    res.status(response.status);
    res.set("Content-Type", "text/html; charset=utf-8");
    res.set("X-Content-Type-Options", "nosniff");
    res.send(html);
  } catch (error) {
    const status = error.name === "AbortError" ? 504 : 400;
    res.status(status).send(`プロキシエラー: ${error.message}`);
  }
});

// API proxy: JSON requests only; destination hosts must be allowlisted.
app.post("/api/proxy", async (req, res) => {
  try {
    const { url, method = "GET", headers = {}, body } = req.body || {};
    if (!url) return res.status(400).json({ error: "url は必須です。" });

    const allowedMethods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
    const normalizedMethod = String(method).toUpperCase();
    if (!allowedMethods.includes(normalizedMethod)) {
      return res.status(400).json({ error: "許可されていないHTTPメソッドです。" });
    }

    const outgoingHeaders = { "Accept": "application/json, text/plain, */*" };
    const safeHeaderNames = ["content-type", "accept", "x-api-key", "authorization"];
    if (headers && typeof headers === "object" && !Array.isArray(headers)) {
      for (const [name, value] of Object.entries(headers)) {
        if (safeHeaderNames.includes(name.toLowerCase()) && typeof value === "string") {
          outgoingHeaders[name] = value;
        }
      }
    }

    const options = { method: normalizedMethod, headers: outgoingHeaders };
    if (["POST", "PUT", "PATCH"].includes(normalizedMethod) && body !== undefined) {
      options.body = typeof body === "string" ? body : JSON.stringify(body);
      if (!outgoingHeaders["Content-Type"] && !outgoingHeaders["content-type"]) {
        outgoingHeaders["Content-Type"] = "application/json";
      }
    }

    const response = await safeFetch(String(url), options);
    const text = await response.text();
    res.status(200).json({
      upstreamStatus: response.status,
      upstreamContentType: response.headers.get("content-type"),
      body: text.slice(0, 1_000_000)
    });
  } catch (error) {
    const status = error.name === "AbortError" ? 504 : 400;
    res.status(status).json({ error: error.message || "API proxy error" });
  }
});

app.listen(PORT, () => {
  console.log(`Proxy server listening on port ${PORT}`);
  console.log(`Allowed hosts: ${HOSTS.length ? HOSTS.join(", ") : "(none configured)"}`);
});
