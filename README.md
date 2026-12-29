# Hearth & Horizon *(working title)*

A modular, text-based high-fantasy raising simulation set in the post-war frontier city of **Lanternford**, where you run **The Wayfarer's Hearth**—an independent mentor's sanctuary welcoming adventurers, scholars, artisans, monster-folk, and travelers looking for guidance or a fresh start.

> **Status:** Milestones 1–4 complete — headless simulation core, Core Showcase Pack, adaptive Web/PWA vertical slice, offline persistence & Mod Manager, and native Tauri 2 desktop/Android packaging (`src-tauri/`).

## Design Pillars

- **Cozy, Chill Baseline with Real Personal Stakes:** Mostly warm slice-of-life routines, town life, and steady growth—with room for tension and character-specific conflicts (never gratuitous, never forcing dark themes onto the whole game).
- **Adult-Forward & Consent-First Romance:** Mature romantic and intimate themes are supported by default and treated with care and agency. Characters engage only when trust, condition, and individual boundaries are met; `intimate`-tagged actions never allow a "push past reluctance" state. Mandatory pack-level content warnings and opt-in filters keep boundaries clear.
- **Persistent, Ageless Frontier World:** Long-form runs on a 360-day calendar where years advance without characters aging out. Graduated trainees stay in Calderis as visitors, hireable assistants, and (for romance endings) ongoing partners respecting per-character monogamous or polyamorous preferences.
- **Deep Simulation & Modular Freedom:** Princess-Maker-inspired stat depth (7 Base Attributes, 13 Derived Skills, 4 Conditions, 3 Relationship Axes, unlimited custom stats), tag-based derived Willingness, a Dual-Track Player + Lead Assistant weekly scheduler, and interactive narrative skill checks.
- **Author-Friendly Modding (`YAML/JSON` + `QuickJS WASM`):** Both character packs and global content packs ship as folders or `.zip`/`.simpack` archives using declarative YAML/JSON, structured YAML scene graphs, and sandboxed JavaScript hooks.
- **Cross-Platform by Design:** Built as a **React + TypeScript + Tailwind CSS (Vite)** offline-capable **PWA** first, wrapped with **Tauri 2** for Windows, Linux/Unix, macOS, and Android, with an adaptive 3-pane desktop / portrait mobile UI and portable saves.

## Documentation Suite

| Document | Purpose |
| :--- | :--- |
| [`docs/01-game-design-document.md`](docs/01-game-design-document.md) | Complete gameplay loop, tone guardrails, Player Character Creation, 360-day calendar & Weekly Planner, Dual-Track Assistant system, activities/upgrades, cozy economy, graduation, prioritized endings, and meta-progression. |
| [`docs/02-world-bible.md`](docs/02-world-bible.md) | History of **Calderis**, **Lanternford** districts, surrounding regions, **Tactile Mana (Leycraft)** magic system, races & social dynamics, **Wayfarer's Hearth** estate, factions & dangers, plus full profiles for the 3-character Core Showcase Pack and starter Hired Assistants. |
| [`docs/03-mechanics-and-formulas.md`](docs/03-mechanics-and-formulas.md) | Engineering-precision tables and equations for all 7 Base Attributes, 13 Derived Skills, 4 Conditions, 3 Relationship Axes, caps & growth rates, tag-based Willingness & strict intimacy consent rule, burnout/crisis rules, skill-check odds, economy, and ending evaluation. |
| [`docs/04-modding-and-pack-spec.md`](docs/04-modding-and-pack-spec.md) | `.simpack`/folder layout, `manifest.yaml` & content warnings, declarative YAML/JSON entity schemas, structured YAML scene graphs & safe templating, QuickJS WASM sandbox API, asset guidelines, validation, and authoring workflow. |
| [`docs/05-technical-architecture.md`](docs/05-technical-architecture.md) | System architecture, module boundaries, TypeScript domain models, deterministic schedule state machine, adaptive Desktop/Tablet/Android wireframes, portable saves, Mod Manager safety, testing strategy, and vertical-slice roadmap. |
| [`docs/06-build-and-packaging.md`](docs/06-build-and-packaging.md) | Offline PWA builds, Tauri 2 desktop installers (Windows/Linux/macOS), native `mods/` hot-reload authoring, `.simpack`/`.simsave` file associations, and signed Android APK/AAB builds. |

## Core Showcase Cast

1. **Talia Redbrier** (`core.talia_redbrier`) — Wolfkin courier and aspiring adventurer; chill slice-of-life arc, athletic willingness, custom stat *Trail Fever* (`wanderlust`).
2. **Vespera "Vess" Ashbloom** (`core.vespera_ashbloom`) — Vespera succubus-kin alchemist and arcane scholar; monster-folk integration arc, playful adult-forward romance, custom stats *Mana Craving* (`mana_hunger`) and *Guild Acceptance* (`civic_standing`).
3. **Seren Vale** (`core.seren_vale`) — Half-elf escaped former captive (`cw:past-slavery`, `cw:pursuit-violence`); slow-burn healing and agency arc culminating against borderland magnate Lord Cassian Drell, custom stats *Emotional Guard* (`guard`) and *Drell's Pursuit* (`pursuit_heat`).

## Quick Commands

```bash
npm run dev                 # Web/PWA dev server
npm run typecheck           # TypeScript strict check
npm run validate:packs      # Validate Core Pack schemas + QuickJS hooks
npm test                    # Run Vitest unit & adapter tests
npm run build               # Production Web/PWA bundle + generated sw.js
npm run rust:test           # Rust Tauri storage & folder-mod unit tests
npm run rust:check          # Full Tauri 2 desktop compile check
npm run tauri:dev           # Launch Tauri 2 desktop shell
npm run tauri:build         # Package native installers for current OS
npm run tauri:android:build # Build Android APK & AAB (after tauri:android:init)
```
