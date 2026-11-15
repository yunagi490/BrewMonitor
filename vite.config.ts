import { defineConfig } from "vite";

// Tauri は固定ポートの dev サーバを期待する
export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: { target: "es2021" },
});
