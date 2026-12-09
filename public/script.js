const $ = (id) => document.getElementById(id);

// タブ切り替え
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => {
      item.classList.remove("active");
    });

    tab.classList.add("active");

    $("youtube-panel").classList.toggle(
      "hidden", tab.dataset.panel !== "youtube"
    );

    $("x-panel").classList.toggle(
      "hidden", tab.dataset.panel !== "x"
    );
  });
});

// YouTube URLから動画IDを取得
function getYouTubeId(value) {
  try {
    const url = new URL(value);
    let id = "";

    if (url.hostname === "youtu.be") {
      id = url.pathname.split("/")[1] || "";
    } else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"]
        .includes(url.hostname)
    ) {
      if (url.pathname === "/watch") {
        id = url.searchParams.get("v") || "";
      } else {
        const match = url.pathname.match(
          /^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]+)/
        );
        id = match ? match[1] : "";
      }
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

// YouTube再生
$("youtube-go").addEventListener("click", () => {
  const url = $("youtube-url").value.trim();
  const id = getYouTubeId(url);

  if (!id) {
    $("youtube-status").textContent =
      "有効なYouTube動画URLを入力してください。";
    return;
  }

  $("youtube-status").textContent = "動画を読み込み中…";

  $("youtube-frame").src =
    `https://www.youtube-nocookie.com/embed/${id}`;

  $("youtube-status").textContent =
    "公式プレイヤーを読み込みました。";
});

$("youtube-url").addEventListener("keydown", (event) => {
  if (event.key === "Enter") $("youtube-go").click();
});

// X公式ウィジェットの読み込み
function loadXWidget() {
  if (window.twttr && window.twttr.widgets) {
    return Promise.resolve(window.twttr);
  }

  if (window.xWidgetPromise) return window.xWidgetPromise;

  window.xWidgetPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");

    script.src = "https://platform.twitter.com/widgets.js";
    script.async = true;
    script.charset = "utf-8";

    script.onload = () => resolve(window.twttr);
    script.onerror = () => reject(
      new Error("Xウィジェットを読み込めませんでした。")
    );

    document.head.appendChild(script);
  });

  return window.xWidgetPromise;
}

// Xの公開投稿URLを検証
function getXPostUrl(value) {
  try {
    const url = new URL(value);

    if (!["x.com", "www.x.com", "twitter.com", "www.twitter.com"]
      .includes(url.hostname)) {
      return null;
    }

    const match = url.pathname.match(
      /^\/([a-zA-Z0-9_]{1,15})\/status\/([0-9]+)\/?$/
    );

    if (!match) return null;

    return `https://x.com/${match[1]}/status/${match[2]}`;
  } catch {
    return null;
  }
}

// X投稿表示
$("x-go").addEventListener("click", async () => {
  const url = getXPostUrl($("x-url").value.trim());

  if (!url) {
    $("x-status").textContent =
      "有効なXの公開投稿URLを入力してください。";
    return;
  }

  const container = $("x-container");

  container.replaceChildren();
  $("x-status").textContent = "投稿を読み込み中…";

  try {
    const blockquote = document.createElement("blockquote");
    blockquote.className = "twitter-tweet";

    const link = document.createElement("a");
    link.href = url;
    link.textContent = "投稿を開く";

    blockquote.appendChild(link);
    container.appendChild(blockquote);

    const twttr = await loadXWidget();

    if (!twttr || !twttr.widgets) {
      throw new Error("Xウィジェットを利用できません。");
    }

    await twttr.widgets.load(container);

    $("x-status").textContent =
      "公開投稿の表示を試みています。";

  } catch (error) {
    $("x-status").textContent = error.message;
    container.replaceChildren();

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "X公式サイトで投稿を開く";

    container.appendChild(link);
  }
});

$("x-url").addEventListener("keydown", (event) => {
  if (event.key === "Enter") $("x-go").click();
});

