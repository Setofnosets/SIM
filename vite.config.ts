import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function collectDistFiles(rootDir: string, currentDir = rootDir): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectDistFiles(rootDir, full));
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, full).replace(/\\/g, "/");
      if (rel === "sw.js" || rel.endsWith(".map")) continue;
      out.push(`/${rel}`);
    }
  }
  return out;
}

function generateOfflineSwPlugin(): Plugin {
  let outDir = "dist";
  return {
    name: "hearth-offline-sw",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      if (!fs.existsSync(outDir)) return;
      const assets = Array.from(
        new Set(["/", "/index.html", "/manifest.webmanifest", ...collectDistFiles(outDir)]),
      ).sort();
      const shortHash = crypto
        .createHash("sha256")
        .update(assets.join("|"))
        .digest("hex")
        .slice(0, 10);
      const cacheName = `hearth-horizon-v1-${shortHash}`;

      const swSource = `/* Hearth & Horizon offline precache service worker (generated at build time) */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(assets, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("hearth-horizon-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so fresh deploys update cleanly, offline fallback to index.html
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/index.html").then((hit) => hit || Response.error())),
    );
    return;
  }

  // Cache-first for immutable hashed assets, icons, WASM, and manifest
  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
`;
      fs.writeFileSync(path.join(outDir, "sw.js"), swSource, "utf8");
    },
  };
}

export default defineConfig({
  clearScreen: false,
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  plugins: [react(), tailwindcss(), generateOfflineSwPlugin()],
  optimizeDeps: {
    exclude: ["quickjs-emscripten-core", "@jitl/quickjs-wasmfile-release-sync"],
  },
  server: {
    port: 5173,
    strictPort: true,
    host: process.env.TAURI_DEV_HOST || "127.0.0.1",
    hmr: process.env.TAURI_DEV_HOST
      ? {
          protocol: "ws",
          host: process.env.TAURI_DEV_HOST,
          port: 5174,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 4096,
  },
});
