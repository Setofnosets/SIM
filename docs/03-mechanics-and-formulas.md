# Mechanics & Formulas — Engineering Reference

> **Document Status:** Step 1 Specification (canonical simulation math).
> **Cross-References:** Design intent in [`01-game-design-document.md`](01-game-design-document.md) · World & cast in [`02-world-bible.md`](02-world-bible.md) · Mod schemas in [`04-modding-and-pack-spec.md`](04-modding-and-pack-spec.md) · Engine architecture in [`05-technical-architecture.md`](05-technical-architecture.md).

All numbers in this document represent the **default core tuning constants** stored in `core/tuning.yaml`. Global content packs may extend or rebalance tuning constants transparently.

---

## 1. Canonical Stat Definitions

Every actor (**Trainee**, **Assistant**, and **Player**) shares the same **7 Base Attributes** and **13 Derived Skills**. Trainees additionally track **4 Condition Meters**, **3 Relationship Axes** (relative to the Player), and unlimited **Custom Character Stats**.

### 1.1 Base Attributes (`0` to Dynamic Cap; soft max `150` default)
| ID | Name | Role & Core Interactions |
| :--- | :--- | :--- |
| `str` | **Strength** | Raw power, lifting, heavy gear, physical jobs, melee impact. |
| `agi` | **Agility** | Reflexes, balance, footwork, stealth, courier speed, grace. |
| `vit` | **Vitality** | Endurance, immunity, physical recovery, Mana Burn buffer, stamina. |
| `int` | **Intellect** | Reasoning, memory, study speed, ledger accuracy, alchemy theory. |
| `arc` | **Arcana** | Mana Vessel capacity, ambient ley sensitivity, spell stability. |
| `cha` | **Charm** | Presence, warmth, persuasion, stage appeal, romantic magnetism. |
| `dis` | **Discipline** | Self-control, consistency, Willingness stabilizer, stress resistance, chores. |

### 1.2 Derived Skills (`0` to Dynamic Cap; soft max `150` default)
Parent attributes accelerate skill gain (see Section 2.2) and contribute to composite skill checks.

| ID | Name | Parent Attributes (`primary` / `secondary`) | Key Activities & Endings |
| :--- | :--- | :--- | :--- |
| `martial` | **Martial** | `str` / `agi` | Yard sparring, guard duty, arena trials, Warrior/Captain endings. |
| `spellcraft` | **Spellcraft** | `arc` / `int` | Ley-channeling, wards, mage audits, Mage/Arcanist endings. |
| `alchemy` | **Alchemy** | `int` / `arc` | Potions, reagents, apothecary jobs, Alchemist endings. |
| `crafting` | **Crafting** | `str`, `vit` / `int` | Forge/leatherwork, woodcraft, commissions, Master Artisan endings. |
| `survival` | **Survival** | `vit` / `agi` | Courier trails, foraging, expeditions, Pathfinder/Wanderer endings. |
| `subterfuge` | **Subterfuge** | `agi` / `int` | Disguises, lockcraft, covering tracks, tracker evasion, Shadow endings. |
| `scholarship` | **Scholarship** | `int` / `dis` | Library reading, history, law, Charter briefs, Archivist/Scholar endings. |
| `etiquette` | **Etiquette** | `cha` / `dis` | Tea hosting, noble salons, diplomacy, Court/Ambassador endings. |
| `performance` | **Performance** | `cha` / `agi` | Lute, singing, dancing, tavern stages, Entertainer/Virtuoso endings. |
| `commerce` | **Commerce** | `int` / `cha` | Bookkeeping, Bridge Market stalls, bargaining, Merchant endings. |
| `domestic` | **Domestic** | `dis` / `vit` | Hearth cooking, pantry care, hospitality, Steward/Homemaker endings. |
| `healing` | **Healing** | `int`, `arc` / `vit` | Poultices, triage, bedside care, herbalism, Healer/Apothecary endings. |
| `intimacy` | **Intimacy** | `cha` / `vit` | Attunement, affection expression, sensual comfort, Romance endings. |

> **Global Mod Extensions:** Global content packs may declare extra Derived Skills (with `id`, `name`, `parentAttributes`, `capGroup`) and extra Activities/Endings referencing them. Core math formulas iterate over registered skills generically.

