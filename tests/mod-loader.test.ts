import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildContentRegistry,
  loadPackFromFileMap,
  loadPackFromZip,
  packFilesToZip,
} from "../src/modding/index.js";
import {
  loadPackFromDirectory,
  readDirectoryToFileMap,
} from "../src/modding/nodeLoader.js";

const enc = (s: string) => new TextEncoder().encode(s);

describe("Mod Loader, ZIP/.simpack & Registry Validation", () => {
  it("loads packs/core from directory and round-trips identically through .simpack ZIP", async () => {
    const fileMap = await readDirectoryToFileMap(path.resolve("packs/core"));
    const fromDir = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
    const zipBytes = packFilesToZip(fileMap);
    const fromZip = await loadPackFromZip(zipBytes, "imported");

    expect(fromZip.manifest.id).toBe(fromDir.manifest.id);
    expect(fromZip.characters.length).toBe(3);
    expect(fromZip.skills.length).toBe(13);
    expect(fromZip.diagnostics).toEqual([]);

    const { registry, diagnostics } = buildContentRegistry([fromZip]);
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(Object.keys(registry.characters)).toEqual(
      expect.arrayContaining([
        "core.talia_redbrier",
        "core.vespera_ashbloom",
        "core.seren_vale",
      ]),
    );
  });

  it("supports global content pack adding a 14th Derived Skill (my_mod.runecraft)", async () => {
    const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
    const extFiles = new Map<string, Uint8Array>([
      [
        "wrapper/manifest.yaml",
        enc(`
id: my_mod
name: "Runecraft Expansion"
version: "1.0.0"
apiVersion: "1"
author: "Community"
packType: global
dependencies:
  - id: core
    version: ">=1.0.0"
overrides: []
contentWarnings: []
contentRating: "sfw"
entryPoints:
  skills: ["definitions/skills.yaml"]
`),
      ],
      [
        "wrapper/definitions/skills.yaml",
        enc(`
skills:
  - id: my_mod.runecraft
    name: "Runecraft"
    parentAttributes:
      primary: ["arc", "int"]
      secondary: ["dis"]
    defaultCap: 100
`),
      ],
    ]);
    const ext = await loadPackFromFileMap(extFiles, "imported");
    const { registry, diagnostics } = buildContentRegistry([ext, core]); // reversed order tests topological sort
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(registry.skills["my_mod.runecraft"]?.name).toBe("Runecraft");
    expect(Object.keys(registry.skills).length).toBe(14);
  });

  it("rejects undeclared overrides and broken scene links", async () => {
    const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
    const badFiles = new Map<string, Uint8Array>([
      [
        "manifest.yaml",
        enc(`
id: bad_mod
name: "Bad Mod"
version: "1.0.0"
author: "Test"
packType: global
dependencies: [{ id: core, version: ">=1.0.0" }]
overrides: []
contentWarnings: []
contentRating: "sfw"
entryPoints:
  skills: ["skills.yaml"]
  scenes: ["scene.yaml"]
`),
      ],
      [
        "skills.yaml",
        enc(`
skills:
  - id: martial
    name: "Shadow Martial"
    parentAttributes: { primary: ["str"] }
    defaultCap: 100
`),
      ],
      [
        "scene.yaml",
        enc(`
scenes:
  - id: bad_mod.broken_scene
    title: "Broken"
    start: "intro"
    nodes:
      intro:
        type: "narrative"
        text: "Oops"
        next: "nonexistent_node"
`),
      ],
    ]);
    const badPack = await loadPackFromFileMap(badFiles, "imported");
    const { diagnostics } = buildContentRegistry([core, badPack]);
    const errors = diagnostics.filter((d) => d.severity === "error");
    expect(errors.some((e) => e.message.includes("not declared in manifest.overrides"))).toBe(true);
    expect(errors.some((e) => e.message.includes("Broken node link"))).toBe(true);
  });

  it("detects circular dependencies", async () => {
    const packA = await loadPackFromFileMap(
      new Map([
        [
          "manifest.yaml",
          enc(`id: pack_a\nname: A\nversion: "1.0.0"\nauthor: T\npackType: global\ndependencies: [{ id: pack_b, version: ">=1.0.0" }]`),
        ],
      ]),
    );
    const packB = await loadPackFromFileMap(
      new Map([
        [
          "manifest.yaml",
          enc(`id: pack_b\nname: B\nversion: "1.0.0"\nauthor: T\npackType: global\ndependencies: [{ id: pack_a, version: ">=1.0.0" }]`),
        ],
      ]),
    );
    const { diagnostics } = buildContentRegistry([packA, packB]);
    expect(diagnostics.some((d) => d.message.includes("Circular pack dependency"))).toBe(true);
  });
});
