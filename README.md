# Node Proxy Hub 2.0

Node.js + Express の許可リスト方式プロキシです。Renderでの稼働を想定しています。

## 2.0の変更点

- HTML内のリンク、画像、CSS、フォント等のURLを書き換えてプロキシ経由で取得
- CSSの `url()` / `@import` を書き換え
- 相対URLとリダイレクトに対応
- サイトごとに分けた簡易Cookie保管（Renderインスタンスのメモリ内。再起動で消去）
- 戻る・進む・再読み込み
- 既存のJSON API Proxyを維持
- 接続先の許可リスト、プライベートIP/ローカルホストの拒否、タイムアウト、サイズ上限

## 重要な制限

これは通常のブラウザの完全な代替ではありません。安全のため、取得したページ内のJavaScriptとフォーム送信は無効化しています。ログイン、検索フォーム、動画プレイヤー、SPA、複雑な動的サイト、外部認証などは正常に動かない場合があります。ダウンロードや大容量ファイルも対象外です。

許可リストに登録したホストだけが取得できます。`ALLOWED_HOSTS=*` のような全許可設定は使わないでください。自分が閲覧する権限のあるサイトだけを登録してください。

## Renderの環境変数

Render Dashboard → 対象Web Service → Environment → Environment Variables

- Key: `ALLOWED_HOSTS`
- Value: `example.com,static.example.com`

ドメイン名だけを入力します。`https://`、パス、クエリ文字列は不要です。サブドメインも許可対象になります。必要なCDN等のホストは個別に追加してください。

例：Xのトップページを試すなら `x.com`。ページの画像やCSSが別ホストにある場合、そのホストも追加しないと表示されません。

## GitHubでの更新（iPadのSafari）

1. このZIPをiPadの「ファイル」アプリに保存して解凍します。
2. GitHubで既存の `SKploxy` リポジトリを開きます。
3. `Add file` → `Upload files` を選びます。
4. ZIPそのものではなく、解凍したフォルダの中身をアップロードします。
5. `server.js`、`package.json`、`render.yaml`、`README.md`、`.gitignore` と `public` フォルダ内の `index.html`、`style.css`、`script.js` をリポジトリ直下の同じ構成にします。
6. `Commit changes` を押します。
7. Renderが自動デプロイを開始します。完了後、サービスURLを再読み込みします。

ファイルを一括選択できない場合は、GitHubの `Add file` → `Create new file` でファイル名に `public/index.html` のように入力し、内容を貼り付けます。既存ファイルを開いて鉛筆アイコンから内容を置き換える方法でも構いません。

## 動作確認

- `https://あなたのサービス名.onrender.com/health` が `{"ok":true,...}` を返す
- トップページで許可リスト内のURLを入力して開く
- 画像やCSSが表示されない場合は、Renderの `ALLOWED_HOSTS` にそのサイトが利用するCDNホストを追加する

## セキュリティ

- 許可リストを必ず設定してください。
- API Proxyに秘密鍵を入力しないでください。共有端末や公開リポジトリに秘密情報を保存しないでください。
- Render Freeのインスタンスはスリープ・再起動する場合があり、メモリ内Cookieは消えます。
- このサンプルは読み取り専用です。認証情報の送信やフォーム送信には対応しません。
