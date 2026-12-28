# Technical Architecture — Hearth & Horizon

> **Document Status:** Step 1 Specification (engineering blueprint for React + TypeScript + Tailwind + Vite + PWA + Tauri 2).
> **Cross-References:** Gameplay loop in [`01-game-design-document.md`](01-game-design-document.md) · World & cast in [`02-world-bible.md`](02-world-bible.md) · Exact simulation math in [`03-mechanics-and-formulas.md`](03-mechanics-and-formulas.md) · Pack & QuickJS API in [`04-modding-and-pack-spec.md`](04-modding-and-pack-spec.md).

---

## 1. Technology Stack & System Architecture

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **UI & App Shell** | **React 19 + TypeScript + Tailwind CSS (Vite)** | Rapid iteration, strict typing across complex stat/mod schemas, responsive CSS Grid/Flexbox for desktop & mobile. |
| **Client State** | **Zustand** (subscribed to headless engine snapshots) | Lightweight, zero boilerplate, clean selectors to avoid re-rendering logs/sheets needlessly. |
| **Simulation Core** | Pure **TypeScript** (`src/engine/`) | Zero React/DOM imports; deterministic seeded PRNG; runs identically in Node (Vitest), Web Workers, PWA, and Tauri. |
| **Mod Loader & Schema** | **`fflate`** (ZIP/`.simpack`) + **`js-yaml`** + **`zod`** | Fast browser-safe unzipping, YAML/JSON parsing, and strict runtime validation with readable error diagnostics. |
| **Mod Script Sandbox** | **`quickjs-emscripten`** (QuickJS WASM) | True isolated JS execution with memory caps (`16 MB`), CPU interrupt timeouts (`50 ms`), and pure-return delta intents. |
| **Persistence** | **IndexedDB** (Web PWA) + **Tauri FS Plugin** (Native) | Offline-capable local slots + auto-save + portable save export/import across PC and Android. |
| **Packaging** | **Offline PWA** + **Tauri 2** | Single codebase serving Browser/PWA, Windows, Linux/Unix, macOS, and Android APK/AAB. |
| **Testing** | **Vitest** (unit/property) + **Playwright** (responsive E2E) | Fast headless math/consent/sandbox tests plus desktop/portrait viewport checks. |

### 1.1 Module Boundary Diagram
```mermaid
flowchart TD
    UI["src/ui (React + Tailwind + Zustand)"] --> Engine["src/engine (Headless Pure TS Simulation)"]
    UI --> Visuals["src/visuals (SVG Placeholders + Blob URL Cache)"]
    UI --> Audio["src/audio (Web Audio SFX Synth + Pack Audio)"]
    Engine --> Modding["src/modding (fflate + js-yaml + zod + Pack Registry)"]
    Modding --> Sandbox["src/modding/quickjs (QuickJS WASM: 50ms / 16MB)"]
    UI --> Storage["src/storage (StorageAdapter Interface)"]
    Storage --> WebIDB["WebIndexedDBAdapter (Browser / PWA)"]
    Storage --> TauriFS["TauriFsAdapter (Win / Linux / macOS / Android)"]
    Tauri["src-tauri (Tauri 2 Shell & File Associations)"] --> UI
```

