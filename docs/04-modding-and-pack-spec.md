# Modding & Pack Specification — Hearth & Horizon

> **Document Status:** Step 1 Specification (canonical pack, scene graph, and QuickJS WASM API).
> **Cross-References:** Core design in [`01-game-design-document.md`](01-game-design-document.md) · Showcase cast in [`02-world-bible.md`](02-world-bible.md) · Exact math in [`03-mechanics-and-formulas.md`](03-mechanics-and-formulas.md) · Loader implementation in [`05-technical-architecture.md`](05-technical-architecture.md).

The base game itself (`core`) is loaded through **this exact pack specification**. Community creators can ship either focused **character packs** (1+ trainees, custom stats, scenes, endings, portraits, hooks) or **global content packs** (extra derived skills, activities, trainer perks, races, origins, items, hired assistants, world events, or tuning overrides).

---

## 1. Package Layout & Distribution

### 1.1 Supported Formats
- **Unpacked Dev Folder** — ideal during authoring and local desktop hot-reload.
- **`.zip` / `.simpack` Archive** — single portable file (ZIP container; `.simpack` is simply a renamed `.zip` for one-click association in Tauri/Android/Web Mod Manager).

### 1.2 Directory Structure
Both YAML (`.yaml`/`.yml`, recommended) and JSON (`.json`) are supported for every declarative file.

```text
my_pack/
├── manifest.yaml              # Required: pack metadata, dependencies, content warnings
├── tuning.yaml                # Optional (global): constant overrides
├── definitions/               # Optional (global or pack-local)
│   ├── skills.yaml            # Extra Derived Skills
│   ├── races.yaml             # Extra Player/NPC Races
│   ├── origins.yaml           # Extra Player Origin Backgrounds
│   ├── traits.yaml            # Extra Starting Traits
│   ├── perks.yaml             # Extra Trainer Perks
│   ├── activities.yaml        # Global or character-scoped activities
│   ├── items.yaml             # Gifts, gear, reagents
│   ├── assistants.yaml        # Hired Specialist Assistants
│   └── endings.yaml           # Global / generic endings
├── characters/
│   └── seren_vale.yaml        # Trainee definitions (1 file per character)
├── scenes/
│   ├── seren_intro.yaml       # Structured YAML Scene Graphs
│   └── seren_ambush.yaml
├── scripts/
│   └── seren_hooks.js         # Sandboxed QuickJS ES-module hooks
└── assets/
    ├── portraits/
    │   └── seren/
    │       ├── neutral.webp
    │       ├── guarded.webp
    │       ├── warm.webp
    │       └── blush.webp
    ├── cgs/
    │   └── seren_dawn.webp
    └── audio/
        ├── sfx/
        └── bgm/
```

### 1.3 ID Namespacing, Load Order & Overrides
- **Namespaced IDs:** Every entity ID uses `<pack_id>.<local_id>` (e.g., `core.seren_vale`, `core.martial`, `my_mod.fox_dancer`). Authors may omit the `<pack_id>.` prefix inside their own pack when referring to local entries only if validated by schema, though explicit full IDs are recommended.
- **Load Order:**
  1. `core` (always loaded first).
  2. Enabled global content packs sorted topologically by `dependencies`, then explicit user Mod Manager order.
  3. Enabled character packs sorted topologically by `dependencies`, then user Mod Manager order.
- **Conflict & Override Policy:**
  - Adding new IDs never collides.
  - Replacing an existing ID requires declaring `"overrides": ["core.some_activity"]` in `manifest.yaml` (surfaced clearly as a warning badge in the Mod Manager).
  - Unloading/disabling a pack never mutates core files.

---

## 2. Manifest & Content Warning Schema

Every pack **must** declare `contentWarnings` (use `[]` only if strictly SFW slice-of-life with zero mature themes). The Mod Manager displays warnings before enabling a pack, and the player's global content filter compares against this list.

