# Node Proxy Hub (Render)

Node.js + Express で動く、Webプロキシ / APIプロキシのスターターです。

## 重要: 接続先の許可リスト

このアプリはオープンプロキシにならないよう、`ALLOWED_HOSTS` に登録したホストだけへ接続します。Render の Environment で、例えば次のように設定してください。

```text
ALLOWED_HOSTS=example.com,api.example.com
```

サブドメインも許可されます（例: `www.example.com` は `example.com` に含まれます）。必要な接続先だけを登録してください。空欄のままでは外部接続できません。

## ローカル起動

Node.js 20 以上が必要です。

```bash
npm install
ALLOWED_HOSTS=example.com,api.example.com npm start
```

`http://localhost:3000` を開きます。

## Render デプロイ

1. このフォルダをGitHubリポジトリへpushします。
2. Renderで **New + → Blueprint** を選び、リポジトリを接続します。
3. `ALLOWED_HOSTS` に許可するホスト名を設定します。
4. デプロイ後、RenderのURLを開きます。

Blueprintを使わない場合は Web Service を作成し、Build Commandを `npm install`、Start Commandを `npm start` にします。Environmentに `ALLOWED_HOSTS` を追加してください。

## エンドポイント

- `GET /health` — ヘルスチェック
- `GET /web-proxy?url=https%3A%2F%2Fexample.com` — 許可済みサイトのHTMLを取得
- `POST /api/proxy` — APIリクエストを中継

API例:

```bash
curl -X POST https://YOUR-SERVICE.onrender.com/api/proxy \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://api.example.com/items","method":"GET"}'
```

POST/PUT/PATCHのbodyはJSONで渡せます。転送するヘッダーは `Content-Type`、`Accept`、`X-API-Key`、`Authorization` に限定しています。

## 制限事項

- WebプロキシはHTML本文を取得してiframeに表示する簡易版です。相対パスの画像・CSS・JavaScriptの再プロキシや、複雑なWebアプリの完全な閲覧には対応していません。
- 接続先サイトがCORS、認証、ボット対策、iframe制限などを設けている場合、表示できないことがあります。
- 接続先ホストは管理者が許可リストで管理してください。公開前に認証・利用制限・レート制限・ログ方針を追加することを推奨します。