### 1.2 Target Repository Layout
```text
SIM/
├── docs/                          # Design Bible & Spec Suite (this step)
├── packs/
│   └── core/                      # Built-in Core pack (Talia, Vess, Seren, generic endings)
├── src/
│   ├── engine/                    # Zero DOM/React imports
│   │   ├── types.ts               # Canonical domain models
│   │   ├── rng.ts                 # Mulberry32 deterministic PRNG
│   │   ├── stats.ts               # Caps, growth formulas, parent synergy
│   │   ├── willingness.ts         # Tag willingness + strict intimacy consent invariant
│   │   ├── conditions.ts          # Sleep recovery, thresholds, burnout, collapse
│   │   ├── skillCheck.ts          # Logistic odds & 4-tier resolution
│   │   ├── sceneRunner.ts         # YAML scene graph walker + safe templating
│   │   ├── scheduler.ts           # Deterministic Day/Night pause/resume state machine
│   │   ├── economy.ts             # Job payout, upkeep, upgrades, graduation rewards
│   │   └── endings.ts             # Priority evaluation + persistent world commit
│   ├── modding/
│   │   ├── loader.ts              # Folder / .zip / .simpack reader via fflate
│   │   ├── schemas.ts             # zod schemas + referential integrity validator
│   │   ├── registry.ts            # Topological load order, overrides, asset map
│   │   ├── template.ts            # Safe non-eval Handlebars-subset renderer
│   │   └── quickjsHost.ts         # Isolated VM pool, gas/memory limits, delta sanitizer
│   ├── storage/
│   │   ├── adapter.ts             # StorageAdapter interface
│   │   ├── indexedDbAdapter.ts    # PWA / Web IndexedDB storage
│   │   ├── tauriFsAdapter.ts      # Native OS app-data storage
│   │   ├── portableSave.ts        # Export/Import .simsave.json / .simsave.zip + migrations
│   │   └── chronicle.ts           # Account-wide endings/gallery store
│   ├── visuals/                   # SVG expression portrait generator + blob URL cache
│   ├── audio/                     # Procedural Web Audio cue synth + pack audio player
│   ├── store/                     # Zustand app/session store
│   └── ui/                        # Adaptive Dashboard, Planner, Mod Manager, Creation
└── src-tauri/                     # Tauri 2 config + Rust commands (Desktop & Android)
```

---

## 2. Core TypeScript Domain Model

These interfaces mirror [`03-mechanics-and-formulas.md`](03-mechanics-and-formulas.md) and [`04-modding-and-pack-spec.md`](04-modding-and-pack-spec.md) verbatim:

```typescript
export type BaseAttributeId = "str" | "agi" | "vit" | "int" | "arc" | "cha" | "dis";
export type CoreSkillId =
  | "martial" | "spellcraft" | "alchemy" | "crafting" | "survival"
  | "subterfuge" | "scholarship" | "etiquette" | "performance"
  | "commerce" | "domestic" | "healing" | "intimacy";
export type SkillId = CoreSkillId | (string & {});
export type ConditionId = "health" | "exhaustion" | "stress" | "mood";
export type RelationshipAxis = "trust" | "affection" | "desire";
export type RomancePreference = "monogamous" | "monogamous_or_trusted_poly" | "poly_friendly";

export interface PronounSet {
  subject: string;
  object: string;
  possessive: string;
  reflexive: string;
  pluralVerb: boolean;
}

export interface PlayerState {
  name: string;
  sanctuaryName: string;
  pronouns: PronounSet;
  anatomyTags: string[];
  raceId: string;
  originId: string;
  traits: string[];
  attributes: Record<BaseAttributeId, number>;
  skills: Record<SkillId, number>;
  perks: string[];
  renown: number;
  gold: number;
  skillPoints: number;
  mentorship: number;
}

export interface TraineeState {
  characterId: string;
  attributes: Record<BaseAttributeId, number>;
  startingAttributes: Record<BaseAttributeId, number>;
  skills: Record<SkillId, number>;
  startingSkills: Record<SkillId, number>;
  conditions: Record<ConditionId, number>;
  relationships: Record<RelationshipAxis, number>;
  customStats: Record<string, number>;
  bonusCaps: Record<string, number>;
  completedMilestones: string[];
  consecutiveHighStressDays: number;
  refusalsThisWeek: Record<string, number>;
  dailyIntimateRefusalBonusUsed: boolean;
}

export interface BlockAssignment {
  activityId: string;
  supervision: "player" | "assistant" | "unsupervised";
  playerSelfActivityId?: string;
}

export interface DayPlan {
  dayBlocks: BlockAssignment[];   // sum(hours) <= 12
  nightBlocks: BlockAssignment[]; // sum(hours) <= 4
}

export interface WeeklySchedule {
  days: [DayPlan, DayPlan, DayPlan, DayPlan, DayPlan, DayPlan, DayPlan];
}

export interface ScheduleCursor {
  dayOfWeek: number;              // 0 = Mon .. 6 = Sun
  phase: "day" | "night" | "sleep" | "wrap_up";
  blockIndex: number;
  hoursElapsedInPhase: number;
  nightPausedHandled: boolean;
}

export interface PersistedNpcRecord {
  characterId: string;
  endingId: string;
  endingTier: string;
  finalAttributes: Record<BaseAttributeId, number>;
  finalSkills: Record<SkillId, number>;
  relationships: Record<RelationshipAxis, number>;
  postRunStatus: "assistant_available" | "visiting" | "relocated" | "departed";
  romanceActive: boolean;
  romancePreference: RomancePreference;
  weeklyWageGold: number;
}

export interface RunState {
  trainee: TraineeState;
  activeAssistantId: string | null;
  schedule: WeeklySchedule;
  cursor: ScheduleCursor;
  pendingSceneQueue: string[];
  activeScene: { sceneId: string; nodeId: string } | null;
  pauseReason: PauseReason | null;
  rngState: number;
  log: LogEntry[];
}

export type PauseReason =
  | { kind: "scene"; sceneId: string }
  | { kind: "refusal"; activityId: string; reasonCode: string; line: string }
  | { kind: "condition_warning"; condition: ConditionId; value: number }
  | { kind: "night_pause" }
  | { kind: "week_end" }
  | { kind: "milestone"; milestoneId: string }
  | { kind: "graduation_ready" }
  | { kind: "crisis"; crisisType: "collapse" | "burnout" | "medical" };

export interface WorldState {
  absoluteDay: number;            // Day 1..N (360-day year)
  yearPC: number;                 // Starts at 22 PC
  player: PlayerState;
  sanctuaryUpgrades: Record<string, number>;
  flags: string[];
  completedQuests: string[];
  inventory: Record<string, number>;
  savedTemplates: ScheduleTemplate[];
  npcs: Record<string, PersistedNpcRecord>;
  tightPurse: boolean;
  contentSettings: {
    enabledWarnings: string[];
    showExactOdds: boolean;
    pauseEveryNight: boolean;
  };
  run: RunState | null;
}

export interface PackRef {
  id: string;
  version: string;
  sha256: string;
  enabled: boolean;
  source: "builtin" | "imported";
  contentWarnings: string[];
}

export interface SaveEnvelope {
  schemaVersion: 1;
  appVersion: string;
  savedAtIso: string;
  slotId: string;
  label: string;
  requiredPacks: PackRef[];
  world: WorldState;
}
```

