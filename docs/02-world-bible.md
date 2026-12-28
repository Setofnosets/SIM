# World Bible — The Calderis Reach & Lanternford

> **Document Status:** Step 1 Specification (canonical lore & showcase cast).
> **Cross-References:** Gameplay design in [`01-game-design-document.md`](01-game-design-document.md) · Stat mappings in [`03-mechanics-and-formulas.md`](03-mechanics-and-formulas.md) · Pack schema examples in [`04-modding-and-pack-spec.md`](04-modding-and-pack-spec.md).

---

## 1. World Overview & History of Calderis

**Calderis** is a sprawling temperate-to-volcanic continent stitched together by glowing underground veins called **ley-currents**. For centuries, the heartland **Sunspire Kingdoms** expanded outward by tapping ley-spires for prestige and war engines, pushing monster-folk, demonkin, and frontier nomads into the wild borderlands.

### 1.1 Timeline (Post-Concord Era, `PC`)
- **~180 Years Ago — The First Spire Boom:** Sunspire artificers invent stabilized amber mana-glass, ushering in urban streetlights and long-distance wards—and accelerating demands for borderland mana crystals.
- **37–22 Years Ago — The Sundering War:** Fifteen years of exhausting stalemate between the **Sunspire Kingdoms** (human and high-elven heartlands), the **Vespera Compact** (demonkin houses and allied monster-folk enclaves), and the **Free Frontier Leagues** (beastkin, dwarves, halflings, and independent river towns caught in between). Neither side could hold the volatile ley-crossed central valleys.
- **22 Years Ago — The Concord of Lanternford (`0 PC`):** Signed on the stone arch bridge spanning the **Cinder River**, the Concord ended open warfare, established the neutral trade city of **Lanternford**, outlawed cross-border chattel slavery inside Concord jurisdictions, and recognized self-governing charters for monster-folk and demonkin citizens.
- **Present Day (`22 PC` — Arcane Renaissance):** Trade booms, demobilized veterans and refugees seek fresh purposes, and guilds thrive. Peace is real and mostly cheerful on the surface—but old prejudices simmer in aristocratic Sunspire salons, and lawless magnates in the unpatrolled **Cinderveil grey zones** still ignore Concord bans.

### 1.2 Why Independent Sanctuaries Matter
Formal academies and noble orders still turn away oddballs, beastkin couriers, demonkin scholars, or displaced travelers without pedigree. Licensed **Wayfarer Sanctuaries** bridge that gap—small, guild-recognized mentor households granted civic neutrality to train, shelter, and vouch for newcomers preparing for charters, careers, or independent lives.

---

## 2. Geography & Regions

```mermaid
flowchart LR
    Crown["The Sunspire Crownlands (East - Courts & Academies)"] <-->|"East Highway"| City["Lanternford (Central Hub - Concord Bridge)"]
    Reach["The Emerald Reach (West - Timber, Farms & Groves)"] <-->|"River Road"| City
    City <-->|"Marsh Causeway"| Fen["The Glassfen & Sunken Leys (South - Reagents & Enclaves)"]
    City <-->|"Canyon Pass"| Ridge["Cinderveil Ridge & Vespera Borderlands (North - Monsters & Hot Springs)"]
```

### 2.1 Hub City: Lanternford
Lanternford straddles the rushing Cinder River, illuminated at dusk by thousands of warm honey-gold **amber mana-lamps**—both practical lighting against river fog and the city's quiet symbol of peace.

| District | Atmosphere & Function | Key Venues & Contacts |
| :--- | :--- | :--- |
| **Upper Terrace** | Breezy hillside overlooking the glowing bridge; stone lanes, cypress gardens, quiet mentor houses. | **The Wayfarer's Hearth** (player estate), **Terrace Bathhouse**, **Concord Archive Plaza**. |
| **Guildward** | Bustling timber-and-slate district ringing with hammering steel and bulletin boards. | **Adventurers' Guildhall** (trials, contracts, silver/gold ranks), **Forge & Leather Row**, **Sparring Commons**. |
| **Bridge Market** | Chaotic, joyful open-air market sprawling across and beneath the great arched bridge; weekend peak. | **Spice & Reagent Stalls**, **The Amber Lantern Tavern** (rumors, evening shifts, bards), **Curio & Gift Bazaars**, **River Ferry Dock**. |
| **Leyspire Quarter** | Shimmering pale-stone terraces humming softly with regulated ambient mana. | **Collegium of Tactile Arcana** (library audits, Charter Reviews), **Apothecary Guildhouse**, **Glassblower Wardens**. |

