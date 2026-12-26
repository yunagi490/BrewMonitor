# BrewBoard

Homebrew の導入済みパッケージ(formula / cask)と更新情報を一覧表示する Mac アプリ です。

- パッケージごとの説明・ホームページ・依存関係
- 割り当てられるソフト名: cask はアプリ名、formula は使えるコマンド名
- 導入中バージョン → 最新バージョン、更新コマンド(コピー可)
- オフライン対応: 前回の取得結果を保存し、起動時に即表示。brew が失敗しても表示は維持
- 読み取り専用

## インストール

[Releases](../../releases) から最新の `.dmg` をダウンロードして `/Applications` に入れてください。
コード署名をしていないため、初回は右クリック →「開く」、または次のコマンドが必要です。

```sh
xattr -cr /Applications/BrewBoard.app
```

要 Homebrew。Apple Silicon / Intel 両対応です。