### 1.3 Condition Meters (`0–100`)
| ID | Name | Start Default | Optimal Band | Warning Band | Critical / Crisis Band |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `health` | **Health** | `100` | `70–100` | `26–49` (`-10%` physical gains) | `<= 25` pause warning; `<= 10` Medical Emergency event |
| `exhaustion` | **Exhaustion** | `10` | `0–39` | `60–79` (`-10%` all gains); `80–94` (`-30%` gains, warning pause) | `>= 95` Forced **Collapse** (forced 2-day clinic rest + bill) |
| `stress` | **Stress** | `10` | `0–39` | `60–79` (`-10%` focus & `-1` Mood/day); `80–94` (`-25%` gains, Willingness `-15`, warning pause) | `>= 95` for 2+ days → **Burnout Crisis** event (recovery choice or Failure ending) |
| `mood` | **Mood** | `65` | `70–100` (`+10%` gains, `+10` Willingness) | `25–39` (`-15%` gains, `-10` Willingness) | `<= 15` Low Spirits event (`-25%` gains, refuses `intimate` & `risky`) |

### 1.4 Relationship Axes (`0–100`, Trainee ↔ Player)
| ID | Name | Role & Meaning | Typical Gate Bands |
| :--- | :--- | :--- | :--- |
| `trust` | **Trust** | Psychological safety, reliability, kept promises, respected refusals. | `25` casual confidences · `45` personal backstory · `60` baseline `intimate` eligibility (overridable per character) · `75` deep vulnerabilities & poly discussions. |
| `affection` | **Affection** | Warmth, fondness, admiration, romantic attachment. | `30` friend banter · `55` warm romance scenes · `75` Love/Partner endings. |
| `desire` | **Desire** | Physical/sensual attraction and chemistry. | `30` flirting/tension · `50` suggestive/sensual invitations · `70` passionate intimate milestones. *(Never bypasses `trust` or consent locks.)* |

### 1.5 Player Meta-Stats
| ID | Range / Default | Purpose |
| :--- | :--- | :--- |
| `renown` | `0–999` (Origin: `10–15`) | Gates higher-tier trainees (`0` Talia, `15` Vess, `30` Seren), Guild Commissions, and diplomatic options. |
| `gold` | `>= 0` (Origin: `140–240g`) | Sanctuary upgrades, supplies/gifts, Assistant wages, clinic/event expenses. |
| `skill_points` | `>= 0` (Start: `0`, or `+1` via quirk) | Spent on permanent Trainer Perks after graduations (or milestone quests). |
| `mentorship` | `0–100` (Start: `10`) | Grows as the Player coaches trainees (`+0.15/h` Direct Coaching); slightly boosts all trainees' coaching multiplier and unlockable Mentor Perks. |

---

## 2. Dynamic Stat Caps & Growth Equations

### 2.1 Dynamic Effective Cap
Trainees never hit a flat invisible wall across every mentor build; raising caps comes from potential, mentoring skill, Assistant expertise, and Sanctuary facilities.

```text
effectiveCap(actor, statId) = min(
    tuning.hardMaxCap,                            // default 200 (global mods may raise)
    character.baseCap[statId]                     // default 100 (e.g. 90-130 per affinity)
      + trainerCapBonus(player, statId)           // +5 per relevant Trainer Perk tier + floor(player[statId] * 0.15)
      + assistantCapBonus(assistant, statId)      // +5 per matching Assistant Perk + floor(assistant[statId] * 0.10)
      + sanctuaryCapBonus(sanctuary, statId)      // +10 / +20 / +30 from Room Upgrade tier 1 / 2 / 3
      + character.bonusCap[statId]                // unlocked via story milestones or items
)
```

*(Base soft max during an unupgraded Run 1 is typically `100–125`; maxed late-game builds reach `150–180`.)*