### 2.2 Surrounding Regions
1. **The Emerald Reach** *(Early-Game / Cozy)*
   - Rolling farmlands, mossy timber villages, ancient mossy waystones, and shallow fey groves.
   - *Trade & Errands:* Courier runs, cider harvests, lost livestock, gentle forage walks, romantic lakeside picnics.
   - *Dangers:* Mischievous sprites, territorial boar-kin, overgrown ruin snares—low lethality, ideal for early training.
2. **The Glassfen & Sunken Leys** *(Mid-Tier / Arcane & Reagent)*
   - Misty emerald marshes threaded with luminous crystal-pools where buried ley-lines surface. Home to thriving **slime-kin**, **lamia**, and reed-folk stilt towns.
   - *Trade & Errands:* High-value alchemy crystals, lamp-glass silt, herbal medicine gathering, courier boats.
   - *Dangers:* Mana-fog disorientation, territorial marsh drakes, unstable ley-blooms causing mild Mana Burn.
3. **The Cinderveil Ridge & Vespera Borderlands** *(Mid-to-High Tier / Adventure & Intrigue)*
   - Terracotta canyons, geothermal hot-spring inns, obsidian outposts, and Concord border checkpoints opening toward the Vespera Compact.
   - *Trade & Errands:* Escort missions, rare ore prospecting, diplomatic dispatches, hot-spring retreats.
   - *Dangers:* High-tier cliff wyverns, volcanic rifts, and **unpatrolled grey-zone estates** where outlaw slavers and bounty houses (such as **Lord Cassian Drell**) still operate outside Concord reach.
4. **The Sunspire Crownlands** *(High-Tier / Prestige & Politics)*
   - Polished marble capitals, noble vineyards, royal academies, and silk-draped merchant syndicates.
   - *Trade & Errands:* Gala invitations, etiquette audits, noble commissions, charter appeals, high-pay contracts.
   - *Dangers:* Cutthroat contracts, old-money bigotry against monster-folk/demonkin, and costly reputation traps rather than raw monsters.

---

## 3. Magic System: Tactile Mana (Leycraft)

Magic in Calderis behaves like **heat, breath, and water pressure**—tangible, physical, and bounded by endurance. Everyone has a subtle resonance, though only those who cultivate their internal **Mana Vessel** (measured by the `arc` attribute) channel it intentionally.

### 3.1 Three Tiers of Leycraft
| Tier | Name | Common Uses | Accessibility |
| :--- | :--- | :--- | :--- |
| **Tier 1** | **Hearthcraft** | Amber mana-lamps, chill-boxes, stove sparks, minor wards, mending stitches, soothing poultices. | Everyday townsfolk utility; cheap mana-stones power household tools without needing high `arc`. |
| **Tier 2** | **Disciplined Spellcraft & Alchemy** | Combat wards, elemental shaping, potion brewing, reagent stabilization, healing sutures, glamour illusions, courier speed-sigils. | Requires structured training (`spellcraft`, `alchemy`, `healing`) and Collegium safety standards. |
| **Tier 3** | **High Arcana & Relics** | Ley-anchor manipulation, summoning, planar rift sealing, grand wards, sentient artifices, soul-binding contracts. | Rare, expensive, heavily regulated, and physically dangerous—reserved for major quests, ancient relics, and climaxes. |

### 3.2 Physical Costs & Mana Burn
- Overdrawing a Mana Vessel causes **Mana Burn**—trembling fingers, migraine heat, nosebleeds, and temporary spikes in `exhaustion` and `stress`.
- Ambient ley-density varies by location (high in the **Glassfen** and **Leyspire Quarter**, dry in **Sunspire** stone halls), modifying `spellcraft`/`alchemy` study gains and event outcomes.
- **Vespera Demonkin** possess naturally reactive Vessels that absorb trace ambient emotional/vital mana during intimacy or close trust—explaining `core.vespera_ashbloom`'s *Mana Craving* mechanic as a warm, biological quirk rather than a lethal curse.

---

## 4. Peoples, Races & Social Dynamics

All playable races and trainee species share full legal personhood under the Concord—even if old habits die slower outside Lanternford.

