const $ = (id) => document.getElementById(id);
const frame = $("web-frame");
const historyStack = [];
let historyIndex = -1;
let navigating = false;

function openUrl(raw, addHistory = true) {
  let url;
  try {
    url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
  } catch {
    $("web-status").textContent = "URLを確認してください";
    return;
  }
  $("web-url").value = url.href;
  $("web-status").textContent = "読み込み中…";
  if (addHistory) {
    historyStack.splice(historyIndex + 1);
    historyStack.push(url.href);
    historyIndex = historyStack.length - 1;
  }
  navigating = true;
  frame.src = `/_proxy?url=${encodeURIComponent(url.href)}`;
}

$("web-go").addEventListener("click", () => openUrl($("web-url").value.trim()));
$("web-url").addEventListener("keydown", (e) => {
  if (e.key === "Enter") openUrl($("web-url").value.trim());
});
$("back").addEventListener("click", () => {
  if (historyIndex > 0) {
    historyIndex--;
    openUrl(historyStack[historyIndex], false);
  }
});
$("forward").addEventListener("click", () => {
  if (historyIndex < historyStack.length - 1) {
    historyIndex++;
    openUrl(historyStack[historyIndex], false);
  }
});
$("reload").addEventListener("click", () => {
  if (historyIndex >= 0) openUrl(historyStack[historyIndex], false);
});
frame.addEventListener("load", () => {
  $("web-status").textContent = "読み込み完了";
  navigating = false;
});

$("api-send").addEventListener("click", async () => {
  let headers = {}, body;
  try {
    headers = $("api-headers").value.trim() ? JSON.parse($("api-headers").value) : {};
    body = $("api-body").value.trim() ? JSON.parse($("api-body").value) : undefined;
  } catch {
    $("api-result").textContent = "ヘッダーとボディは正しいJSON形式で入力してください。";
    return;
  }
  $("api-send").disabled = true;
  $("api-result").textContent = "送信中…";
  try {
    const response = await fetch("/api/proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: $("api-url").value.trim(),
        method: $("api-method").value,
        headers,
        body
      })
    });
    const data = await response.json();
    $("api-result").textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    $("api-result").textContent = error.message;
  } finally {
    $("api-send").disabled = false;
  }
});
