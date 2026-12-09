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
    if (panel) {
      panel.classList.remove("hidden");
    }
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

// ==================================
// NODE STUDY HUB - URL LIBRARY
// ==================================

const LIBRARY_KEY = "node-study-hub-links-v1";

let libraryItems = [];

try {
  const saved = JSON.parse(localStorage.getItem(LIBRARY_KEY) || "[]");
  libraryItems = Array.isArray(saved) ? saved : [];
} catch {
  libraryItems = [];
}

const libraryCategories = [
  "勉強", "動画", "ゲーム", "ニュース", "ツール", "その他"
];

function saveLibrary() {
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(libraryItems));
}

function makeLibraryId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function validLibraryUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function renderLibrary() {
  const container = $("library-items");
  if (!container) return;

  const search = $("library-search").value.toLowerCase().trim();
  const filter = $("library-filter").value;

  container.replaceChildren();

  const filtered = libraryItems.filter(item => {
    const matchesSearch =
      item.name.toLowerCase().includes(search) ||
      item.url.toLowerCase().includes(search);

    const matchesCategory =
      filter === "all" ||
      (filter === "favorites"
        ? item.favorite
        : item.category === filter);

    return matchesSearch && matchesCategory;
  });

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "登録されたURLはありません。";
    container.appendChild(empty);
    return;
  }

  for (const item of filtered) {
    const card = document.createElement("article");
    card.className = "library-card";

    const heading = document.createElement("div");
    heading.className = "library-card-heading";

    const title = document.createElement("h3");
    title.textContent = item.name;

    const category = document.createElement("span");
    category.className = "pill";
    category.textContent = item.category;

    heading.append(title, category);

    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.url;
    link.className = "library-link";

    const actions = document.createElement("div");
    actions.className = "library-actions";

    const favorite = document.createElement("button");
    favorite.textContent = item.favorite
      ? "★ お気に入り解除"
      : "☆ お気に入り";

    favorite.addEventListener("click", () => {
      item.favorite = !item.favorite;
      saveLibrary();
      renderLibrary();
    });

    const edit = document.createElement("button");
    edit.textContent = "編集";

    edit.addEventListener("click", () => {
      const newName = prompt("サイト名を変更", item.name);
      if (newName === null) return;

      const trimmedName = newName.trim();
      if (!trimmedName) {
        alert("サイト名を入力してください。");
        return;
      }

      const newUrlInput = prompt("URLを変更", item.url);
      if (newUrlInput === null) return;

      const newUrl = validLibraryUrl(newUrlInput.trim());
      if (!newUrl) {
        alert("正しいHTTPまたはHTTPSのURLを入力してください。");
        return;
      }

      const newCategory = prompt(
        "ジャンルを入力（勉強・動画・ゲーム・ニュース・ツール・その他）",
        item.category
      );

      if (newCategory === null) return;

      if (!libraryCategories.includes(newCategory.trim())) {
        alert("指定されたジャンルから選択してください。");
        return;
      }

      item.name = trimmedName;
      item.url = newUrl;
      item.category = newCategory.trim();

      saveLibrary();
      renderLibrary();
    });

    const remove = document.createElement("button");
    remove.textContent = "削除";

    remove.addEventListener("click", () => {
      if (!confirm("このURLを削除しますか？")) return;

      libraryItems = libraryItems.filter(
        saved => saved.id !== item.id
      );

      saveLibrary();
      renderLibrary();
    });

    actions.append(favorite, edit, remove);
    card.append(heading, link, actions);
    container.appendChild(card);
  }
}

$("library-add").addEventListener("click", () => {
  const name = $("library-name").value.trim();
  const rawUrl = $("library-url").value.trim();
  const category = $("library-category").value;

  const url = validLibraryUrl(rawUrl);

  if (!name) {
    $("library-status").textContent = "サイト名を入力してください。";
    return;
  }

  if (!url) {
    $("library-status").textContent =
      "正しいHTTPまたはHTTPSのURLを入力してください。";
    return;
  }

  if (!libraryCategories.includes(category)) {
    $("library-status").textContent = "ジャンルを確認してください。";
    return;
  }

  libraryItems.unshift({
    id: makeLibraryId(),
    name,
    url,
    category,
    favorite: false
  });

  saveLibrary();

  $("library-name").value = "";
  $("library-url").value = "";
  $("library-status").textContent = "URLを登録しました！";

  renderLibrary();
});

$("library-search").addEventListener("input", renderLibrary);
$("library-filter").addEventListener("change", renderLibrary);

renderLibrary();