| Race | Cultural Traits & Flavor | Social Standing & Friction |
| :--- | :--- | :--- |
| **Humans** | Adaptable, numerous, heavily represented in guilds, river trade, and Sunspire houses. | Default majority; few hurdles, though Frontier humans often distrust Sunspire aristocrats. |
| **Elves & Half-Elves** | Long-lived craftspeople, archivists, and grove-keepers; Half-Elves bridge towns with quiet resilience. | Respected in archives and courts; Half-Elves occasionally face quiet snobbery from pure-blood Sunspire lineages. |
| **Dwarves** | Master smiths, bridge engineers, hearth-brewers, and fiercely fair contract writers. | Deeply trusted across all factions; built Lanternford's Great Concord Bridge. |
| **Beastkin** *(Wolfkin, Foxkin, Catkin, etc.)* | Expressive ears/tails, keen senses, thriving in courier leagues, forestry, and scouting. | Warmly welcomed in Lanternford and the Reach; sometimes patronized as "merely scrappy" by Sunspire elites. |
| **Monster-Folk** *(Lamia, Arachne, Slime-kin, Harpy, Dragonkin)* | Diverse physical anatomy and thermal/habitat needs; pillars of Glassfen alchemy, weaving, and sky-couriering. | Lanternford accommodates ramps, warm pools, and silk looms; Sunspire provinces still levy petty "exotic transit" fees. |
| **Demonkin & Vespera Kin** *(Succubi/Incubi, Tiefling-like lines)* | Expressive horns/tails, sharp wits, vibrant fashion, deeply value **explicit consent** due to stereotypes framing them as tempters. | Legally protected by Concord Charter, yet routinely scrutinized by conservative review boards requiring extra proof of civic goodwill. |

> **World Note on Slavery:** Inside Lanternford and Concord-patrolled roads, owning or selling a sapient person is a **severe felony** enforceable by the **Concord Wardens**. It persists only illegally in lawless grey-zone pockets of the **Cinderveil** or masked under fraudulent "indenture" contracts written in corrupt border baronies—making rescued survivors' arcs grounded in real law, allies, and justice.

---

## 5. The Wayfarer's Hearth (Sanctuary Estate)

Perched on Lanternford's **Upper Terrace**, overlooking the glowing Amber Bridge, **The Wayfarer's Hearth** starts as a slightly creaky, warm-hearted two-story timber guildhouse with a cobbled courtyard and a mossy garden wall.

- **Main Floor:** Hearthside common room (meals, evening talks, tea), small ledger desk, coat rack lined with mismatched boots, kitchen smelling of baked rosemary and apple cider.
- **Upper Floor:** Player's study/quarters, sunlit **Guest Quarters** for the active trainee (and a spare loft room for the Lead Assistant or visiting past partners).
- **Yard & Outbuildings:** Expands across upgrade tiers into a proper estate—**Training Yard**, **Ley-Lit Library**, **Alchemy & Craft Workshop**, **Hearth Bathhouse** (steaming tiled pools lit by floating amber lamps), and **Parlor & Garden Stage**.
- **Atmosphere:** Even when the trainee faces tough exams or past ghosts, the Hearth itself is a **safe harbor**: nobody enters without invitation, and the door latch stays keyed to trust.

---

## 6. Key Factions & Dangers

| Faction | Role in Calderis | Tone & Relationship to the Hearth |
| :--- | :--- | :--- |
| **The Adventurers' Guild** | Certifies couriers, scouts, monster specialists, and escort ranks (`Bronze -> Silver -> Gold`). | Mostly pragmatic, upbeat, and merit-based; issues jobs, trials, and post-run grants. |
| **Collegium of Tactile Arcana** | Regulates Tier 2/3 Leycraft, approves alchemy licenses, runs Charter Reviews for exotic scholars. | Pompous in places, genuinely safety-minded in others; key stage for Vess's arc. |
| **Concord Wardens** | Neutral peacekeepers patrolling Lanternford, the Great Bridge, and major trade roads. | Dependable allies against illegal slavers, smugglers, and rift crises—when given proof. |
| **Merchant Syndicates** | Trade houses, caravan financiers, and bridge-stall collectives. | Source of steady contracts, luxury gifts, rare reagents, and occasional sharp-bargain friction. |
| **Drell's Borderland Network** | Outlaw magnate **Lord Cassian Drell**'s private retainers, debt-brokers, and gray-zone bounty hunters operating just past Concord mile-markers. | Primary grounded antagonist force for `core.seren_vale`; dangerous via blackmail, hired trackers, and legal loopholes—defeated through evidence, diplomacy, or direct confrontation. |
| **Frontier Hazards & Ley-Rifts** | Territorial monsters, sudden mana-storms, unstable ruin wards. | Action flavor for expeditions and skill checks without turning daily city life into bleak survival horror. |

