# BrewBoard

Homebrew の導入済みパッケージ(formula / cask)と更新情報を一覧表示する Mac アプリ (Tauri v2 + TypeScript)。

- パッケージごとの説明・ホームページ・依存関係
- 割り当てられるソフト名: cask はアプリ名、formula は使えるコマンド名
- 導入中バージョン → 最新バージョン、更新コマンド(コピー可)
- オフライン対応: 前回の取得結果を保存し、起動時に即表示。brew が失敗しても表示は維持
- 読み取り専用 (`brew update` ボタンのみ実行。upgrade は実行しない)

## 必要なもの
Xcode Command Line Tools / Rust (`rustup`) / Node.js 20+ / Homebrew

## 手順
```sh
npm install
npx tauri icon app-icon.png   # 初回のみ。src-tauri/icons を生成
npm run tauri dev             # 開発起動
npm run tauri build           # src-tauri/target/release/bundle/ に .app と .dmg
```

## 構成
- `src-tauri/src/lib.rs` — brew 実行(固定サブコマンドのみ)、Cellar のコマンド名列挙、スナップショット保存
- `src/parse.ts` — brew JSON → 画面用データ (Tauri 非依存)
- `src/collect.ts` — Rust コマンド呼び出し
- `src/view.ts` / `src/main.ts` — 画面