```yaml
id: core_seren_showcase
name: "Seren Vale — Showcase Pack"
version: "1.0.0"
apiVersion: "1"
author: "Hearth & Horizon Team"
description: "Escaped half-elf former captive seeking safety, healing, and legal justice against Lord Cassian Drell."
packType: character
license: "MIT"
dependencies:
  - id: core
    version: ">=1.0.0"
overrides: []
contentWarnings:
  - "cw:past-slavery"
  - "cw:pursuit-violence"
  - "healing-arc"
  - "slow-burn-romance"
  - "adult-consensual"
contentRating: "adult"
entryPoints:
  characters:
    - "characters/seren_vale.yaml"
  activities:
    - "definitions/activities.yaml"
  scenes:
    - "scenes/seren_intro.yaml"
    - "scenes/seren_ambush.yaml"
  scripts:
    - "scripts/seren_hooks.js"
  endings:
    - "definitions/endings.yaml"
```

### 2.1 Canonical Content Warning Tags
| Tag | Meaning | Default Filter Behavior |
| :--- | :--- | :--- |
| `slice-of-life` | Warm everyday tone, minimal peril | Always shown |
| `adventure` | Standard fantasy peril & monster encounters | Always shown |
| `adult-consensual` | Contains explicit consensual romance/intimacy scenes | Shown (adult-forward default); toggleable |
| `adult-forward` | Flirty/sensual themes appear frequently in core arc | Shown (adult-forward default); toggleable |
| `mild-prejudice` | Depicts social discrimination (overcome via story) | Shown with tag badge |
| `cw:past-slavery` | Backstory/plot involves surviving slavery or captivity | Prompted in Content Warning gate before play |
| `cw:pursuit-violence` | Trackers, ambushes, or serious confrontation stakes | Prompted in Content Warning gate before play |
| `cw:trauma` | Deals with recovery from emotional or physical trauma | Prompted in Content Warning gate before play |
| `cw:dark-magic` | Hazardous arcane corruption or grim relics | Prompted in Content Warning gate before play |

> Authors may also add custom `cw:<slug>` tags, which are automatically surfaced in the Mod Manager warning preview.

---

## 3. Declarative Entity Schemas (YAML/JSON)

### 3.1 Character Definition (`characters/seren_vale.yaml`)
```yaml
id: core.seren_vale
name: "Seren Vale"
shortName: "Seren"
species: "half-elf"
pronouns:
  subject: "she"
  object: "her"
  possessive: "her"
  reflexive: "herself"
  pluralVerb: false
tagline: "Quiet ledger-clerk and herbalist fleeing an outlaw borderland magnate."
unlock:
  minRenown: 30
  requiresWarningAck:
    - "cw:past-slavery"
    - "cw:pursuit-violence"
contentWarnings:
  - "cw:past-slavery"
  - "cw:pursuit-violence"
  - "healing-arc"
  - "slow-burn-romance"
  - "adult-consensual"
romancePreference: "monogamous"
startingStats:
  attributes:
    str: 18
    agi: 32
    vit: 24
    int: 46
    arc: 22
    cha: 26
    dis: 48
  skills:
    martial: 10
    spellcraft: 8
    alchemy: 18
    crafting: 12
    survival: 20
    subterfuge: 42
    scholarship: 40
    etiquette: 22
    performance: 10
    commerce: 28
    domestic: 32
    healing: 34
    intimacy: 6
  conditions:
    health: 88
    exhaustion: 22
    stress: 38
    mood: 46
  relationships:
    trust: 15
    affection: 12
    desire: 8
baseCaps:
  default: 105
  int: 135
  dis: 130
  subterfuge: 135
  scholarship: 135
  healing: 130
customStats:
  - id: guard
    label: "Emotional Guard"
    min: 0
    max: 100
    initial: 80
    displayColor: "#6366f1"
    invertBarMeaning: true
    description: "Protective walls built from surviving captivity. Lowers as trust and safety grow."
    thresholds:
      - at: 60
        label: "Wary"
      - at: 25
        label: "Open"
  - id: pursuit_heat
    label: "Drell's Pursuit"
    min: 0
    max: 100
    initial: 15
    displayColor: "#e11d48"
    invertBarMeaning: true
    description: "How close Lord Cassian Drell's trackers are to Lanternford."
    thresholds:
      - at: 50
        label: "Rumors"
      - at: 75
        label: "Trackers Near"
      - at: 100
        label: "Cornered"
tagAffinities:
  study: 25
  domestic: 18
  stealth: 22
  rest: 20
  alchemy: 12
  magic: 5
  physical: -8
  performance: -20
  social: -12
  risky: -25
  intimate: -30
consentProfile:
  minIntimateTrust: 65
  minIntimateDesire: 35
  willingnessHook: "scripts/seren_hooks.js#onActivityWillingness"
  respectRefusalTrustBonus: 2
graduation:
  minDay: 180
  requireFlag: "seren.freedom_resolved"
  softDeadlineDay: 360
  hardDeadlineDay: 450
  milestones:
    - id: "seren.proof_verified"
      label: "Verify the Forged Indenture Ledgers"
    - id: "seren.warden_ally"
      label: "Secure a Concord Warden Contact"
    - id: "seren.freedom_resolved"
      label: "Resolve Lord Drell's Pursuit"
portraits:
  default: "assets/portraits/seren/neutral.webp"
  expressions:
    neutral: "assets/portraits/seren/neutral.webp"
    guarded: "assets/portraits/seren/guarded.webp"
    warm: "assets/portraits/seren/warm.webp"
    smiling: "assets/portraits/seren/smiling.webp"
    blush: "assets/portraits/seren/blush.webp"
    tense: "assets/portraits/seren/tense.webp"
hooks:
  onWeekStart: "scripts/seren_hooks.js#onWeekStart"
  onActivityWillingness: "scripts/seren_hooks.js#onActivityWillingness"
  onActivityComplete: "scripts/seren_hooks.js#onActivityComplete"
  onEndingEvaluate: "scripts/seren_hooks.js#onEndingEvaluate"
  onGraduation: "scripts/seren_hooks.js#onGraduation"
endings:
  - "core.seren_unbroken_dawn"
  - "core.seren_archivist_love"
  - "core.seren_blade_chains"
  - "core.seren_new_name"
  - "core.seren_fled_alone"
```

