# Game Design Document — Hearth & Horizon *(working title)*

> **Document Status:** Step 1 Specification (canonical player-facing design).
> **Cross-References:** World lore in [`02-world-bible.md`](02-world-bible.md) · Exact math in [`03-mechanics-and-formulas.md`](03-mechanics-and-formulas.md) · Mod schemas in [`04-modding-and-pack-spec.md`](04-modding-and-pack-spec.md) · Engine & UI architecture in [`05-technical-architecture.md`](05-technical-architecture.md).

---

## 1. Vision, Pillars & Tone Guardrails

**Hearth & Horizon** is a long-form, modular, text-based high-fantasy raising simulation. You play an independent mentor operating **The Wayfarer's Hearth**—a guildhouse sanctuary on the upper terrace of the frontier city of **Lanternford** in the realm of **Calderis**. People voluntarily seek out the Hearth to learn a trade, recover from hard roads, earn a guild charter, or build a new life.

### 1.1 Core Design Pillars
1. **Cozy Baseline, Real Horizons:** Day-to-day play centers on warm routines, skill growth, meals at the hearth, quirky town errands, and steady companionship. Tension and stakes come from goals, festivals, guild trials, money decisions, and each trainee's personal story—not relentless bleakness.
2. **Respectful, Adult-Forward Romance:** Mature romantic and sensual themes are explicitly supported in the base game and encouraged where they fit the character. Intimacy is always **earned, reciprocal, and consent-gated**, grounded in Trust, Affection, Desire, Condition, and character-specific boundaries.
3. **Deep Schedule & Stat Expression:** A Princess-Maker-inspired stat sheet (7 Base Attributes, 13 Derived Skills, 4 Condition Meters, 3 Relationship Axes, plus unlimited character-specific custom stats) pairs with a 7-day Day/Night Weekly Planner and tag-based Willingness.
4. **Agency & Persisting Consequences:** Past trainees do not vanish into a gallery screen—they stay in Lanternford as friends, visitors, specialists you can hire as your Lead Assistant, and ongoing partners if you earned a romance ending (honoring monogamous vs. polyamorous preferences).
5. **Mod-First Architecture:** Every starter character, activity, race, perk, item, and event uses the exact same YAML/JSON + QuickJS WASM pack format available to community creators.

### 1.2 Tone Guardrails & Content Warnings
- **No Gratuitous Darkness:** Themes such as coercion, slavery, or assault are excluded from the game's core tone. When a character pack chooses to engage with a darker premise (for example, `core.seren_vale`, an escaped former captive confronting her former master), the conflict serves recovery, agency, and justice—never exploitation, romanticized coercion, or helpless suffering.
- **No Coerced Intimacy:** Across the entire engine, activities tagged `intimate` **never** have a "push past reluctance" state. If Trust, Mood, Exhaustion, or a character's custom consent script rejects an intimate action, the trainee refuses respectfully and clearly, explaining what they need or how they feel.
- **Mandatory Content Warning Metadata:** Every character pack and global pack declares structured tags in `manifest.yaml` (e.g., `slice-of-life`, `adult-consensual`, `adult-forward`, `cw:past-slavery`, `cw:pursuit-violence`, `cw:trauma`).
- **Opt-In Content Filters:** Players set global visibility preferences at game start and in Settings (e.g., hide packs tagged `cw:past-slavery`, soften explicit prose via optional scene variants when authors supply them, or preview every warning before activating a mod in the Mod Manager).

---

## 2. Core Gameplay Loop

