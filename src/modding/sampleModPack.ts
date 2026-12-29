import { packFilesToZip } from "./loader.js";

const encoder = new TextEncoder();
const enc = (s: string): Uint8Array => encoder.encode(s);

export const SAMPLE_RUNECRAFT_PACK_ID = "sample_runecraft";

/**
 * Generates an in-memory .simpack (ZIP) demonstrating a complete global content
 * expansion: a 14th Derived Skill (Runecraft), a Trainer Perk, an Activity,
 * and a gift Item. Used by tests and the Mod Manager's "Try Example Expansion" flow.
 */
export function createSampleRunecraftSimpack(): Uint8Array {
  const files = new Map<string, Uint8Array>([
    [
      "manifest.yaml",
      enc(`id: sample_runecraft
name: "Lanternford Runecraft Expansion"
version: "1.0.0"
apiVersion: "1"
author: "Hearth & Horizon Team"
description: "Adds the 14th derived skill (Runecraft), Runecraft Scribe perk, Runestone Engraving activity, and Etched Hearth Charm gift."
packType: global
license: "MIT"
dependencies:
  - id: core
    version: ">=1.0.0"
overrides: []
contentWarnings:
  - "slice-of-life"
contentRating: "sfw"
entryPoints:
  skills:
    - "definitions/skills.yaml"
  perks:
    - "definitions/perks.yaml"
  activities:
    - "definitions/activities.yaml"
  items:
    - "definitions/items.yaml"
`),
    ],
    [
      "definitions/skills.yaml",
      enc(`skills:
  - id: sample_runecraft.runecraft
    name: "Runecraft"
    description: "Inscribing stable amber mana glyphs onto hearth wards, armor, and travel charms."
    parentAttributes:
      primary: ["arc", "int"]
      secondary: ["dis"]
    capGroup: "library"
    defaultCap: 100
`),
    ],
    [
      "definitions/perks.yaml",
      enc(`perks:
  - id: perk.runecraft_scribe
    name: "Runecraft Scribe"
    branch: "arcana"
    costSp: 2
    requiresPerks: []
    description: "Raises Runecraft cap by +10 and improves magic-tagged practice by +8%."
    capBonuses:
      sample_runecraft.runecraft: 10
    tagGainMultipliers:
      magic: 1.08
`),
    ],
    [
      "definitions/activities.yaml",
      enc(`activities:
  - id: sample_runecraft.activity_rune_engraving
    name: "Runestone Engraving"
    category: "training"
    slotEligibility: ["day", "night"]
    allowWeekends: true
    hours: 4
    tags: ["magic", "craft", "study"]
    goldCost: 3
    goldReward: 0
    effects:
      attributes:
        arc: 1.8
        int: 1.4
      skills:
        sample_runecraft.runecraft: 3.2
        crafting: 1.4
      conditions:
        exhaustion: 7
        stress: 6
        mood: 1
    summary: "Etch steady protective hearth-sigils into slate charms and amber glass discs."
`),
    ],
    [
      "definitions/items.yaml",
      enc(`items:
  - id: sample_runecraft.item_hearth_charm
    name: "Etched Hearth Charm"
    category: "gift"
    priceGold: 24
    tags: ["magic", "comfort"]
    effects:
      conditions:
        stress: -12
        mood: 8
      relationships:
        trust: 3
      skills:
        sample_runecraft.runecraft: 1.5
    description: "A pocket amber slate glowing softly with a warm ward-glyph."
`),
    ],
  ]);

  return packFilesToZip(files);
}