### 3.2 Global Extensions (`definitions/*.yaml`)

#### Activity Schema (showing `anyOf` Multi-Source Unlock & Hour Cost)
```yaml
- id: core.activity_collegium_audit
  name: "Collegium Seminar Audit"
  category: "study"
  slotEligibility: ["day"]
  allowWeekends: false
  hours: 4
  tags: ["study", "magic", "social"]
  requires:
    anyOf:
      - playerPerk: "perk.arcane_tutor"
      - assistantPerk: "perk.arcane_tutor"
      - playerPerk: "perk.library_access"
      - questCompleted: "core.quest_collegium_pass"
  goldCost: 6
  goldReward: 0
  effects:
    attributes:
      int: 2.2
      arc: 2.0
    skills:
      spellcraft: 2.6
      scholarship: 2.4
    conditions:
      exhaustion: 7
      stress: 8
      mood: 0
  summary: "Sit in on open Tier-2 Leycraft lectures and annotated demonstrations."
```

#### Custom Derived Skill Schema
```yaml
- id: my_mod.runecraft
  name: "Runecraft"
  description: "Inscribing stable mana glyphs onto wards, armor, and tools."
  parentAttributes:
    primary: ["arc", "int"]
    secondary: ["dis"]
  capGroup: "arcane"
  defaultCap: 100
```

#### Trainer Perk Schema
```yaml
- id: perk.arcane_tutor
  name: "Leycraft Tutor"
  branch: "arcana"
  costSp: 2
  requiresPerks: []
  description: "Unlocks Collegium seminars, raises arc/spellcraft/alchemy caps by +5, and improves magic training by +10%."
  capBonuses:
    arc: 5
    spellcraft: 5
    alchemy: 5
  tagGainMultipliers:
    magic: 1.10
    alchemy: 1.10
```

#### Item / Gift Schema
```yaml
- id: core.item_rosemary_tea
  name: "Warm Rosemary & Honey Tea"
  category: "gift"
  priceGold: 18
  tags: ["domestic", "rest", "comfort"]
  effects:
    conditions:
      stress: -14
      exhaustion: -8
      mood: 10
    relationships:
      trust: 4
      affection: 3
  description: "A steaming ceramic pot steeped gently—favored on rainy evenings."
```

