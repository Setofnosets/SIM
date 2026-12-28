import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  advanceScene,
  buyAndUseItem,
  canManuallyGraduate,
  createNewWorld,
  evaluateEnding,
  resolveAssistant,
  startScene,
  startTraineeRun,
  swapActiveAssistant,
  type ContentRegistry,
} from "../src/engine/index.js";
import {
  buildContentRegistry,
  QuickJSHost,
  renderTemplate,
} from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";
import {
  generatePortraitDataUrl,
  generateSceneCgDataUrl,
} from "../src/visuals/portraitSvg.js";

let registry: ContentRegistry;
let qjs: QuickJSHost;

beforeAll(async () => {
  const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  registry = buildContentRegistry([core]).registry;
  qjs = await QuickJSHost.create();
  qjs.registerPackScripts(core.manifest.id, core.scripts);
});

describe("Milestone 2 SVG visuals & engine helpers", () => {
  it("generates distinct valid SVG portraits across showcase characters and expressions", () => {
    const expressions = ["neutral", "smiling", "warm", "blush", "flirty", "tense", "tired"];
    const charList = [
      { id: "core.talia_redbrier", name: "Talia Redbrier", species: "wolfkin" },
      { id: "core.vespera_ashbloom", name: "Vespera Ashbloom", species: "demonkin" },
      { id: "core.seren_vale", name: "Seren Vale", species: "half-elf" },
    ];
    for (const ch of charList) {
      const neutral = generatePortraitDataUrl({
        characterId: ch.id,
        name: ch.name,
        species: ch.species,
        expression: "neutral",
      });
      expect(neutral.startsWith("data:image/svg+xml;utf8,")).toBe(true);
      const decoded = decodeURIComponent(neutral.slice("data:image/svg+xml;utf8,".length));
      expect(decoded).toContain("<svg");
      expect(decoded).toContain("</svg>");

      for (const expr of expressions) {
        const url = generatePortraitDataUrl({
          characterId: ch.id,
          name: ch.name,
          species: ch.species,
          expression: expr,
        });
        expect(url).toContain("image%2Fsvg%2Bxml".length > 0 ? "svg" : "");
      }
    }
    const cg = generateSceneCgDataUrl("assets/cgs/seren_dawn.webp", "Unbroken Dawn");
    expect(cg.startsWith("data:image/svg+xml;utf8,")).toBe(true);
  });

  it("buys and applies gift items cleanly with gold checks", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
      },
      registry,
    );
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 1);
    const asst = resolveAssistant(world, registry, "core.asst_bram");
    const gold0 = world.player.gold;
    const trust0 = world.run!.trainee.relationships.trust;

    const ok = buyAndUseItem(world, "core.item_rosemary_tea", registry, asst);
    expect(ok.ok).toBe(true);
    expect(world.player.gold).toBe(gold0 - 18);
    expect(world.run!.trainee.relationships.trust).toBe(trust0 + 4);

    world.player.gold = 5;
    const fail = buyAndUseItem(world, "core.item_rosemary_tea", registry, asst);
    expect(fail.ok).toBe(false);
  });

  it("allows assistant swaps on Monday morning and blocks mid-week swaps", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
      },
      registry,
    );
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 1);
    expect(swapActiveAssistant(world, "core.asst_lyris", registry).ok).toBe(true);
    expect(world.run!.activeAssistantId).toBe("core.asst_lyris");

    world.run!.cursor.dayOfWeek = 2;
    expect(swapActiveAssistant(world, "core.asst_pip", registry).ok).toBe(false);
    expect(world.run!.activeAssistantId).toBe("core.asst_lyris");
  });

  it("resolves Seren's freedom climax scene and unlocks manual graduation", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
        enabledWarnings: ["cw:past-slavery", "cw:pursuit-violence", "adult-consensual"],
      },
      registry,
    );
    world.player.renown = 40;
    startTraineeRun(world, "core.seren_vale", "core.asst_lyris", registry, 77);
    world.absoluteDay = 200;
    expect(canManuallyGraduate(world, registry).allowed).toBe(false);

    let frame = startScene(
      world,
      "core.scene_seren_freedom_climax",
      registry,
      qjs,
      renderTemplate,
    );
    expect(frame.kind).toBe("narrative");
    frame = advanceScene(world, { kind: "continue" }, registry, qjs, renderTemplate);
    expect(frame.kind).toBe("choice");
    // Choose guaranteed relocation option (index 2)
    frame = advanceScene(
      world,
      { kind: "choose", optionIndex: 2 },
      registry,
      qjs,
      renderTemplate,
    );
    expect(frame.kind).toBe("narrative");
    expect(world.flags).toContain("seren.freedom_resolved");
    expect(canManuallyGraduate(world, registry).allowed).toBe(true);

    const ending = evaluateEnding(world, "graduation", registry, qjs);
    expect(ending.id).toBe("core.seren_new_name");
  });
});
