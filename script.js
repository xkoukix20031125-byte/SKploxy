
const $ = (id) => document.getElementById(id);

// タブ切り替え
document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.classList.remove("active");
    });

    document.querySelectorAll(".panel").forEach((panel) => {
      panel.classList.add("hidden");
    });

    button.classList.add("active");

    const panel = $(button.dataset.panel + "-panel");
    if (panel) panel.classList.remove("hidden");
  });
});

// YouTube URLから動画IDを取得
function getYouTubeId(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      return url.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (url.pathname === "/watch") {
        return url.searchParams.get("v");
      }

      const match = url.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/);
      return match ? match[2] : null;
    }
  } catch {
    return null;
  }

  return null;
}

// YouTube再生
$("youtube-go").addEventListener("click", () => {
  const input = $("youtube-url").value.trim();
  const id = getYouTubeId(input);
  const status = $("youtube-status");
  const frame = $("youtube-frame");

  if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    status.textContent = "正しいYouTube動画URLを入力してください。";
    frame.removeAttribute("src");
    return;
  }

  frame.src =
    "https://www.youtube-nocookie.com/embed/" +
    encodeURIComponent(id);

  status.textContent =
    "動画を読み込んでいます。再生できない場合は動画側の埋め込み設定をご確認ください。";
});

// Enterキーでも再生
$("youtube-url").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    $("youtube-go").click();
  }
});

// X公式埋め込みスクリプト
function loadXWidgets(callback) {
  if (window.twttr && window.twttr.widgets) {
    callback();
    return;
  }

  if (document.getElementById("twitter-widgets-script")) {
    const wait = setInterval(() => {
      if (window.twttr && window.twttr.widgets) {
        clearInterval(wait);
        callback();
      }
    }, 300);

    setTimeout(() => clearInterval(wait), 15000);
    return;
  }

  const script = document.createElement("script");
  script.id = "twitter-widgets-script";
  script.src = "https://platform.twitter.com/widgets.js";
  script.async = true;
  script.onload = callback;

  script.onerror = () => {
    $("x-status").textContent =
      "Xの読み込みに失敗しました。通信環境を確認してください。";
  };

  document.head.appendChild(script);
}

// X公開投稿を表示
$("x-go").addEventListener("click", () => {
  const input = $("x-url").value.trim();
  const status = $("x-status");
  const container = $("x-container");

  let url;

  try {
    url = new URL(input);
  } catch {
    status.textContent = "正しいX投稿URLを入力してください。";
    return;
  }

  const host = url.hostname.replace(/^www\./, "");

  if (
    !["x.com", "twitter.com", "mobile.twitter.com"].includes(host) ||
    !/^\/[^/]+\/status\/\d+/.test(url.pathname)
  ) {
    status.textContent =
      "Xの公開投稿URL（x.com/ユーザー名/status/数字）を入力してください。";
    return;
  }

  container.innerHTML = "";
  status.textContent = "X投稿を読み込んでいます…";

  const blockquote = document.createElement("blockquote");
  blockquote.className = "twitter-tweet";

  const link = document.createElement("a");
  link.href = url.href;
  link.textContent = "投稿を見る";

  blockquote.appendChild(link);
  container.appendChild(blockquote);

  loadXWidgets(() => {
    window.twttr.widgets.load(container);
    status.textContent =
      "読み込みを開始しました。表示まで少し時間がかかる場合があります。";
  });
});

// EnterキーでもX投稿を表示
$("x-url").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    $("x-go").click();
  }
});
