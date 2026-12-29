# Build & Packaging Guide — Hearth & Horizon

> **Cross-References:** Architecture & storage adapters in [`05-technical-architecture.md`](05-technical-architecture.md) · Mod & `.simpack` spec in [`04-modding-and-pack-spec.md`](04-modding-and-pack-spec.md).

Hearth & Horizon ships from a single codebase to:
- **Web / Offline PWA** (`dist/` with generated `sw.js`, `manifest.webmanifest`, and IndexedDB persistence)
- **Desktop Native (Tauri 2)** — Windows (`.msi`/`.exe`), Linux (`.deb`/`.AppImage`), macOS (`.dmg`/`.app`)
- **Android Native (Tauri 2)** — signed APK & AAB (`minSdkVersion: 24`)

---

## 1. Web & PWA Build

```bash
npm install
npm run typecheck
npm run validate:packs
npm test
npm run build
```

The production bundle in `dist/` includes:
- A single trimmed QuickJS WASM (`@jitl/quickjs-wasmfile-release-sync`, ~519 kB raw / ~243 kB gzip).
- Generated `dist/sw.js` precaching all emitted assets, icons, manifest, and WASM for offline play.
- `WebIndexedDBAdapter` automatically selected outside Tauri runtimes (and Service Worker registration automatically skipped inside Tauri).

---

## 2. Desktop Tauri 2 Builds (Windows / Linux / macOS)

### Prerequisites
- **Node.js 22+** and **Rust (stable)** via `rustup`
- **Linux (Ubuntu/Debian):**
  ```bash
  sudo apt-get update && sudo apt-get install -y \
    libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev patchelf
  ```
- **Windows:** Visual Studio Build Tools (C++ workload) + WebView2 (preinstalled on Windows 10/11).
- **macOS:** Xcode Command Line Tools (`xcode-select --install`).

### Development & Production Commands
```bash
# Run desktop app with Vite HMR
npm run tauri:dev

# Build native installers for the current OS
npm run tauri:build

# Run Rust unit tests / compile check
npm run rust:test
npm run rust:check
```

### App Data Directory & Native Layout
Under Tauri 2, `TauriFsAdapter` stores readable files in the OS `app_data_dir`:
```text
<app_data_dir>/
├── chronicle.json          # Account-wide unlocked endings & CG gallery
├── saves/
│   ├── manual_1.save.json  # Manual slots (atomic temp-write + rename)
│   ├── auto_weekly.save.json
│   └── auto_event.save.json
└── mods/
    ├── registry.json       # Enabled/disabled state, loadOrder & CW acknowledgements
    ├── <pack_id>.simpack   # Imported archive packs
    └── <folder_name>/      # Unpacked desktop folder mods (watched for hot-reload!)
        └── manifest.yaml
```

### Native `mods/` Hot-Reload Authoring
1. Open **Mod Manager** in-game and click **Open Mods Folder** (or open `<app_data_dir>/mods/` manually).
2. Create a subfolder containing `manifest.yaml` (for example, copy `packs/core` structure or extract `sample_runecraft.simpack`).
3. Desktop builds watch `<app_data_dir>/mods/` using a 350 ms debounced recursive watcher (`notify`). Saving YAML/JS edits automatically emits `hearth://mods-changed` and reloads the Content Registry in-game.
4. **Content-Warning Consent Gate:** Unpacked SFW folder mods load immediately (`enabled: true`). Any folder mod declaring `cw:*` or `adult-*` tags starts **disabled** until the player explicitly acknowledges its warnings inside the Mod Manager.

### File Associations (`.simpack` / `.simsave`)
`src-tauri/tauri.conf.json` registers associations for:
- `.simpack` — Hearth & Horizon Mod Pack (routes to Mod Manager import preview + QuickJS dry-run validation)
- `.simsave` (and `.simsave.json`) — Portable Save Bundle (routes to schema migration & Missing-Mod check)

---

## 3. Android APK / AAB Packaging

### Prerequisites
- **JDK 21** (`JAVA_HOME` configured)
- **Android SDK** (`ANDROID_HOME` configured) with Platform 35, Build Tools 35.0.0, and **NDK** (e.g. `27.2.12479018` with `NDK_HOME` configured)
- **Rust Android targets:**
  ```bash
  rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
  ```

### Local Build
```bash
# Generate src-tauri/gen/android/ (gitignored)
npm run tauri:android:init

# Run on emulator or connected USB device
npm run tauri:android:dev

# Build release APK & Google Play AAB
npm run tauri:android:build
```

### Signing Release Builds
Create a keystore locally (never commit `.keystore`, `.jks`, or `keystore.properties` — all are gitignored):
```bash
keytool -genkey -v -keystore release.keystore -alias hearth \
  -keyalg RSA -keysize 2048 -validity 10000
```
Then create `src-tauri/gen/android/keystore.properties`:
```properties
password=<keystore-password>
keyAlias=hearth
keyPassword=<key-password>
storeFile=release.keystore
```
For GitHub Actions (`.github/workflows/release-build.yml`), add repository secrets:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_PASSWORD`

Push a tag matching `v*` (or trigger `workflow_dispatch`) to build Windows, Linux, macOS universal, and Android APK/AAB artifacts.