#### Race, Origin & Assistant Schemas (Concise Examples)
```yaml
races:
  - id: core.wolfkin
    name: "Wolfkin"
    description: "Sharp-sensed beastkin known across Emerald Reach courier lines."
    attributeOffsets:
      agi: 4
      vit: 3
      cha: 2
    flavorPerk: "Keen Hearing & Trail Nose"

origins:
  - id: core.origin_retired_silver
    name: "Retired Silver Adventurer"
    startingGold: 180
    startingRenown: 15
    startingPerks:
      - "perk.martial_mentor"
      - "perk.expedition_lead"
    statOffsets:
      str: 18
      vit: 16
      martial: 22
      survival: 18

assistants:
  - id: core.asst_bram
    name: "Bram Ironkettle"
    species: "dwarf"
    weeklyWageGold: 25
    perks:
      - "perk.martial_mentor"
      - "perk.forge_mastery"
    stats:
      str: 72
      vit: 78
      martial: 74
      crafting: 82
      survival: 50
    bio: "Retired dwarven sapper and smith who loves ginger stew and sturdy footwork."
```

#### Ending Definition Schema
```yaml
- id: core.seren_unbroken_dawn
  title: "Unbroken Dawn"
  priority: 120
  endingGroup: "graduation"
  tier: "unique_best"
  conditions:
    allOf:
      - flag: "seren.freedom_resolved"
      - flag: "seren.drell_indicted"
      - customStat:
          id: guard
          lte: 25
      - relationship:
          axis: trust
          gte: 75
  scene: "scenes/seren_ending_dawn.yaml"
  postRun:
    npcStatus: "assistant_available"
    romanceActive: false
    unlockPortrait: "assets/cgs/seren_dawn.webp"
```

---

## 4. Structured YAML Scene Graph Specification

Branching events, night conversations, expeditions, and endings are written as **declarative YAML scene graphs**—fully schema-validated, diff-friendly, and ready for a future visual node editor.