---

## 3. Deterministic Execution & Pause/Resume State Machine

Because a 7-day plan can be interrupted at any hour by a story event, Willingness refusal, Night pause, or crisis threshold, `scheduler.step()` behaves as a **pure resumable coroutine** driven by `RunState.cursor` and `RunState.pauseReason`:

```mermaid
stateDiagram-v2
    [*] --> Planning
    Planning --> ExecutingDay: "Run Week / Run Day"
    ExecutingDay --> Paused: "Event / Refusal / Warning / Collapse"
    ExecutingDay --> NightGate: "Day 12h Complete"
    NightGate --> Paused: "pauseEveryNight == true"
    NightGate --> ExecutingNight: "pauseEveryNight == false"
    ExecutingNight --> Paused: "Event / Refusal / Warning"
    ExecutingNight --> MidnightTick: "Night 4h Complete"
    MidnightTick --> ExecutingDay: "Next Day (Mon-Sat)"
    MidnightTick --> SundayWrapUp: "End of Sun"
    SundayWrapUp --> Planning: "Next Week (Upkeep & Wages Applied)"
    SundayWrapUp --> Ending: "Deadline / Manual Grad"
    Paused --> ExecutingDay: "Resume (Mid-Day Cursor Preserved)"
    Paused --> ExecutingNight: "Resume (Mid-Night Cursor Preserved)"
    Paused --> Ending: "Crisis Bad Ending / Climax"
```

**Key Reliability Properties:**
- Every mid-day save captures `cursor` (`dayOfWeek`, `phase`, `blockIndex`, `hoursElapsedInPhase`) + `rngState` + `activeScene`, so saving/reloading mid-event on Android or Desktop resumes cleanly at the exact paragraph and roll seed.
- Before executing any block, `willingness.ts` checks **static prerequisites**, **hard crisis blocks**, **Trust/Desire gates**, and QuickJS `onActivityWillingness`—guaranteeing the strict `intimate` consent invariant can never be bypassed by template replay or script bugs.
- Unfilled Day or Night hours automatically append **Free Light Rest** rather than stalling.

