import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  advanceScene,
  createNewWorld,
  startScene,
  startTraineeRun,
  type ContentRegistry,
} from "../src/engine/index.js";
import {
  buildContentRegistry,
  QuickJSHost,
  renderTemplate,
} from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";

let registry: ContentRegistry;
let qjs: QuickJSHost;

beforeAll(async () => {
  const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  registry = buildContentRegistry([core]).registry;
  qjs = await QuickJSHost.create();
  qjs.registerPackScripts(core.manifest.id, core.scripts);
});

describe("Safe Template Engine", () => {
  it("renders variables, pronoun helpers, verb agreement, and nested #if tags safely", () => {
    const ctx = {
      player: {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        anatomy: ["tall", "horns"],
      },
      trainee: {
        name: "Seren Vale",
        relationships: { trust: 72 },
      },
      flags: ["seren.warden_ally"],
    };

    const out = renderTemplate(
      '{{Pronoun player "they"}} {{verb player "walks" "walk"}} beside {{trainee.name}} with {{possessive player}} coat. {{#if (hasTag player.anatomy "tall")}}Tall!{{else}}Short!{{/if}} {{#if (gte trainee.relationships.trust 65)}}{{#if (hasFlag "seren.warden_ally")}}Allied!{{/if}}{{/if}}',
      ctx,
    );
    expect(out).toBe("They walk beside Seren Vale with their coat. Tall! Allied!");
  });

  it("blocks prototype traversal keys in variable lookup", () => {
    expect(renderTemplate("{{player.__proto__}}", { player: {} })).toBe("");
    expect(renderTemplate("{{constructor}}", {})).toBe("");
  });
});

describe("YAML Scene Graph Runner", () => {
  it("walks core.scene_seren_tracker_evening through locked/unlocked choice and skill check", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "she", object: "her", possessive: "her", reflexive: "herself", pluralVerb: false },
        anatomyTags: ["tall"],
        raceId: "core.human",
        originId: "core.origin_retired_silver",
        enabledWarnings: ["cw:past-slavery", "cw:pursuit-violence"],
      },
      registry,
    );
    world.player.renown = 40;
    startTraineeRun(world, "core.seren_vale", null, registry, 321);
    world.run!.trainee.customStats.pursuit_heat = 80;

    let frame = startScene(
      world,
      "core.scene_seren_tracker_evening",
      registry,
      qjs,
      renderTemplate,
    );
    expect(frame.kind).toBe("narrative");
    expect(frame.renderedText).toContain("Seren Vale");
    expect(frame.sfxCues).toContain("door_knock_soft");

    frame = advanceScene(world, { kind: "continue" }, registry, qjs, renderTemplate);
    expect(frame.kind).toBe("choice");
    // Warden sweep option requires flag seren.warden_ally
    expect(frame.choices?.[1]?.available).toBe(false);
    // Option 0 shows skill-check odds preview
    expect(frame.choices?.[0]?.skillCheckPreview?.successProb).toBeGreaterThan(0);

    // Choose option 2 (tea & comfort, checks anatomy tag "tall")
    frame = advanceScene(
      world,
      { kind: "choose", optionIndex: 2 },
      registry,
      qjs,
      renderTemplate,
    );
    expect(frame.kind).toBe("narrative");
    expect(frame.renderedText).toContain("taller shoulder");
    expect(world.flags).toContain("seren.tracker_warning_seen");
    expect(world.run!.trainee.customStats.guard).toBe(75);

    frame = advanceScene(world, { kind: "continue" }, registry, qjs, renderTemplate);
    expect(frame.kind).toBe("ended");
  });
});
