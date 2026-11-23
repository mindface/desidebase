# 情報源 URL 検索デモ

`../tooljson/t01.json` を同梱し、情報源名・ID・URL・確認観点・区分・信頼階層を**ブラウザ内だけで**検索する Svelte デモです。調査・検証システム本体とは分離した、情報源台帳の提示・確認プロセス用の成果物です。

## 制約

- URL に対する `fetch`、疎通確認、クローリング、サーバー送信はしません。
- URL をクリックした場合だけ、利用者のブラウザがリンク先を新しいタブで開きます。
- 「URL 登録済み」は、到達性や正確性の保証ではありません。実際の確認は各ページの原典、公開日、利用規約に基づいて行います。
- ローカル JSON 読込はタブ内だけで処理され、リロードすると同梱台帳へ戻ります。

## ローカル実行

Node.js 20 以降を用意して、次を実行します。

```bash
cd url-search-demo
pnpm install
pnpm dev
```

品質確認と静的ビルドは次のとおりです。

```bash
pnpm check
pnpm build
```

`dist/` が GitHub Pages に公開する静的ファイルです。

## GitHub Pages

`.github/workflows/deploy-url-search-demo.yml` は `main` への push 時にこのアプリだけをビルド・公開します。GitHub のリポジトリ設定で **Settings → Pages → Build and deployment → Source: GitHub Actions** を選択してください。

公開 URL は通常 `https://<owner>.github.io/<repository>/` です。GitHub Pages のプロジェクト配下でも動くよう、Vite の base は相対パスにしています。