---

## 4. Adaptive Desktop & Android UI Specification

**Paradigm:** Adaptive Dashboard + Narrative Stage with expression-keyed portraits, optional scene CG overlays, and clean SVG/WebAudio placeholders.

### 4.1 Breakpoints & Wireframes

**Desktop (`>= 1024px`) — 3-Pane Dashboard:**
```text
+----------------------------------------------------------------------------------+
| Top Bar: Hearth & Horizon | Y22 Spring M1 D14 (Sat) | 185g | Renown 18 | [Save][Mods] |
+---------------------+------------------------------------+-----------------------+
| LEFT PANE (260px)   | CENTER STAGE (flex-1)              | RIGHT PANE (320px)    |
|                     |                                    | [Stats][Skills][Plan] |
| [Portrait 3:4 SVG/  | Narrative Log / Scene Card         | [Sanctuary][Assistant]|
|  Expression WebP]   | OR                                 |                       |
|                     | Weekly Planner (7d x Day/Night)    | 7 Attributes (bars +  |
| Health   [====  ]   |                                    | dynamic caps)         |
| Exhaust  [==    ]   | [Choice 1 — Favored (76%)]         | 13 Derived Skills     |
| Stress   [=     ]   | [Choice 2 — Safe Option]           | Custom Stat Alerts    |
| Mood     [===== ]   |                                    | Active Assistant      |
| Trust / Aff / Des   | [Run Day] [Run Week] [Pause Night] | Horizon Milestones    |
| Custom Stat Bars    |                                    |                       |
+---------------------+------------------------------------+-----------------------+
```

**Tablet (`768px – 1023px`) — 2-Pane + Drawer:**
- Left (`220px`) portrait + vital bars; Center flex narrative/planner stage; Right inspector collapses into a slide-over drawer toggled from the Top Bar.

**Android Portrait (`< 768px`) — Sticky Strip + Stage + Bottom Nav:**
```text
+------------------------------------+
| [Mini Img] Talia | D14 Sat | 185g  |  <- Sticky compact vitals strip
| HP:92 EX:24 ST:12 MO:74 | TF:48    |
+------------------------------------+
|                                    |
| Full-Width Narrative Stage         |  <- 16px+ readable prose, tap-to-zoom
| OR Card-Based Day/Night Planner    |     CGs, 44px+ minimum touch targets
|                                    |
| [Choice 1 — Favored]               |
| [Choice 2 — Safe Option]           |
|                                    |
+------------------------------------+
| [Stage] [Plan] [Sheet] [Hearth] [=]|  <- Bottom tab bar + slide-up drawers
+------------------------------------+
```

### 4.2 Visual & Audio Fallback Strategy
- **Placeholder Portraits:** Parametric SVG generator renders clean stylized silhouettes, color palettes per species/expression, ear/horn motifs, and mood tinting whenever a pack omits a WebP expression file.
- **Placeholder Audio:** Pure Web Audio synthesizer (`src/audio/synth.ts`) produces gentle chimes, parchment flips, knocks, kettle/tea tones, and hearth crackles with master volume & mute toggle.

---

## 5. Persistence, Portable Saves & Mod Manager Safety

### 5.1 Storage Adapters & Save Slots
- **`StorageAdapter` Interface:** Unified async API (`listSaves`, `readSave`, `writeSave`, `deleteSave`, `readChronicle`, `writeChronicle`, `listPacks`, `storePack`, `removePack`).
- **Web / PWA (`WebIndexedDBAdapter`):** Stores saves, Chronicle, and imported `.simpack` ZIP blobs inside IndexedDB (with `navigator.storage.persist()` requested on first save).
- **Desktop & Android (`TauriFsAdapter`):** Stores clean files inside OS app-data directories (`saves/`, `mods/`, `chronicle.json`) enabling direct folder-based mod authoring and easy backups.
- **Slots:** Up to 10+ manual slots + 1 rolling **Weekly Auto-Save** + 1 **Pre-Event Safety Auto-Save**.