### 4.1 Node Types
| `type` | Required Fields | Purpose |
| :--- | :--- | :--- |
| `narrative` | `text`, optional `speaker`, `portrait`, `cg`, `sfx`, `next` | Displays templated Markdown prose and waits for Continue (or advances straight into `choices`). |
| `choice` | `prompt`, `options[]` (`label`, optional `when`, `next`, `cost`, `hint`) | Renders player choices; options failing `when` are hidden or disabled with `lockedReason`. |
| `skill_check` | `check` (`attributes`, `skills`, `difficulty`, `allowPartial`, `assistantHelps`), `outcomes` (`critical_success`, `success`, `partial`, `failure`) | Uses the exact logistic odds math in [`03-mechanics-and-formulas.md`](03-mechanics-and-formulas.md#5-interactive-narrative-skill-check-math). |
| `branch` | `cases[]` (`when`, `next`), `default` | Instant silent logic jump based on stats, flags, pronouns, or scripts. |
| `effect` | `deltas` (stats, conditions, relationships, customStats, gold, flags, items), `next` | Applies declarative state changes atomically. |
| `set_portrait` | `expression`, optional `actor`, `next` | Changes displayed portrait expression or clears CG overlay. |
| `play_sfx` | `cue` (built-in synth ID or pack asset path), `next` | Plays Web Audio / audio file cue. |
| `call_script` | `script` (`file#export`), optional `args`, `next` | Invokes a pure QuickJS hook returning deltas/flags/branch key. |
| `end_scene` | optional `returnAction`, `triggerEndingId` | Closes the scene and resumes the simulation (or transitions to Ending). |

### 4.2 Safe Text Templating Syntax
Templates use a **strict non-eval Handlebars-like subset** (zero raw JS evaluation in text strings):
- Variables: `{{player.name}}`, `{{sanctuary.name}}`, `{{trainee.name}}`, `{{trainee.shortName}}`, `{{calendar.season}}`, `{{calendar.day}}`.
- Pronoun helpers (auto-capitalize via `Pronoun` / `Cap`):
  - `{{pronoun player "they"}}` -> `he` / `she` / `they`
  - `{{pronoun player "them"}}` -> `him` / `her` / `them`
  - `{{possessive player}}` -> `his` / `her` / `their`
  - `{{verb player "walks" "walk"}}` -> plural/singular agreement
- Conditionals:
  - `{{#if (hasTag player.anatomy "tall")}}...{{else}}...{{/if}}`
  - `{{#if (gte trainee.relationships.trust 65)}}...{{/if}}`
  - `{{#if (hasFlag "seren.warden_ally")}}...{{/if}}`

### 4.3 Example Scene Graph (`scenes/seren_ambush.yaml`)
```yaml
id: core.scene_seren_tracker_evening
title: "Footsteps Below the Terrace"
trigger:
  character: "core.seren_vale"
  customStatGte:
    id: pursuit_heat
    value: 75
  onceFlag: "seren.tracker_warning_seen"
start: "intro"
nodes:
  intro:
    type: "narrative"
    speaker: "Seren Vale"
    portrait: "tense"
    sfx: "door_knock_soft"
    text: |
      The amber lamps along the terrace flicker against evening fog. **{{trainee.name}}**
      sets the ledger gently beside the hearth, listening to boots pause down by the garden gate.

      "Two riders stopped outside the apothecary awning twice today, {{player.name}},"
      she says quietly. "Same grey cloaks Drell's debt-brokers wear in the Cinderveil."
    next: "decision"

  decision:
    type: "choice"
    prompt: "How do you respond tonight?"
    options:
      - label: "Slip out to misdirect the scouts with a false trail."
        hint: "Subterfuge / Agility check"
        next: "misdirect_check"
      - label: "Send word to our Concord Warden contact for an immediate sweep."
        when:
          flag: "seren.warden_ally"
        hint: "Safe legal option"
        next: "warden_sweep"
      - label: "Brew tea, lock the shutter latch, and ask Seren what she prefers."
        hint: "Lowers Guard & Stress; keeps watch"
        next: "comfort_choice"

  misdirect_check:
    type: "skill_check"
    check:
      actor: "trainee"
      attributes:
        agi: 0.45
        int: 0.35
      skills:
        subterfuge: 0.90
      difficulty: 62
      allowPartial: true
      assistantHelps: true
    outcomes:
      critical_success: "misdirect_crit"
      success: "misdirect_ok"
      partial: "misdirect_partial"
      failure: "misdirect_fail"

  misdirect_crit:
    type: "effect"
    deltas:
      customStats:
        pursuit_heat: -30
        guard: -6
      relationships:
        trust: 6
      flags:
        set: ["seren.tracker_warning_seen"]
    next: "end_ok"

  misdirect_ok:
    type: "effect"
    deltas:
      customStats:
        pursuit_heat: -18
        guard: -3
      relationships:
        trust: 4
      flags:
        set: ["seren.tracker_warning_seen"]
    next: "end_ok"

  misdirect_partial:
    type: "effect"
    deltas:
      customStats:
        pursuit_heat: -8
      conditions:
        stress: 10
        exhaustion: 10
      flags:
        set: ["seren.tracker_warning_seen"]
    next: "end_tense"

  misdirect_fail:
    type: "effect"
    deltas:
      customStats:
        pursuit_heat: 8
      conditions:
        stress: 15
      flags:
        set: ["seren.tracker_warning_seen", "seren.tracker_spotted"]
    next: "end_tense"

  warden_sweep:
    type: "effect"
    deltas:
      customStats:
        pursuit_heat: -35
        guard: -8
      relationships:
        trust: 8
      flags:
        set: ["seren.tracker_warning_seen"]
    next: "end_ok"

  comfort_choice:
    type: "effect"
    deltas:
      customStats:
        guard: -5
        pursuit_heat: 4
      conditions:
        stress: -12
        mood: 8
      relationships:
        trust: 5
        affection: 3
      flags:
        set: ["seren.tracker_warning_seen"]
    next: "end_warm"

  end_ok:
    type: "narrative"
    speaker: "Seren Vale"
    portrait: "warm"
    text: "By midnight the lane below is silent again. For the first time all week, {{trainee.name}}'s shoulders relax."
    next: "done"

  end_tense:
    type: "narrative"
    speaker: "Seren Vale"
    portrait: "guarded"
    text: "You dodge detection—barely. 'We need sharper proof before they check every inn ledger in Lanternford,' she murmurs."
    next: "done"

  end_warm:
    type: "narrative"
    speaker: "Seren Vale"
    portrait: "smiling"
    text: |
      "Thank you for asking me instead of deciding for me," {{trainee.name}} says softly over warm ginger tea.
      {{#if (hasTag player.anatomy "tall")}}She leans just a fraction closer against your taller shoulder while watching the rain.{{/if}}
    next: "done"

  done:
    type: "end_scene"
```

---

## 5. Sandboxed JavaScript (`QuickJS WASM`) Scripting API

Custom mod scripts execute inside an isolated **QuickJS WASM VM (`quickjs-emscripten`)**—no DOM, no `fetch`, no filesystem, no `window`, no shared mutable references with host memory.

### 5.1 Sandbox Guardrails
| Constraint | Default Limit | Failure Behavior |
| :--- | :--- | :--- |
| **Execution Timeout / Gas** | `50 ms` wall/interrupt budget per hook invocation | Interrupts cleanly, logs diagnostic in Mod Manager, falls back to declarative defaults. |
| **Memory Cap** | `16 MB` per pack VM context | Terminates runaway allocation without crashing the app or losing saves. |
| **State Mutation Model** | **Pure-return intent/delta objects** | Host freezes/clones `ctx` snapshot as JSON; script returns `{ ... }` delta intent; host validates, clamps, and enforces hard consent invariants before applying. |
| **Determinism** | `ctx.rng()` seeded from `RunState.rngState` | Scripts never call `Math.random()` (stubbed to use `ctx.rng()` or throw lint warning). |

### 5.2 Hook Catalog
| Hook Name | When It Fires | Allowed Return Shape |
| :--- | :--- | :--- |
| `onWeekStart(ctx)` | Every Monday `08:00` | `{ deltas?, queueSceneIds?, logMessages? }` |
| `onActivityWillingness(ctx)` | Before previewing or running any activity | `{ allow?, willingnessOffset?, reasonCode?, line? }` |
| `onActivityComplete(ctx)` | Right after an activity finishes | `{ deltas?, queueSceneIds?, logMessages? }` |
| `onCustomStatTick(ctx)` | End of each day (`24:00`) | `{ customStatDeltas?, queueSceneIds?, warnings? }` |
| `onSceneCondition(ctx)` | Evaluating `when.script` or `call_script` | `{ pass: boolean, branchKey?, deltas? }` |
| `onEndingEvaluate(ctx)` | Before prioritized ending selection | `{ bonusFlags?, blockEndingIds?, unlockEndingIds? }` |
| `onGraduation(ctx)` | After ending is selected | `{ extraFlags?, npcMeta?, logMessages? }` |

*(Hard Engine Invariant: Even if a script returns `{ allow: true, willingnessOffset: 999 }`, the host **still** refuses `intimate`-tagged actions if crisis health/exhaustion/stress/mood blocks apply, unless the user explicitly toggles sandbox debug cheats.)*

### 5.3 Concrete Hook Example (`scripts/seren_hooks.js`)
```javascript
export function onActivityWillingness(ctx) {
  const { activity, trainee } = ctx;
  const guard = trainee.customStats.guard ?? 80;
  const trust = trainee.relationships.trust ?? 0;

  // Hard consent lock: Seren never engages in intimate actions until her guard drops and trust is earned.
  if (activity.tags.includes("intimate")) {
    if (guard > 25 || trust < 65) {
      return {
        allow: false,
        reasonCode: "seren_guard_locked",
        line: "Seren steps back gently, holding her wrist. \"I trust you more every week, truly—I'm just not ready to be touched like that yet. Please give me a little more time.\"",
      };
    }
    return { allow: true, willingnessOffset: 5 };
  }

  // Avoid loud public performance early while Drell's trackers are sniffing Lanternford.
  if (activity.tags.includes("performance") && (trainee.customStats.pursuit_heat ?? 0) >= 40) {
    return {
      allow: false,
      reasonCode: "seren_too_visible",
      line: "\"A stage full of travelers? I'd rather not hand Drell's scouts a map straight to your door.\"",
    };
  }

  return { willingnessOffset: guard > 60 && activity.tags.includes("risky") ? -18 : 0 };
}

export function onWeekStart(ctx) {
  const heat = ctx.trainee.customStats.pursuit_heat ?? 0;
  const nextDelta = ctx.flags.includes("seren.warden_ally") ? 0.5 : 1.5;
  const queueSceneIds = [];

  if (heat >= 75 && !ctx.flags.includes("seren.tracker_warning_seen")) {
    queueSceneIds.push("core.scene_seren_tracker_evening");
  }

  return {
    deltas: { customStats: { pursuit_heat: nextDelta } },
    queueSceneIds,
    logMessages: heat >= 50 ? ["Unfamiliar cloaked riders were glimpsed down in Bridge Market."] : [],
  };
}

export function onActivityComplete(ctx) {
  const { activity, outcome } = ctx;
  const deltas = { customStats: {} };

  if (outcome === "refused" && activity.tags.includes("intimate")) {
    // Respecting a refusal actively builds safety and softens emotional guard.
    deltas.customStats.guard = -2;
  } else if (activity.tags.includes("bonding")) {
    deltas.customStats.guard = -1.5;
  } else if (activity.tags.includes("performance")) {
    deltas.customStats.pursuit_heat = 6;
  } else if (activity.tags.includes("stealth")) {
    deltas.customStats.pursuit_heat = -5;
  }

  return { deltas };
}
```

---

## 6. Asset Specification (Portraits, CGs & Audio)

### 6.1 Images (Portraits & Scene CGs)
- **Formats:** `WebP` (recommended for small Android `.simpack` zips), `PNG`, or `SVG`.
- **Portraits:** Recommended `3:4` aspect ratio (`768×1024` ideal; transparent or soft vignette backdrop). Standard expression keys: `neutral`, `smiling`, `warm`, `laughing`, `blush`, `flirty`, `thoughtful`, `guarded`, `tense`, `sad`, `tired`, `surprised`. Missing keys gracefully fall back to `default`, or to the built-in procedural SVG placeholder when no image file is bundled.
- **Scene CGs:** Recommended `16:9` (`1280×720` or `1600×900`) — rendered smoothly inside the narrative stage with tap/click fullscreen zoom on Android & Desktop.
- **Archive Target:** Keep individual character packs under `25 MB` for snappy browser IndexedDB import on mobile devices.

### 6.2 Audio Cues (SFX & BGM)
- **Formats:** `OGG` (preferred) or `MP3`, short SFX under `2s` (`44.1kHz`).
- **Built-in Placeholder Cues:** Authors can reference built-in Web Audio procedural cue names (`page_turn`, `coin_chime`, `door_knock_soft`, `tea_pour`, `sword_clack`, `success_bell`, `gentle_fail`, `level_up`, `hearth_crackle`) without bundling any audio files.

---

## 7. Validation & Authoring Workflow

1. **Schema Validation on Import:** Every pack's `manifest.yaml`, character definitions, global extensions, and scene graphs are parsed via `js-yaml` (or `JSON.parse`) and validated against strict `zod` / JSON schemas before activation.
2. **Referential Integrity Checks:** Loader flags missing scene IDs, broken portrait paths, invalid `next` node links, unknown `parentAttributes`, circular pack dependencies, or undeclared `overrides` with exact `file:path:line` error cards in the Mod Manager.
3. **QuickJS Dry-Run Check:** Optional *Validate Pack* button runs a quick sandbox smoke test verifying JS syntax and clean exports before enabling.
4. **Hot-Reload Dev Mode (Desktop & Local Vite):** Unpacked folders inside the local `mods/` directory can be reloaded with one click without restarting the app or losing the current test save.
