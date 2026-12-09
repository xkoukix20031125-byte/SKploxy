
const $ = (id) => document.getElementById(id);

// ==================================
// NODE STUDY HUB 3.1
// ==================================

const DEFAULT_KTUBE = "https://html.cafe/x85b6e1d4";
const DEFAULT_REDDIT = "https://www.reddit.com/";

const SETTINGS_KEY = "node-study-hub-viewer-settings-v1";

let viewerSettings = {};

try {
  viewerSettings = JSON.parse(
    localStorage.getItem(SETTINGS_KEY) || "{}"
  ) || {};
} catch {
  viewerSettings = {};
}

function saveViewerSettings() {
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify(viewerSettings)
  );
}

function validUrl(value) {
  try {
    const url = new URL(value.trim());

    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

// ==================================
// YOUTUBE URL AUTO CONVERSION
// ==================================

function convertYouTubeUrl(value) {
  const url = validUrl(value);

  if (!url) return null;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    let videoId = "";

    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/")[1] || "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") || "";
      } else {
        const match = parsed.pathname.match(
          /^\/(?:shorts|embed|live)\/([^/?]+)/
        );

        if (match) videoId = match[1];
      }
    } else {
      return url;
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return url;
    }

    return "https://www.youtube-nocookie.com/embed/" +
      videoId;

  } catch {
    return url;
  }
}

// ==================================
// TAB SWITCHING
// ==================================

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

// ==================================
// VIEWER SETTINGS
// ==================================

function setupViewer(config) {
  const {
    key,
    inputId,
    frameId,
    statusId,
    defaultUrl,
    resetId,
    externalId,
    fullscreenId,
    viewerId,
    label
  } = config;

  const input = $(inputId);
  const frame = $(frameId);
  const status = $(statusId);
  const viewer = $(viewerId);

  let currentUrl = validUrl(
    viewerSettings[key] || defaultUrl
  ) || defaultUrl;

  input.value = currentUrl;

  function getDisplayUrl(url) {
    if (key === "ktube") {
      return convertYouTubeUrl(url);
    }

    return url;
  }

  function openViewer() {
    const url = validUrl(input.value);

    if (!url) {
      status.textContent =
        "正しいHTTPまたはHTTPSのURLを入力してください。";
      return;
    }

    currentUrl = url;
    input.value = url;

    viewerSettings[key] = url;
    saveViewerSettings();

    frame.src = getDisplayUrl(url);

    status.textContent =
      label + "の読み込みを開始しました。";
  }

  function resetViewer() {
    currentUrl = defaultUrl;
    input.value = defaultUrl;

    viewerSettings[key] = defaultUrl;
    saveViewerSettings();

    frame.src = getDisplayUrl(defaultUrl);

    status.textContent =
      "初期URLに戻しました。";
  }

  function openExternal() {
    const url = validUrl(input.value);

    if (!url) {
      status.textContent = "URLを確認してください。";
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
      return;
    }

    if (viewer.requestFullscreen) {
      viewer.requestFullscreen().catch(() => {
        status.textContent =
          "全画面表示を開始できませんでした。";
      });
    }
  }

  $(key === "ktube" ? "youtube-go" : "x-go")
    .addEventListener("click", openViewer);

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") openViewer();
  });

  $(resetId).addEventListener("click", resetViewer);
  $(externalId).addEventListener("click", openExternal);
  $(fullscreenId).addEventListener("click", toggleFullscreen);

  frame.addEventListener("load", () => {
    status.textContent =
      label + "のページ読み込みが完了しました。";
  });

  frame.addEventListener("error", () => {
    status.textContent =
      "読み込みに失敗しました。別タブで開いてみてください。";
  });

  frame.src = getDisplayUrl(currentUrl);
}

// K-Tube
setupViewer({
  key: "ktube",
  inputId: "youtube-url",
  frameId: "youtube-frame",
  statusId: "youtube-status",
  defaultUrl: DEFAULT_KTUBE,
  resetId: "youtube-reset",
  externalId: "youtube-external",
  fullscreenId: "youtube-fullscreen",
  viewerId: "youtube-viewer",
  label: "K-Tube"
});

// Reddit
setupViewer({
  key: "reddit",
  inputId: "x-url",
  frameId: "x-frame",
  statusId: "x-status",
  defaultUrl: DEFAULT_REDDIT,
  resetId: "x-reset",
  externalId: "x-external",
  fullscreenId: "x-fullscreen",
  viewerId: "x-viewer",
  label: "Reddit"
});

// ==================================
// URL LIBRARY
// ==================================

const LIBRARY_KEY = "node-study-hub-links-v1";

let libraryItems = [];

try {
  const saved = JSON.parse(
    localStorage.getItem(LIBRARY_KEY) || "[]"
  );

  libraryItems = Array.isArray(saved) ? saved : [];
} catch {
  libraryItems = [];
}

const libraryCategories = [
  "勉強",
  "動画",
  "ゲーム",
  "ニュース",
  "ツール",
  "プロキシ",
  "その他"
];

function saveLibrary() {
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify(libraryItems)
  );
}

function makeLibraryId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function validLibraryUrl(value) {
  return validUrl(value);
}

function renderLibrary() {
  const container = $("library-items");

  if (!container) return;

  const search = $("library-search")
    .value.toLowerCase().trim();

  const filter = $("library-filter").value;

  container.replaceChildren();

  const filtered = libraryItems.filter((item) => {
    const name = String(item.name || "");
    const url = String(item.url || "");

    const matchesSearch =
      name.toLowerCase().includes(search) ||
      url.toLowerCase().includes(search);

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
      const newName = prompt(
        "サイト名を変更",
        item.name
      );

      if (newName === null) return;

      const trimmedName = newName.trim();

      if (!trimmedName) {
        alert("サイト名を入力してください。");
        return;
      }

      const newUrlInput = prompt(
        "URLを変更",
        item.url
      );

      if (newUrlInput === null) return;

      const newUrl = validLibraryUrl(
        newUrlInput.trim()
      );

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
        (saved) => saved.id !== item.id
      );

      saveLibrary();
      renderLibrary();
    });

    actions.append(favorite, edit, remove);
    card.append(heading, link, actions);

    container.appendChild(card);
  }
}

// URL登録
$("library-add").addEventListener("click", () => {
  const name = $("library-name").value.trim();
  const rawUrl = $("library-url").value.trim();
  const category = $("library-category").value;

  const url = validLibraryUrl(rawUrl);

  if (!name) {
    $("library-status").textContent =
      "サイト名を入力してください。";
    return;
  }

  if (!url) {
    $("library-status").textContent =
      "正しいHTTPまたはHTTPSのURLを入力してください。";
    return;
  }

  if (!libraryCategories.includes(category)) {
    $("library-status").textContent =
      "ジャンルを確認してください。";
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

  $("library-status").textContent =
    "URLを登録しました！";

  renderLibrary();
});

$("library-search").addEventListener(
  "input",
  renderLibrary
);

$("library-filter").addEventListener(
  "change",
  renderLibrary
);

renderLibrary();
