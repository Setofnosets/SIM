import path from "node:path";
import { loadPackFromDirectory } from "../modding/nodeLoader.js";
import { QuickJSHost } from "../modding/quickjsHost.js";
import { buildContentRegistry } from "../modding/registry.js";

async function main(): Promise<void> {
  const packPaths = process.argv.slice(2);
  const targets =
    packPaths.length > 0 ? packPaths : [path.resolve("packs/core")];

  const loadedPacks = [];
  for (const target of targets) {
    const abs = path.resolve(target);
    const pack = await loadPackFromDirectory(abs, "builtin");
    loadedPacks.push(pack);
  }

  const { registry, diagnostics } = buildContentRegistry(loadedPacks);
  const qjs = await QuickJSHost.create();
  let scriptErrors = 0;

  for (const pack of loadedPacks) {
    for (const [scriptPath, code] of pack.scripts.entries()) {
      const check = qjs.dryRunValidateScript(code, scriptPath, pack.scripts);
      if (!check.ok) {
        scriptErrors += 1;
        diagnostics.push({
          severity: "error",
          packId: pack.manifest.id,
          file: scriptPath,
          message: `QuickJS validation failed: ${check.error}`,
        });
      } else {
        console.log(
          `[QuickJS OK] ${pack.manifest.id}:${scriptPath} -> exports: [${check.exports.join(", ")}]`,
        );
      }
    }
  }
  qjs.dispose();

  const errors = diagnostics.filter((d) => d.severity === "error");
  const warnings = diagnostics.filter((d) => d.severity === "warning");

  console.log("\n=== Pack Registry Summary ===");
  console.log(`Packs:      ${registry.packRefs.map((p) => `${p.id}@${p.version}`).join(", ")}`);
  console.log(`Skills:     ${Object.keys(registry.skills).length}`);
  console.log(`Races:      ${Object.keys(registry.races).length}`);
  console.log(`Origins:    ${Object.keys(registry.origins).length}`);
  console.log(`Traits:     ${Object.keys(registry.traits).length}`);
  console.log(`Perks:      ${Object.keys(registry.perks).length}`);
  console.log(`Activities: ${Object.keys(registry.activities).length}`);
  console.log(`Items:      ${Object.keys(registry.items).length}`);
  console.log(`Assistants: ${Object.keys(registry.assistants).length}`);
  console.log(`Characters: ${Object.keys(registry.characters).length}`);
  console.log(`Scenes:     ${Object.keys(registry.scenes).length}`);
  console.log(`Endings:    ${Object.keys(registry.endings).length}`);
  console.log(`Warnings:   ${warnings.length}`);
  console.log(`Errors:     ${errors.length}`);

  for (const w of warnings) {
    console.warn(`[WARN] ${w.packId} ${w.file ?? ""} ${w.path ?? ""}: ${w.message}`);
  }
  for (const e of errors) {
    console.error(`[ERROR] ${e.packId} ${e.file ?? ""} ${e.path ?? ""}: ${e.message}`);
  }

  if (errors.length > 0 || scriptErrors > 0) {
    process.exit(1);
  }
  console.log("\nAll packs validated cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
