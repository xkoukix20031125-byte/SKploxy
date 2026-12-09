const $ = (id) => document.getElementById(id);

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.remove("active"));
    tab.classList.add("active");
    $("web-panel").classList.toggle("hidden", tab.dataset.panel !== "web");
    $("api-panel").classList.toggle("hidden", tab.dataset.panel !== "api");
  });
});

$("web-go").addEventListener("click", () => {
  const url = $("web-url").value.trim();
  if (!url) return ($("web-status").textContent = "URLを入力してください");
  $("web-status").textContent = "読み込み中…";
  $("web-frame").src = `/web-proxy?url=${encodeURIComponent(url)}`;
  $("web-frame").onload = () => { $("web-status").textContent = "読み込み完了"; };
});

$("api-send").addEventListener("click", async () => {
  const button = $("api-send");
  const status = $("api-status");
  const result = $("api-result");
  let headers, body;
  try {
    headers = $("api-headers").value.trim() ? JSON.parse($("api-headers").value) : {};
    body = $("api-body").value.trim() ? JSON.parse($("api-body").value) : undefined;
  } catch {
    status.textContent = "入力エラー";
    result.textContent = "ヘッダーとボディは正しいJSON形式で入力してください。";
    return;
  }

  button.disabled = true;
  status.textContent = "送信中…";
  result.textContent = "";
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
    status.textContent = response.ok ? `完了 · upstream ${data.upstreamStatus}` : "エラー";
    result.textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    status.textContent = "通信エラー";
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
