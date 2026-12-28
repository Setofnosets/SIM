import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { QuickJSHost } from "../src/modding/quickjsHost.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";

let qjs: QuickJSHost;

beforeAll(async () => {
  const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  qjs = await QuickJSHost.create({ timeoutMs: 50, memoryLimitBytes: 16 * 1024 * 1024 });
  qjs.registerPackScripts(core.manifest.id, core.scripts);
});

describe("QuickJS WASM Sandbox", () => {
  it("executes all 3 showcase character hook scripts cleanly", () => {
    const serenRes = qjs.runHook<{ allow: boolean; reasonCode: string }>(
      "core",
      "scripts/seren_hooks.js#onActivityWillingness",
      {
        activity: { tags: ["intimate"] },
        trainee: { customStats: { guard: 80 }, relationships: { trust: 20 } },
      },
    );
    expect(serenRes.ok).toBe(true);
    expect(serenRes.value?.allow).toBe(false);
    expect(serenRes.value?.reasonCode).toBe("seren_guard_locked");

    const taliaRes = qjs.runHook<{ customStatDeltas: { wanderlust: number } }>(
      "core",
      "scripts/talia_hooks.js#onCustomStatTick",
      {
        dayBlocksExecuted: ["core.activity_library_study"],
        trainee: { customStats: { wanderlust: 73 } },
      },
    );
    expect(taliaRes.ok).toBe(true);
    expect(taliaRes.value?.customStatDeltas?.wanderlust).toBe(3);

    const vessRes = qjs.runHook<{ queueSceneIds: string[] }>(
      "core",
      "scripts/vespera_hooks.js#onCustomStatTick",
      {
        flags: [],
        trainee: { customStats: { mana_hunger: 79 } },
      },
    );
    expect(vessRes.ok).toBe(true);
    expect(vessRes.value?.queueSceneIds).toContain("core.scene_vespera_mana_craving");
  });

  it("terminates infinite loops via 50ms interrupt deadline", () => {
    const scripts = new Map<string, string>([
      ["loop.js", "export function run() { while (true) {} }"],
    ]);
    qjs.registerPackScripts("evil_loop", scripts);
    const t0 = Date.now();
    const res = qjs.runHook("evil_loop", "loop.js#run", {});
    const elapsed = Date.now() - t0;
    expect(res.ok).toBe(false);
    expect(res.timedOut).toBe(true);
    expect(elapsed).toBeLessThan(1000);
  });

  it("rejects memory bombs within 16MB cap", async () => {
    const tightHost = await QuickJSHost.create({
      timeoutMs: 2000,
      memoryLimitBytes: 16 * 1024 * 1024,
    });
    const scripts = new Map<string, string>([
      [
        "oom.js",
        "export function run() { const buf = new Uint8Array(17 * 1024 * 1024); return buf.byteLength; }",
      ],
    ]);
    tightHost.registerPackScripts("evil_oom", scripts);
    const res = tightHost.runHook("evil_oom", "oom.js#run", {});
    tightHost.dispose();
    expect(res.ok).toBe(false);
    expect(res.outOfMemory).toBe(true);
  });

  it("isolates host globals (no fetch/process/window) and uses deterministic ctx.rng()", () => {
    const scripts = new Map<string, string>([
      [
        "probe.js",
        `export function run(ctx) {
          return {
            hasFetch: typeof fetch !== "undefined",
            hasProcess: typeof process !== "undefined",
            hasWindow: typeof window !== "undefined",
            r: ctx.rng(),
            mr: Math.random(),
          };
        }`,
      ],
    ]);
    qjs.registerPackScripts("probe", scripts);
    let seq = [0.25, 0.75];
    let i = 0;
    const res = qjs.runHook<Record<string, unknown>>("probe", "probe.js#run", {}, () => seq[i++ % seq.length]!);
    expect(res.ok).toBe(true);
    expect(res.value?.hasFetch).toBe(false);
    expect(res.value?.hasProcess).toBe(false);
    expect(res.value?.hasWindow).toBe(false);
    expect(res.value?.r).toBe(0.25);
    expect(res.value?.mr).toBe(0.75);
  });

  it("sanitizes NaN and forbidden prototype keys from script returns", () => {
    const scripts = new Map<string, string>([
      [
        "dirty.js",
        `export function onActivityWillingness() {
          const obj = JSON.parse('{"allow": true, "__proto__": {"polluted": true}}');
          obj.willingnessOffset = NaN;
          return obj;
        }`,
      ],
    ]);
    qjs.registerPackScripts("dirty", scripts);
    const res = qjs.runHook<Record<string, unknown>>(
      "dirty",
      "dirty.js#onActivityWillingness",
      {},
    );
    expect(res.ok).toBe(true);
    expect(res.value?.allow).toBe(true);
    expect(res.value?.willingnessOffset).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