### 5.2 One-Click Portable Save Export / Import (PC ↔ Android)
- **Export:** Serializes `SaveEnvelope` (plus optional Chronicle snapshot) to `<sanctuary>_Y<year>_D<day>.simsave.json` (using browser download or Tauri share/save dialog).
- **Import:** Validates `schemaVersion`, runs sequential schema migrators (`migrateV1ToV2`, etc.), checks `requiredPacks` against installed mods, and loads cleanly into a chosen slot.

### 5.3 Mod Manager & Missing-Mod Safeguards
- **Import:** Drag-and-drop or file picker accepting `.zip` and `.simpack` (plus local folder scanning on Tauri desktop).
- **Content-Warning Consent Gate:** Enabling any pack containing `cw:*` or `adult-*` tags displays its author, version, license, declared `overrides`, and tag badges, requiring explicit player acknowledgement before activation.
- **Missing-Mod / Version-Mismatch Safety:** Loading a save whose `requiredPacks` lists a missing, disabled, or changed-hash pack **never crashes**:
  - Surfaces a clear **Missing Pack Inspector** listing exact pack ID/version.
  - Offers three safe options: *Import Missing Pack Now*, *Cancel Load*, or *Load in Safe Fallback Mode* (substituting placeholder portrait/name if NPC is inactive, or pausing cleanly if the active trainee's pack is missing).

---

## 6. Testing Strategy & Implementation Roadmap

### 6.1 Testing Strategy
1. **Headless Unit & Property Tests (`Vitest`):**
   - Stat cap clamping, diminishing returns, parent-attribute synergy, mood/exhaustion curves.
   - **Consent Invariant Fuzzing:** Property tests confirming no combination of `desire=100`, `affection=100`, or malicious script return `{ allow: true, willingnessOffset: 999 }` ever allows `intimate` execution when health/exhaustion/stress/mood crisis blocks or low `trust` gates fail.
   - **Skill-Check Determinism:** Same `rngState` + inputs always produce identical rolls and outcome tiers.
   - **QuickJS Sandbox Tests:** Infinite loop terminates inside `~50 ms`, memory bomb aborts inside `16 MB`, `fetch`/DOM/FS access throws cleanly, pure-delta sanitizer rejects invalid keys or `NaN`.
   - **Save Round-Trip & Missing-Mod Tests:** Mid-scene save serialization/deserialization produces exact state equality.
2. **UI & Responsive E2E Tests (`Playwright`):**
   - Verify core flow (Creation → Recruit Talia → Schedule Week → Execute → Save → Reload) at both `1440×900` Desktop and `390×844` Android Portrait viewports with zero horizontal overflow and `>= 44px` tap targets.
3. **Pack Validation CI Check:**
   - Every YAML/JSON/JS file under `packs/core/` passes schema + referential integrity + QuickJS smoke checks before builds succeed.

### 6.2 Phased Implementation Roadmap
- **Milestone 1 — Headless Simulation Core & Core Pack:**
  Scaffold Vite + TypeScript + Vitest; build `src/engine/`, `src/modding/` (including `quickjs-emscripten` host and template engine), and `packs/core/` (Talia, Vess, Seren, 3 starter Assistants, generic endings, core activities/perks); achieve green unit/consent/sandbox tests.
- **Milestone 2 — Adaptive Web/PWA Vertical Slice:**
  Build React + Tailwind + Zustand UI (Player Creation, Sanctuary Hub, 3-pane Desktop + Android Portrait dashboard, Weekly Planner with templates & Night Pause toggle, Narrative Stage with skill-check badges), plus SVG placeholder portraits and Web Audio synth cues.
- **Milestone 3 — Persistence, Portable Saves & Mod Manager:**
  Implement IndexedDB storage, manual/auto slots, `.simsave.json` export/import, account-wide Chronicle/Gallery, `.zip`/`.simpack` drag-and-drop Mod Manager with content-warning modal, and missing-mod safeguards; add PWA manifest + offline service worker.
- **Milestone 4 — Native Tauri 2 Packaging (Win / Linux / macOS / Android):**
  Wire `src-tauri/` with `TauriFsAdapter`, `.simpack`/`.simsave` file associations, desktop hot-reload `mods/` watching, and signed Android APK/AAB build pipeline.