---

## 7. Core Showcase Pack — Starter Cast & Assistants

All 3 starter trainees ship inside the official `core` pack to prove every pillar of the engine: chill slice-of-life, monster-folk adult-forward romance with custom stats, and carefully framed darker-backstory healing & conflict.

### 7.1 Starter Trainees

#### 1. **Talia Redbrier** (`core.talia_redbrier`) — *Cozy Frontier Courier*
- **Species / Age Presentation:** Wolfkin (adult, early 20s feel; ageless cast convention).
- **Unlock Gate:** `renown >= 0` (available immediately as the recommended first trainee).
- **Content Tags:** `["slice-of-life", "adventure", "romance-warm", "adult-consensual"]`
- **Romance Preference:** `monogamous_or_trusted_poly` *(prefers loyalty first; can open to trusted partners through a high-Trust evening event).*
- **Premise & Voice:** Bright, earnest, fidgety-eared runner from a logging village in the Emerald Reach. She loves sprint trails, warm ginger buns, and honest praise—and dreams of earning a **Guild Silver-Rank Courier/Pathfinder badge** to link remote frontier hamlets safely.
- **Stat & Willingness Profile:**
  - *High baseline:* `agi`, `vit`, `survival`. *Growth gaps:* `etiquette`, `scholarship`, `spellcraft`.
  - *Enthusiastic:* `physical`, `outdoors`, `work`, `bonding`. *Reluctant:* `study`, `etiquette`.
- **Custom Stat:** **`wanderlust` (*Trail Fever*, `0–100`)** — rises by `+3/day` when kept indoors all day; drops when running `outdoors` errands, courier shifts, or expeditions. Above `75`, indoor `study`/`domestic` gains suffer `-15%` and she hints affectionately at wanting an evening walk.
- **Pacing & Climax:** Manual graduation unlocks **Day 45**. Soft target: **Blossom / Silver Trial** around **Day 360** (can extend another season if unprepared).
- **Sample Unique Endings:** *Golden-Road Pathfinder*, *Shield-Bearer of the Reach*, *Lanternford Hearth Partner & Captain*, *Restless Trail Runner*.

#### 2. **Vespera "Vess" Ashbloom** (`core.vespera_ashbloom`) — *Vespera Alchemist-Scholar*
- **Species / Age Presentation:** Vespera Succubus-Kin (adult, mid-20s feel; expressive curled horns, spade tail, round brass spectacles).
- **Unlock Gate:** `renown >= 15` (unlocked early via starter origins or after 1 run).
- **Content Tags:** `["adult-forward", "monster-folk", "romance-playful", "mild-prejudice"]`
- **Romance Preference:** `poly_friendly` *(cheerfully open-hearted and transparent about boundaries; enjoys teasing, consent-explicit negotiations, and warm Hearth camaraderie).*
- **Premise & Voice:** Witty, slightly dramatic, unapologetically flirty alchemist seeking formal **Collegium Charter sponsorship** so she can open Lanternford's first cross-species tonic shop—tired of committees clutching their pearls whenever someone with horns requests a glassware permit.
- **Stat & Willingness Profile:**
  - *High baseline:* `int`, `arc`, `cha`, `alchemy`, `intimacy`. *Growth gaps:* `str`, `vit`, `martial`, `domestic`.
  - *Enthusiastic:* `alchemy`, `magic`, `study`, `intimate` (once `trust >= 45`). *Reluctant:* `physical`, heavy labor.
- **Custom Stats:**
  - **`mana_hunger` (*Mana Craving*, `0–100`)** — climbs slowly during heavy `spellcraft`/`alchemy` work (`+4/day`) and passively (`+2/day`). Below `60`, harmless warm banter; at `60–79`, mild distraction (`-10%` focus) prompting playful craving scenes offering **safe alternatives** (sharing refined mana-crystal tea, Leyspire bath soak, **or** consensual `intimate` bonding with a willing partner); at `80+`, restless Mana Flush event until relieved.
  - **`civic_standing` (*Guild Acceptance*, `0–100`)** — shaped by Collegium audits, public charity alchemy jobs, and etiquette prep; heavily modifies the Charter Review Board outcome.
