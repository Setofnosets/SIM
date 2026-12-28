import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ["quickjs-emscripten", "@jitl/quickjs-wasmfile-release-sync"],
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 4096,
  },
});
