
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// 公開ファイルの配信
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", name: "Node Study Hub" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Node Study Hub running on port ${PORT}`);
});