### 2.2 Activity Stat Gain Formula (Per Scheduled Block)
For each stat or skill delta `baseDelta > 0` defined on an Activity (scaled linearly if an activity's duration varies):

```text
finalGain = baseDelta
            * supervisionMult
            * willingnessMult
            * moodMult
            * conditionMult
            * parentSynergyMult     // 1.0 for Base Attributes; computed below for Derived Skills
            * traitAndPerkMult      // product of matching racial/origin/perk bonuses (default 1.0)
            * capDiminishingMult
```

**Factor Tables:**
- **`supervisionMult`**:
  - `Direct Coaching` (Player matches activity tag or perk): `1.15 + (player.mentorship / 500)` *(1.17–1.35×)*
  - `Assistant-Delegated`: `1.05 + (assistantAffinityBonus)` *(typically 1.05–1.30× based on Assistant's matching skill)*
  - `Unsupervised / Solo`: `1.0` for `rest`/`domestic`/`work` tagged actions; `0.75` for complex `physical`/`magic`/`study`/`alchemy` training
- **`willingnessMult`** *(see Section 3)*:
  - `Enthusiastic`: `1.15`
  - `Willing`: `1.00`
  - `Reluctant`: `0.75` *(never applies to `intimate`)*
  - `Refused`: `0.00` *(activity does not run; pauses for player decision)*
- **`moodMult`**:
  - `mood >= 70`: `1.10`
  - `40 <= mood < 70`: `1.00`
  - `25 <= mood < 40`: `0.85`
  - `mood < 25`: `0.75`
- **`conditionMult`**:
  - `exhaustion`: `< 60 -> 1.00`, `60–79 -> 0.90`, `80–94 -> 0.70`
  - `stress`: `< 60 -> 1.00`, `60–79 -> 0.90`, `80–94 -> 0.75`
  - `health`: *(physical/martial/survival only)* `>= 50 -> 1.00`, `26–49 -> 0.90`, `<= 25 -> 0.65`
  - Combined as `exhaustionFactor * stressFactor * healthFactor`.
- **`parentSynergyMult`** *(Derived Skills only)*:
  - Let `avgParent = mean(actor.attributes[p] for p in skill.parentAttributes)`.
  - `parentSynergyMult = clamp(0.80, 1.45, 0.80 + (avgParent / 180))`
- **`capDiminishingMult`**:
  - Let `ratio = currentValue / effectiveCap`.
  - `ratio < 0.80 -> 1.00`
  - `0.80 <= ratio < 0.95 -> 0.65`
  - `0.95 <= ratio < 1.00 -> 0.35`
  - `ratio >= 1.00 -> 0.00` *(hard clamped at `effectiveCap`)*

Negative deltas (e.g., resting reducing `exhaustion`) do **not** use `capDiminishingMult` or `parentSynergyMult`; they scale only by Sanctuary upgrade bonuses (e.g., Guest Quarters / Bathhouse) and active traits.

### 2.3 Player Self-Training & Mentorship Growth
- During **Direct Coaching**, the Player gains **`+0.15 × hours` `mentorship`** and **`+25%`** of the trainee's raw attribute/skill gain on any stat where the Player is not already capped above the trainee by `30+` points.
- During a **Player Self-Action** (while Assistant-Delegated or Unsupervised), the Player gains `100%` of the self-activity's deltas, `100%` of Guild Commission gold, or partner visit relationship progress.

---

## 3. Tag-Based Derived Willingness & Strict Consent Rule

### 3.1 Canonical Activity Tag Taxonomy
Activities carry 1–4 tags from this core list (global mods may register new tags; characters default unmentioned tags to affinity `0`):

`physical`, `outdoors`, `study`, `magic`, `alchemy`, `craft`, `social`, `etiquette`, `performance`, `work`, `domestic`, `stealth`, `risky`, `rest`, `bonding`, `intimate`

### 3.2 Effective Willingness Equation (`0–100`)
For any trainee `T` and activity `A` with tag set `A.tags`:

```text
tagAffinity = mean(T.tagAffinities[tag] ?? 0 for tag in A.tags)
              // typical range: -35 (hates) to +35 (loves)

rawWillingness = 50
                 + tagAffinity
                 + (T.trust - 50) * 0.35
                 + (T.discipline - 50) * 0.25      // T.attributes.dis
                 + (T.mood - 50) * 0.20
                 + (T.affection - 50) * 0.15
                 + (hasTag(A, "intimate") ? (T.desire - 40) * 0.30 : 0)
                 + conditionPenalty(T, A)          // e.g. -15 if stress >= 80, -20 if exhaustion >= 80 (except "rest")
                 + customHookOffset(T, A)          // returned by QuickJS onActivityWillingness hook

effectiveWillingness = clamp(0, 100, rawWillingness)
```

*(Note: `rest` and `bonding` activities ignore fatigue penalties so tired characters remain happy to rest or drink tea.)*

### 3.3 Willingness Bands (Non-Intimate Activities)
| Score | Band | Effect |
| :--- | :--- | :--- |
| `>= 70` | **Enthusiastic** | Executes happily; `1.15×` stat gain; small extra `+1 Mood` bonus. |
| `45–69` | **Willing** | Executes normally; `1.00×` stat gain. |
| `25–44` | **Reluctant** | Executes with grumbling flavor line, `0.75×` stat gain, `+30%` stress cost, `-1 Trust` if pushed twice in one week. |
| `< 25` | **Refused** | **Blocked.** Simulation pauses with an in-character explanation and structured reason; player selects an alternative (or talks it out). |

### 3.4 Strict Intimacy Consent Rule (Hard Engine Invariant)
For **every** activity containing the `intimate` tag, the engine **enforces a binary pass/refuse check—there is never a "Reluctant / Push" band**:

1. **Pre-Check Crisis Block:** Immediately refuses if `health <= 25`, `exhaustion >= 85`, `stress >= 85`, or `mood <= 20`.
2. **Minimum Trust Gate:** Requires `T.trust >= (A.minTrust ?? T.consentProfile.minIntimateTrust ?? 60)`.
3. **Minimum Desire Gate:** Requires `T.desire >= (A.minDesire ?? T.consentProfile.minIntimateDesire ?? 35)` (note: gentle sensual cuddling can set `minDesire: 20`; explicit scenes default to `45–55`).
4. **Custom Character Hook Gate:** Executes `onActivityWillingness(ctx)` in QuickJS if defined. If it returns `{ allow: false, reasonCode, line }`, the action is **unconditionally refused**. (Example: `core.seren_vale` hard-locks `intimate` until `guard <= 25 && trust >= 65`.)
5. **Willingness Floor:** Remaining `effectiveWillingness` must be `>= 50` (there is no `25–49` reluctant zone).
   - `>= 70`: **Enthusiastic** (`1.15×` relationship/intimacy gain, warm proactive dialogue).
   - `50–69`: **Willing** (`1.00×` gain, gentle reciprocal dialogue).
   - `< 50` (or any gate above failed): **Refused Respectfully** — zero relationship penalty for asking politely (in fact, respecting a refusal gives `+1 Trust` once per day, and `+2` for trauma-healing characters like Seren).

---

## 4. Condition, Rest, Burnout & Crisis Rules

### 4.1 Hourly Accumulation & Overnight Sleep
- **Activities:** Define explicit `exhaustionDelta`, `stressDelta`, `healthDelta`, `moodDelta` scaled by supervision and traits.
  - Heavy `physical`/`martial` drill (`4h`): `+14 exhaustion`, `+4 stress`.
  - Intense `study`/`spellcraft` (`4h`): `+7 exhaustion`, `+9 stress`.
  - Simple Guild Job (`4h`): `+10 exhaustion`, `+6 stress`, `+gold`.
  - Rest / Bath (`2h`): `-16 exhaustion`, `-12 stress`, `+5 mood`.
- **Unfilled Hours:** Any empty hours left inside the `12h` Day or `4h` Night block resolve as **Free Light Rest**: `-2 exhaustion/h`, `-1 stress/h`, `+0.5 mood/h`.
- **Overnight Sleep (`8h` | `00:00–08:00`):**
  ```text
  sleepExhaustionRecovery = round(34 * (1 + 0.20 * guestQuartersTier))  // 34 / 41 / 48 / 54
  sleepStressRecovery     = round(10 * (1 + 0.10 * guestQuartersTier))  // 10 / 11 / 12 / 13
  sleepHealthRecovery     = round(6  * (1 + 0.25 * guestQuartersTier))  //  6 /  8 /  9 / 11
  ```
- **Late-Night Push Penalty:** Choosing a story option that skips Sleep adds `+20 exhaustion`, `+10 stress`, and `-6 mood` the next morning (halved by the *Night Owl* player trait).
- **Mood Equilibrium Drift:** At midnight, `mood` drifts `2` points toward `55 + (5 * pantryTier)` (or `40` if in **Tight Purse** mode), gently keeping cozy days cheerful without ignoring real neglect.

### 4.2 Threshold Events & Crisis Handling
| Trigger | Severity | Immediate Outcome |
| :--- | :--- | :--- |
| `exhaustion >= 80` (first crossing this week) | Warning Pause | Logs tired cue; gives option to swap remaining day into Rest or push through carefully. |
| `exhaustion >= 95` | **Forced Collapse** | Cancels remaining week block; trainee rests 2 full days at Lanternford Apothecary (`-25g` clinic fee if affordable), resets `exhaustion -> 35`, `health -= 10`, `mood -= 15`, `trust -= 4`. |
| `stress >= 80` (first crossing this week) | Warning Pause | Suggests Bathhouse/Day Off/Evening Talk; Willingness drops `-15`. |
| `stress >= 95` for **2 consecutive days** | **Burnout Crisis** | Opens interactive Crisis Scene: apologize & commit a full Rest Week (`stress -> 40`, `-10 trust`, recovery arc) OR refuse to ease up → **Burnout / Departure Bad Ending**. |
| `health <= 10` | **Medical Emergency** | Immediate clinic intervention (3-day recovery, `-40g` fee or debt marker), resets `health -> 55`. |

---

## 5. Interactive Narrative Skill-Check Math

When a scene node invokes `skill_check`, the engine computes a **transparent composite score** and resolves against a deterministic seeded PRNG (`Mulberry32` stored in `RunState.rngState`).

### 5.1 Composite Score & Success Odds
```text
actorScore = sum(actor.attributes[a] * weightA for (a, weightA) in check.attributes)
           + sum(actor.skills[s] * weightS for (s, weightS) in check.skills)
           + itemBonus                     // flat bonus from equipped/held item or consumed reagent
           + assistantBonus                // 0.25 * assistant's matching stat/skill if present & helping
           + conditionModifier             // +5 if mood>=75; -10 if exhaustion>=75; -10 if stress>=75

// Logistic curve centered at check.difficulty (default steepness k = 0.085)
rawProb = 1 / (1 + exp(-0.085 * (actorScore - check.difficulty)))
successProb = clamp(0.05, 0.95, rawProb)

// Critical window: top 18% of successful probability mass (min 5% when successProb >= 0.40)
critProb = clamp(0.0, 0.35, successProb * 0.22)
// Partial/Costly window: 40% of remaining failure mass when check.allowPartial is true
partialProb = check.allowPartial ? (1 - successProb) * 0.40 : 0.0
```

**Deterministic Roll (`u = nextRng() in [0, 1)`):**
- `u < critProb` → **`critical_success`**
- `u < successProb` → **`success`**
- `u < successProb + partialProb` → **`partial`** *(goal achieved with a twist: extra `stress`/`exhaustion`, minor `gold` loss, or `+pursuit_heat`)*
- else → **`failure`** *(setback branch; never soft-locks the narrative)*

### 5.2 Visible Odds Labels (UI)
| `successProb` | Label | Badge Tone |
| :--- | :--- | :--- |
| `>= 85%` | **Near Certain** | Emerald |
| `68–84%` | **Favored** | Teal / Green |
| `48–67%` | **Even Odds** | Amber |
| `28–47%` | **Risky** | Orange |
| `< 28%` | **Long Shot** | Rose |

*(Players may toggle exact percentages on/off in Settings.)*

---

## 6. Economy, Wages, Sanctuary Upgrades & Post-Run Rewards

### 6.1 Job & Commission Income Formula
```text
jobPayout = round(
    activity.baseGold
    * (1 + (primarySkill / 120) + (primaryAttribute / 240))
    * (1 + min(0.50, player.renown * 0.004))
    * (hasUpgrade("workshop") && hasTag(activity, "craft") ? 1 + 0.08 * workshopTier : 1.0)
    * (willingnessBand === "Enthusiastic" ? 1.08 : 1.0)
)
```

*(Example: Early `20g` courier shift at `survival=25, agi=30, renown=10` pays `~28g`; late-game Guild contract `60g` at `martial=90, vit=80, renown=60` pays `~155g`.)*

### 6.2 Weekly Upkeep & Assistant Wages
- **Base Pantry & Lamp Upkeep:** `18g/week` (reduced by Kitchen upgrade: `18 / 14 / 11 / 8g`).
- **Lead Assistant Wages:**
  - Hired Specialists: `25–30g/week` (see [`02-world-bible.md`](02-world-bible.md#72-starter-hired-specialists-lead-assistants)).
  - Past Trainee Assistants: `15g/week` standard; `8g/week` loyal friend ending; `0g/week` (shared hearth) active romantic partner or *Loyal Sanctuary Assistant* ending.
- **Tight Purse Mode (`gold == 0` at Sunday Wrap-Up):** Never ends the run. Paid Assistant contracts pause until re-funded; luxury activities lock; simple hearth stew applies `-2 mood/day` until positive `gold` returns.

### 6.3 Sanctuary Upgrade Cost Curve
| Tier | Cost per Facility | Approximate Timing |
| :--- | :--- | :--- |
| **Tier 1** | `150g` | Run 1 mid-to-late |
| **Tier 2** | `380g` | Run 2 |
| **Tier 3** | `800g` | Run 3+ / Long campaign |

### 6.4 Post-Run Graduation Payouts
```text
tierMult = {
    unique_best:   1.50,
    unique_good:   1.25,
    specialized:   1.15,
    generic_good:  1.00,
    neutral:       0.75,
    bad_ending:    0.35
}[ending.tier]

totalGrowthScore = sum(max(0, final[s] - start[s]) for s in allAttributesAndSkills)
milestoneBonus   = count(completedMilestones) * 1.0

rewardGold       = round((120 + totalGrowthScore * 1.4 + milestoneBonus * 80) * tierMult)
rewardSkillPts   = max(1, round((2 + totalGrowthScore / 140 + milestoneBonus * 0.75) * tierMult))
rewardRenown     = max(2, round((8 + milestoneBonus * 4 + (ending.tier === "bad_ending" ? -4 : 0)) * tierMult))
```

*(Typical first successful Talia run: `~650–900g`, `5–7 SP`, `+15–22 Renown` — immediately unlocking Vess & Seren prerequisites, upgrades, and Trainer Perks!)*

---

## 7. Ending Priority Evaluation Algorithm

When a run ends (manual graduation, story climax, hard deadline, or crisis bad ending):

1. **Gather Candidate Endings:** Combine `activeCharacter.endings` + `global.endings` (excluding endings whose `endingGroup` mismatches the trigger, e.g., `crisis_only` endings are only checked on crisis triggers).
2. **Allow Script Injection:** Run optional QuickJS hook `onEndingEvaluate(ctx)` on the character pack; it may return extra score flags or veto/unlock specific ending IDs cleanly.
3. **Sort Deterministically:**
   - Primary key: `priority` **descending**:
     - `>= 100`: Unique Character Endings
     - `50–99`: Specialized Career / Hybrid Endings (e.g., Perk-unlocked endings)
     - `1–49`: Generic Fallback Endings (*Warrior, Mage, Artisan, Entertainer, Merchant, Steward, Healer, Love/Partner, Assistant, Wanderer, Failure*)
     - `0`: Guaranteed Safe Fallback (*A Quiet Fresh Start*)
   - Secondary key: `specificTieBreakWeight` descending, then lexicographical `id` ascending.
4. **Select First Match:** Evaluate each ending's declarative `conditions` (stat thresholds, total stats, relationship axes, custom stats, quest/story flags, `anyOf` Trainer/Assistant perks). The **first** passing ending is chosen.
5. **Commit Persistent World Update:**
   - Play the ending's scene graph (with portrait/CG cues and variable substitution).
   - Calculate & award `rewardGold`, `rewardSkillPts`, `rewardRenown`.
   - Record ending ID + unlock timestamp + flags in the **account-wide Chronicle**.
   - Upsert `world.npcs[character.id]` with final stats, `endingId`, `postRunStatus` (`assistant_available`, `visiting`, `relocated`, `departed`), and `romanceActive` flag (respecting `romancePreference`).
   - Return cleanly to the **Sanctuary Hub** to invest `SP`/`Gold` and welcome the next trainee.