```mermaid
flowchart TD
    A["Player Creation (Identity, Race, Origin, Traits)"] --> B["Sanctuary Hub & Trainee Selection (Renown / Progression Gates)"]
    B --> C["Assign Lead Assistant (Hired Specialist or Past Trainee)"]
    C --> D["Weekly Planner (7 Days: 12h Day + 4h Night + Templates)"]
    D --> E["Execute Day-by-Day Sequentially"]
    E --> F{"Pause Trigger? (Event, Refusal, Night Pause, Warning, Milestone)"}
    F -- "Yes" --> G["Interactive Scene / Skill Check / Choice"]
    G --> H{"Run Ended? (Manual Grad, Deadline, Climax, Crisis)"}
    F -- "No" --> H
    H -- "No" --> E
    H -- "Yes" --> I["Prioritized Ending Evaluation (Unique -> Specialized -> Generic)"]
    I --> J["Rewards (Gold, Skill Points, Renown) & Trainer Skill Spend"]
    J --> K["Persistent World Update (NPC, Assistant Unlock, Romance State, Chronicle)"]
    K --> B
```

### 2.1 Macro Loop (Across Runs)
1. **Create Your Mentor:** Customize identity, presentation tags, race, origin background, Sanctuary name, and starting traits.
2. **Recruit a Trainee:** Choose an available character whose `renown` and progression gates you meet. Preview their archetype, content tags, willingness hints, and arc length before accepting.
3. **Run the Sanctuary:** Hire or invite 1 Active Lead Assistant (swappable between weeks), buy supplies or Sanctuary room upgrades, and guide the trainee across a long-form campaign (months to 1+ in-game 360-day years).
4. **Graduate & Resolve:** Trigger manual graduation once eligible, reach a character's climax event, or hit a deadline or crisis ending.
5. **Invest & Expand:** Spend earned **Gold** on Sanctuary upgrades/gear and **Skill Points** on Trainer Perks to unlock higher stat caps, new training disciplines, and new endings.
6. **Persist the World:** The graduated trainee settles into Lanternford based on their ending—appearing in town scenes, offering Assistant contracts, visiting the Hearth, or continuing an active romance—while you welcome your next trainee.

### 2.2 Micro Loop (Week-to-Week)
1. **Monday Morning Briefing:** Review the week's calendar (weather, weekend markets, upcoming festivals, custom stat alerts, pursuit or charter countdowns). Optionally swap your Lead Assistant or adjust Sanctuary errands.
2. **Plan the Week:** Fill the 7-day planner with Day (`12h`) and Night (`4h`) activities, assign who supervises each block (**Player**, **Assistant**, or **Unsupervised**), and slot your own **Player Self-Action** whenever the Assistant covers the trainee (or when the trainee works/rests solo). Apply saved Day, Night, or Week templates with one click.
3. **Execute & Respond:** Press **Run Week** (or step **1 Day**). The simulation resolves activities hour-by-hour, logging stat deltas, coin earned, and brief flavor snippets. It pauses automatically on story events, willingness refusals, condition warnings, interactive Night pauses (if enabled), milestones, or scheduled quests.
4. **Sunday Night Wrap-Up:** Review weekly growth summary, pay optional Assistant wage and light upkeep, check mail/visitors, and queue the next week.

---

## 3. Player Character Creation

Player creation is both **mechanically meaningful** and **narratively reactive**. Every field is exposed to YAML scene templates and QuickJS hooks so dialogue and romantic prose reflect who you actually are.