- **Pacing & Climax:** Manual graduation unlocks **Day 60**. Soft-to-hard **Charter Review Board** on **Day 360** (1-year arc, extendable via a `collegium_appeal` skill check if needed).
- **Sample Unique Endings:** *Chartered Apothecary Luminary*, *Vespera Ambassador of Leycraft*, *Velvet & Glass Co-Conspirator (Romance)*, *Midnight Salon Proprietress*, *Denied Charter — Underground Alchemist*.

#### 3. **Seren Vale** (`core.seren_vale`) — *Escaped Former Captive*
- **Species / Age Presentation:** Half-Elf (adult, mid-20s feel; quiet slate-blue eyes, careful posture, deft fingers).
- **Unlock Gate:** `renown >= 30` *(also gated behind the player acknowledging the pack's content warning filter)*.
- **Content Tags:** `["cw:past-slavery", "cw:pursuit-violence", "healing-arc", "slow-burn-romance", "adult-consensual"]`
- **Romance Preference:** `monogamous` *(deeply values exclusivity, safety, and chosen devotion once Trust is finally built).*
- **Premise & Voice:** Former ledger-clerk and herbal assistant who slipped free from **Lord Cassian Drell**'s illicit Cinderveil borderland estate during a storm—carrying stolen forged-indenture proof. She knocks on the Hearth's door voluntarily, asking not for charity, but for tools to stand on her own feet, stay hidden, and eventually expose Drell forever.
- **Stat & Willingness Profile:**
  - *High baseline:* `int`, `dis`, `subterfuge`, `scholarship`, `healing`. *Growth gaps:* `str`, `cha`, `trust` (starts at `15`).
  - *Enthusiastic:* `study`, `domestic`, `stealth`, `rest`. *Refuses early:* `risky` exposure in Sunspire/Crownlands and **all `intimate` actions**.
- **Custom Stats:**
  - **`guard` (*Emotional Guard*, `0–100`, starts `80`)** — measures protective walls built from surviving captivity. Drops gently through reliable promises, gentle `bonding`, respected refusals (`-2`!), and completed healing milestones; spikes back up if pushed carelessly. **QuickJS-enforced Hard Consent Lock:** `intimate`-tagged actions remain strictly unavailable until `guard <= 25 && trust >= 65`.
  - **`pursuit_heat` (*Drell's Pursuit*, `0–100`, starts `15`)** — rises slowly (`+1.5/week`) and faster if she takes loud public jobs (`performance`, high-profile market stalls). Lowered by `subterfuge` misdirection, Warden contacts, or destroying tracker leads. Crossing `75` triggers an early tracker ambush skill check; reaching `100` forces the climax immediately!
- **Pacing & Climax:** Multi-path **Freedom Climax** triggers between **Day 180 and Day 450** (player chooses between *Concord Warden Legal Indictment*, *Stealth Vault Heist & Ledger Leak*, *Direct Borderland Confrontation*, or *Quiet Witness Relocation*—resolved via multi-step interactive skill checks). Manual graduation unlocks **only after** her freedom arc resolves (unless a bad/escape ending triggers early).
- **Sample Unique Endings:** *Unbroken Dawn (Indictment + Healing)*, *Lanternford Archivist & Devoted Partner (True Love)*, *Blade Against the Chains (Confrontation)*, *New Name Beyond the Fog (Relocation)*, *Recaptured / Fled Alone (Bad Ending)*.

### 7.2 Starter Hired Specialists (Lead Assistants)
Available from Run 1 before any trainees have graduated into the Assistant pool:
1. **Bram Ironkettle** *(Dwarf, Retired Sapper & Smith)* — Wage: `25g/week` · Perks: `perk.martial_mentor`, `perk.forge_mastery` · Excels at `martial`, `crafting`, `str`, `vit`. Boisterous, fond of ginger stew, great early foil for Talia or Seren's self-defense training.
2. **Lyris Melvane** *(Elf, Former Festival Courtier)* — Wage: `30g/week` · Perks: `perk.stagecraft_coach`, `perk.noble_etiquette` · Excels at `etiquette`, `performance`, `commerce`, `cha`. Refined, kind-humored, helps Vess ace the Charter Board and teaches couriers diplomatic polish.
3. **Pip Mossback** *(Goblin/Human-raised Apothecary)* — Wage: `28g/week` · Perks: `perk.alchemical_license`, `perk.bedside_care` · Excels at `alchemy`, `healing`, `scholarship`, `int`. Fast-talking Glassfen veteran who lowers `exhaustion`/`health` recovery costs and unlocks alchemy jobs immediately.