### 3.1 Identity & Reactivity Fields
| Field | Options / Purpose | Mechanical & Narrative Impact |
| :--- | :--- | :--- |
| **Name** | Free text (default preset selectable) | Inserted via `{{player.name}}` in prose, letters, and guild charters. |
| **Sanctuary Name** | Free text (default: *The Wayfarer's Hearth*) | Used on guild ledgers, letters, and UI headers. |
| **Gender & Pronouns** | Preset sets (`he/him`, `she/her`, `they/them`) or custom subject/object/possessive/reflexive + verb agreement (`is`/`are`) | Powers pronoun helpers (`{{pronoun player "they"}}`, `{{possessive player}}`) across all scenes and endings. |
| **Anatomy & Presentation Tags** | Optional tag checklist (e.g., `masculine-frame`, `feminine-frame`, `androgynous`, `tall`, `short`, `penis`, `vulva`, `breasts-flat`, `breasts-full`, `horns`, `tail`, `fangs`, etc.) | Optional—used strictly for accurate romantic/intimate prose via conditional blocks (`{{#if (hasTag player.anatomy "...")}}`). Packs fall back gracefully to neutral phrasing if omitted. |
| **Race** | Core races (`human`, `elf`, `dwarf`, `beastkin`, `monster-folk`, `demonkin`, plus mod-added races) | Grants subtle baseline attribute nudges, 1 racial flavor perk, and reactivity with NPCs (e.g., instant rapport with fellow monster-folk or demonkin). |
| **Origin Background** | 5–6 curated origins (table below) | Sets starting `renown`, `gold`, Player stats/skills, **2 starting Trainer Perks**, and Sanctuary intro vignette. |
| **Starting Traits** | Pick 2 minor positive traits (or 2 positive + 1 quirk for +1 bonus Skill Point) | Examples: *Patient Listener* (`+Trust` gain), *Early Riser* (`+1h` free domestic/prep bonus once/day), *Silver-Tongued*, *Iron Stomach*, *Night Owl* (reduced late-night Exhaustion penalty), *Soft-Hearted*. |

### 3.2 Starter Origin Backgrounds
| Origin | Starting Perk Unlocks | Starting Stat Focus | Starting Gold / Renown | Flavor |
| :--- | :--- | :--- | :--- | :--- |
| **Retired Silver Adventurer** | `perk.martial_mentor`, `perk.expedition_lead` | `str`/`vit`/`martial`/`survival` | `180g` / `15` | Scarred veteran who traded bounty hunting for mentoring newcomers. |
| **Disenchanted Collegium Scholar** | `perk.arcane_tutor`, `perk.library_access` | `int`/`arc`/`spellcraft`/`scholarship` | `140g` / `12` | Left rigid academy politics to teach practical Leycraft with warmth. |
| **Traveling Troupe Maestro** | `perk.stagecraft_coach`, `perk.social_network` | `cha`/`agi`/`performance`/`etiquette` | `160g` / `15` | Former festival impresario who knows every innkeeper from the Reach to Crownlands. |
| **Frontier Apothecary** | `perk.alchemical_license`, `perk.bedside_care` | `int`/`vit`/`alchemy`/`healing` | `150g` / `10` | Managed a wartime clinic along the border; skilled in poultices and calm hands. |
| **Ex-Guild Quartermaster** | `perk.broker_charter`, `perk.steady_steward` | `int`/`dis`/`commerce`/`domestic` | `240g` / `14` | Knows contracts, supply routes, and how to turn a leaky cottage into a profitable estate. |
| **Wayward Hearthkeeper** | `perk.hearth_hospitality`, `perk.intimacy_counsel` | `cha`/`dis`/`domestic`/`intimacy` | `170g` / `10` | Ran a quiet roadside bathhouse and safe haven; deeply attuned to comfort, boundaries, and trust. |

> **Global Mod Support:** Content packs can register additional Races, Origin Backgrounds, Starting Traits, and Anatomy/Presentation tags without editing core files.

---

## 4. 360-Day Calendar, Weekly Planner & Day/Night Blocks

### 4.1 Calendar Structure
- **Year Length:** **360 days** = 4 Seasons (`Spring`, `Summer`, `Autumn`, `Winter`) × 3 Months × 30 days.
  - *Spring:* Blossom (`M1`), Rainwake (`M2`), Verdant (`M3`)
  - *Summer:* Suncrest (`M4`), Highamber (`M5`), Cidermoon (`M6`)
  - *Autumn:* Harvest (`M7`), Copperleaf (`M8`), Fogtide (`M9`)
  - *Winter:* Hearthglow (`M10`), Frostveil (`M11`), Thawreach (`M12`)
- **Rolling 7-Day Weeks:** `Mon`–`Fri` (standard town, guild, and training schedules) and `Sat`–`Sun` (Weekend — special **Bridge Market** stalls, extended town outings, festival prep, and lower-stress bonding opportunities).
- **Anchor Festivals:** Fixed seasonal events that offer unique rewards, competitions, and romantic CG moments:
  - *Blossom Trials* (`Spring M1 D15`): Friendly sparring, courier sprint, and craft showcase.
  - *Lantern Tide Festival* (`Summer M5 D20`): Glowing mana-lantern release along the river; prime romantic outing.
  - *Harvest Concord* (`Autumn M7 D28`): Celebration of the Concord of Lanternford; cross-species feasts, debates, and Guild charters.
  - *Frosthearth Eve* (`Winter M10 D25`): Cozy hearthside gift-giving, warm cider, and intimate evening scenes.
- **Ageless Cast:** The year counter increments (`Year 22 PC`, `Year 23 PC`, etc. post-Concord) for history, seasonal cycles, and character timelines, while cast members remain ageless per fantasy Sanctuary convention.

### 4.2 Daily Hour Budgets
Every day divides into three deterministic spans totaling `24h`:
- **Day Block (`12h` | `08:00–20:00`):** Main training, study, guild jobs, town errands, errands outside Lanternford, or daytime leisure. Activities cost `1h`–`6h` (or full-day `8h`–`12h` for expeditions). Unfilled hours default automatically to **Free Light Rest / Hearth Chores** (minor recovery, zero penalty).
- **Night Block (`4h` | `20:00–24:00`):** Evening reading, bathhouse, tavern shifts, sparring drills by mana-lamp, quiet Sanctuary conversations, romantic dinners, or intimate bonding.
- **Sleep (`8h` | `00:00–08:00`):** Automatic overnight recovery scaled by the **Guest Quarters / Bedroom** upgrade level. Optional *Push Past Midnight* choices during urgent story events grant extra hours at steep `exhaustion` and `stress` penalties.

### 4.3 Saved Schedule Templates & Night Pause Toggle
- **Reusable Templates:** Save and name any single **Day Block** (`"Combat Push 12h"`), **Night Block** (`"Wind-Down Bath & Tea"`), or full **7-Day Week Plan** (`"Balanced Courier Prep"`). Templates persist across runs and validate automatically when loaded onto a new trainee (highlighting locked or refused slots in amber/red before execution).
- **Night Execution Mode Toggle** (always accessible in the Planner header):
  - `Auto-Run Scheduled Nights`: Smooth, fast execution across the 360-day calendar; pauses only for story events, refusals, or warnings.
  - `Pause Every Night (Interactive Sanctuary Evening)`: Resolves the Day block automatically, then stops at `20:00` so the player can pick an interactive evening chat, gift, outing, night training, or intimate scene manually.

### 4.4 Automatic Pause Triggers
Execution yields cleanly mid-day (preserving exact hour progress) whenever any of these fires:
1. A triggered **story event, visitor arrival, or festival invitation**.
2. A **Willingness Refusal** (when a scheduled activity is refused, the player picks a respectful alternative or talks it through).
3. A **Condition Threshold Warning** (first crossing into `exhaustion >= 80`, `stress >= 80`, `health <= 25`, or character custom stat danger band).
4. A **Quest / Trial / Deadline Milestone** (e.g., Guild Silver Trial day, Charter Review, or pursuit encounter).
5. **Interactive Night Pause** (if toggled on).
6. **Optional Stop-On-Sunday-End** (always pauses before the next week begins so plans can be tuned).

---

## 5. Dual-Track Player & Active Lead Assistant System

To keep strategy rich without micromanagement sprawl, the Sanctuary fields **1 Active Lead Assistant** at a time (swappable between weeks at the Monday briefing).

### 5.1 Assistant Sources
- **Hired Specialists:** Professional NPCs based in Lanternford (see [`02-world-bible.md`](02-world-bible.md#72-starter-hired-specialists-lead-assistants) for starter specialists) who charge a modest weekly wage and cover specific disciplines, perks, and cap bonuses.
- **Past Trainees:** Any graduated trainee whose ending keeps them in Lanternford can be invited back as Lead Assistant—at a discount (or zero wage / warm room-and-board for loyal/partner endings). They retain their actual graduated stats, Derived Skills, and unlocked traits, making multi-run progression deeply rewarding.

### 5.2 Per-Block Supervision Modes
Every scheduled block assigns a **Supervision Mode** for the trainee alongside what the Player does:

| Mode | Trainee Block | Player Block | Mechanical Effect |
| :--- | :--- | :--- | :--- |
| **Direct Coaching / Bonding** | Trainee performs activity with Player | Occupied coaching/spending time with trainee | Full Player coaching bonus, unlocks Player-gated activities, advances `trust` / `affection` / `desire`, triggers 1-on-1 scenes and Mentorship XP. |
| **Assistant-Delegated** | Trainee performs activity with Lead Assistant | **Free** — Player chooses a **Self-Action** | Applies Assistant coaching bonus, unlocks Assistant-gated activities, triggers occasional Assistant/Trainee co-op scenes; Player can self-train, take a Guild Commission for Gold, visit town/past partners, or study for Perks. |
| **Unsupervised / Solo** | Rest, chores, simple jobs, or solo study | **Free** — Player chooses a **Self-Action** | Works for self-directed activities (lower gain on complex training; zero penalty on rest/sleep/simple jobs); frees Player for high-pay work or personal quests. |

> **Active Partner Visits:** Past trainees in an ongoing romantic relationship remain available during **Player Self-Action** slots (date nights, letters, Sanctuary visits) even when they are not the current run's Lead Assistant—respecting each character's `poly` vs. `monogamous` flag.

---

## 6. Activities, Quests & Sanctuary Upgrades

### 6.1 Activity Categories
1. **Attribute & Skill Training** (e.g., Yard Sparring, Obstacle Courier Run, Ley-Channeling Drills, Alchemy Bench Practice, Etiquette Tea, Lute & Stage Rehearsal) — raises stats & skills at moderate `exhaustion`/`stress` cost.
2. **Study & Theory** (e.g., Sanctuary Library Reading, Collegium Audit, Monster Field Guides) — strong `int`/`scholarship`/`arc` gains; low physical fatigue.
3. **Guild Jobs & Part-Time Work** (e.g., Message Runner, Herb Gatherer, Apothecary Helper, Tavern Server, Lantern Maintenance, Caravan Guard, Merchant Bookkeeper) — pays **Gold**, grants practical skill gains, and may trigger town encounters.
4. **Town Outings & Leisure** (e.g., Bridge Market Stroll, River Bathhouse, Park Picnic, Festival Fair) — restores `mood`/`stress`, opens gift purchases and social events.
5. **Rest & Recovery** (e.g., Hearth Nap, Full Day Off, Herbal Soak, Medical Checkup) — drops `exhaustion`, repairs `health`, stabilizes `stress`.
6. **Sanctuary Bonding & Intimacy** (e.g., Shared Hearth Dinner, Evening Talk, Walk Under the Lamps, Gift Exchange, Romantic Date, Sensual Evening / Intimate Time) — advances `trust`, `affection`, `desire`, and `intimacy`; strictly consent-gated via Willingness rules.
7. **Expeditions & Quests** (Multi-hour or full-day outings into the Emerald Reach, Glassfen, or Cinderveil Ridge) — launch multi-step **Interactive Narrative Skill Checks** yielding rare reagents, relics, renown, quest flags, or storyline advancement.

### 6.2 Interactive Narrative Skill Checks
Quests, guild exams, romantic turning points, and major confrontations resolve through structured, multi-step text encounters—never opaque dice rolls or bloated tactical combat grids:
- Each decision displays **involved stats/skills**, **relevant items/Assistant support**, and a clear **odds tier label** (e.g., *Near Certain*, *Favored*, *Even Odds*, *Risky*, *Long Shot*) alongside the exact rounded percentage if the player enables numeric odds in Settings.
- Outcomes branch across **4 tiers**: *Critical Success*, *Success*, *Costly/Partial Success*, and *Failure*—avoiding dead ends by converting failures into setbacks, alternate routes, stress/health costs, or memorable story beats.

### 6.3 Sanctuary Room Upgrades
Gold invested at **The Wayfarer's Hearth** permanently upgrades facilities across all future runs (tiers `0 -> 3`):

| Facility | Tier 1 Benefit | Tier 2 Benefit | Tier 3 Benefit |
| :--- | :--- | :--- | :--- |
| **Training Yard** | `+10` cap (`str`/`agi`/`vit`/`martial`) | `+20` cap + sparring gear | `+30` cap + mock-arena events |
| **Ley-Lit Library** | `+10` cap (`int`/`arc`/`scholarship`) | `+20` cap + Collegium journals | `+30` cap + rare theory texts |
| **Alchemy & Craft Workshop** | `+10` cap (`alchemy`/`crafting`/`healing`) | `+20` cap + reagent shelf | `+30` cap + artisan commission pay `+25%` |
| **Guest Quarters & Beds** | `+20%` overnight `exhaustion` recovery | `+40%` recovery + warm decor (`mood`) | `+60%` recovery + immune to basic chill sickness |
| **Hearth Bathhouse** | Unlocks Herbal Soak Night activity | `+30%` bath `stress` relief | Private spring (`+trust`/`+desire` scene hooks) |
| **Parlor & Garden Stage** | `+10` cap (`cha`/`etiquette`/`performance`) | `+20` cap + hosting evenings | `+30` cap + noble/merchant visitor events |
| **Kitchen & Pantry** | Lower weekly food upkeep | Better meal `mood` buffs | Feast prep (festival & romance bonus) |

---

## 7. Economy & Failure Stakes

- **Cozy Light-to-Moderate Economy:** Gold flows in from trainee Guild Jobs, Player Guild Commissions during free blocks, quest loot, festival prizes, and **End-of-Run Graduation Payouts**. Gold flows out to light weekly Pantry/Sanctuary upkeep, Lead Assistant wages (waived or discounted for certain past trainees), supplies/gifts/reagents, expedition gear, and permanent Sanctuary Upgrades.
- **No Abrupt Bankruptcy Game-Over:** If Gold hits `0`, the Sanctuary enters **Tight Purse** mode rather than ending the campaign: paid Assistant contracts pause politely at week's end until funded, luxury bath/dining activities lock, and basic pantry broth incurs a small `mood` dip (`-2/day`) until you earn coin via odd jobs or commissions.
- **Real Narrative & Care Stakes:** Neglect still matters. Letting `exhaustion` peak causes forced **Collapse** (hospital rest days + medical bill); sustained `stress >= 95` triggers a **Burnout Crisis** (giving the player a recovery choice or triggering a *Burnout / Departure* bad ending); letting `health` drop critically triggers an emergency; ignoring a character's hard story deadline (like `core.seren_vale`'s pursuit escalation or `core.vespera_ashbloom`'s Charter Review) leads to a story failure or bittersweet ending rather than a silent pass.

---

## 8. Graduation, Prioritized Endings, Meta-Progression & Persistent World

### 8.1 Flexible Per-Character Graduation
Every character defines their own pacing inside their YAML definition:
- **Minimum Baseline Day:** Prevents instant Day-1 graduation (e.g., `minGraduationDay: 45` for Talia, `60` for Vess, or `post-climax` for Seren).
- **Optional Target Milestones:** Named goals shown cleanly in the trainee's Horizon tab (e.g., *Pass Silver Courier Trial*, *Earn Collegium Sponsorship*, *Resolve Drell's Pursuit*).
- **Optional Soft or Hard Deadlines:** Soft deadlines prompt review events with grace windows (allowing extended runs); hard deadlines trigger mandatory climax/assessment scenes.
- **Manual Graduation:** Once minimum baseline (and any mandatory arc lock) is satisfied, the player can choose **Conclude Training** at the end of any week when they feel the trainee is ready.

### 8.2 Prioritized Ending Stack
At graduation (or on a forced crisis/bad-ending trigger), the engine evaluates the combined list of endings (character-pack endings + global generic endings) strictly in **descending `priority` order** and plays the **first** ending whose conditions pass:
1. **Unique Character Endings (`priority >= 100`):** Bespoke epilogues authored for that specific trainee—True Love, Freedom Triumphant, Charter Champion, Bittersweet Separation, Story Bad Endings, etc.
2. **Specialized Career / Hybrid Endings (`priority 50–99`):** Unlocked when combining high stats/skills with Trainer/Assistant Perks or quest flags (e.g., *Guild Silver-Rank Captain*, *Royal Arcane Alchemist*, *Grand Stage Virtuoso*, *Renowned Apothecary*, *Hearth Co-Steward & Partner*).
3. **Generic Fallback Endings (`priority 1–49`):** Broad archetype outcomes always available across any character mod:
   - *Warrior / Adventurer* · *Scholar / Mage* · *Master Artisan / Crafter* · *Entertainer / Bard* · *Merchant / Broker* · *Domestic Steward / Caretaker* · *Healer / Herbalist* · *Devoted Partner (Love)* · *Loyal Sanctuary Assistant* · *Free Wanderer* · *Burnout / Departure (Failure)*
4. **Guaranteed Safe Fallback (`priority 0`):** *A Quiet Fresh Start*—ensures no mod combination can ever fail to resolve an ending.

### 8.3 Post-Run Rewards & Trainer Skill Tree
Graduating a trainee awards:
- **Gold:** Funded by Guild placement grants, trainee achievements, and ending tier.
- **Skill Points (`SP`):** Spent on the permanent **Trainer Skill Tree** across 5 branches:
  - *Martial & Fieldcraft* (cap boosts, sparring efficiency, expedition safety)
  - *Arcana & Scholarship* (Leycraft tutoring, alchemy access, theory speed)
  - *Arts, Commerce & Society* (performance/etiquette coaching, job pay multipliers, network contacts)
  - *Hearth & Restoration* (rest/mood efficiency, burnout prevention, domestic mastery)
  - *Bonds & Mentorship* (trust/affection tuning, intimacy pacing, extra Lead Assistant rapport, higher Renown gain)
- **Renown:** Increases Lanternford reputation, unlocking higher-tier trainees, better Guild Commissions, and diplomatic options.

### 8.4 Multi-Source Unlock Rule
Training activities, high-tier skills, and specialized endings are **never** permanently dead-ended behind a single build. A prerequisite such as `"requires.anyOf"` passes if **any** listed condition is met:
- The **Player** owns the required Trainer Perk (or Origin starting perk), **OR**
- The **Active Lead Assistant** holds that perk/skill, **OR**
- The player completed the associated **Unlock Quest** (e.g., securing a Collegium guest pass or winning a Merchant Guild favor).

### 8.5 Persistent World, Romance Preferences & Chronicle
- **Post-Graduation Status:** Graduated trainees enter the persistent `world.npcs` roster with their final stats, ending tag, relationship axes, and availability (`available_as_assistant`, `visit_enabled`, `romance_active`).
- **Poly vs. Monogamous Respect:** Each character declares `romancePreference` (`monogamous`, `monogamous_or_trusted_poly`, or `poly_friendly`).
  - Asking a `monogamous` active partner to open the Hearth triggers an honest boundary conversation—never silent cheating. Characters marked `monogamous_or_trusted_poly` can accept a poly dynamic only through a dedicated high-Trust conversation event.
- **Account-Wide Chronicle & Gallery:** Separate from any single save timeline, the persistent Chronicle records every unlocked ending, CG placeholder/illustration, character bio milestone, and completed achievement across saves.
- **New Game+ & Optional Revisit / Retrain:** Players can either keep progressing their main persistent timeline with new trainees (and modded characters), start a **New Game+** carrying over Sanctuary Upgrades/Chronicle unlocks, or trigger an optional **Revisit / Retrain** mode on a past trainee to chase an alternate ending while preserving the Chronicle record.
