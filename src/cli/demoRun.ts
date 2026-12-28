import path from "node:path";
import {
  advanceScene,
  applyScheduleTemplate,
  canManuallyGraduate,
  commitGraduation,
  createEmptyChronicle,
  createNewWorld,
  createSaveEnvelope,
  evaluateEnding,
  formatCalendarDate,
  getCalendarDate,
  restoreSaveEnvelope,
  saveScheduleTemplate,
  spendTrainerPerk,
  startScene,
  startTraineeRun,
  stepSchedule,
  type DayPlan,
  type PauseReason,
} from "../engine/index.js";
import {
  buildContentRegistry,
  QuickJSHost,
  renderTemplate,
} from "../modding/index.js";
import { loadPackFromDirectory } from "../modding/nodeLoader.js";

function handlePause(
  pause: PauseReason,
  world: ReturnType<typeof createNewWorld>,
  registry: ReturnType<typeof buildContentRegistry>["registry"],
  qjs: QuickJSHost,
): void {
  if (pause.kind === "scene") {
    let frame = startScene(world, pause.sceneId, registry, qjs, renderTemplate);
    console.log(`  [SCENE] ${frame.title}`);
    while (frame.kind !== "ended") {
      if (frame.kind === "narrative") {
        const preview = frame.renderedText.split("\n")[0] ?? "";
        console.log(`    ${frame.speaker ?? "Narrator"}: ${preview}`);
        frame = advanceScene(world, { kind: "continue" }, registry, qjs, renderTemplate);
      } else {
        const opt = frame.choices?.find((c) => c.available);
        console.log(`    [CHOICE] ${frame.renderedText} -> ${opt?.label}`);
        frame = advanceScene(
          world,
          { kind: "choose", optionIndex: opt?.index ?? 0 },
          registry,
          qjs,
          renderTemplate,
        );
      }
      if (frame.lastSkillCheckOutcome) {
        console.log(
          `    [CHECK] ${frame.lastSkillCheckOutcome.outcome} (${Math.round(frame.lastSkillCheckOutcome.odds.successProb * 100)}% ${frame.lastSkillCheckOutcome.odds.oddsLabel})`,
        );
      }
    }
  } else if (pause.kind === "condition_warning") {
    console.log(`  [WARN] ${pause.condition} = ${pause.value} (acknowledging)`);
  } else if (pause.kind === "refusal") {
    console.log(`  [REFUSAL] ${pause.activityId}: ${pause.line}`);
  } else if (pause.kind === "week_end") {
    const cal = getCalendarDate(world.absoluteDay, registry.tuning.startYearPC);
    console.log(
      `  [WEEK END] ${formatCalendarDate(cal)} | Gold: ${world.player.gold}g | Talia AGI:${world.run?.trainee.attributes.agi} SUR:${world.run?.trainee.skills.survival} TF:${world.run?.trainee.customStats.wanderlust}`,
    );
  }
}

async function main(): Promise<void> {
  const corePack = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  const { registry, diagnostics } = buildContentRegistry([corePack]);
  const errs = diagnostics.filter((d) => d.severity === "error");
  if (errs.length > 0) {
    throw new Error(`Core pack errors: ${errs.map((e) => e.message).join("; ")}`);
  }

  const qjs = await QuickJSHost.create();
  qjs.registerPackScripts(corePack.manifest.id, corePack.scripts);
  const chronicle = createEmptyChronicle();

  console.log("=== Hearth & Horizon — Milestone 1 Headless Demo ===");

  let world = createNewWorld(
    {
      name: "Rowan",
      sanctuaryName: "The Wayfarer's Hearth",
      pronouns: {
        subject: "they",
        object: "them",
        possessive: "their",
        reflexive: "themself",
        pluralVerb: true,
      },
      anatomyTags: ["tall"],
      raceId: "core.human",
      originId: "core.origin_retired_silver",
      traits: ["core.trait_patient_listener", "core.trait_soft_hearted"],
    },
    registry,
    4242,
  );

  startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 4242);

  // Save & apply a balanced weekly template
  const weekdayPlan: DayPlan = {
    dayBlocks: [
      { activityId: "core.activity_courier_run", supervision: "player" },
      { activityId: "core.activity_courier_shift", supervision: "assistant", playerSelfActivityId: "core.player_guild_commission" },
      { activityId: "core.activity_yard_sparring", supervision: "assistant" },
    ],
    nightBlocks: [
      { activityId: "core.activity_evening_talk", supervision: "player" },
      { activityId: "core.activity_hearth_rest", supervision: "unsupervised" },
    ],
  };
  const weekendPlan: DayPlan = {
    dayBlocks: [
      { activityId: "core.activity_courier_shift", supervision: "unsupervised", playerSelfActivityId: "core.player_self_study" },
      { activityId: "core.activity_hearth_rest", supervision: "unsupervised" },
    ],
    nightBlocks: [
      { activityId: "core.activity_lamp_walk", supervision: "player" },
    ],
  };

  saveScheduleTemplate(world, {
    id: "tpl_balanced_courier",
    name: "Balanced Courier Prep",
    scope: "week",
    days: [
      weekdayPlan,
      weekdayPlan,
      weekdayPlan,
      weekdayPlan,
      weekdayPlan,
      weekendPlan,
      weekendPlan,
    ],
  });

  const tplRes = applyScheduleTemplate(world, "tpl_balanced_courier", registry);
  console.log(`Applied weekly template (flagged slots: ${tplRes.flaggedSlots.length})`);

  // Run 7 weeks (49 days -> passes Talia's minDay 45)
  for (let week = 1; week <= 7; week += 1) {
    console.log(`\n-- Week ${week} --`);
    let done = false;
    while (!done) {
      const pause = stepSchedule(world, "week", registry, qjs);
      if (!pause) continue;
      handlePause(pause, world, registry, qjs);
      if (pause.kind === "week_end" || pause.kind === "graduation_ready") {
        done = true;
      } else if (pause.kind === "refusal") {
        done = true;
      }
    }

    // Mid-run save/reload round-trip check after Week 3
    if (week === 3) {
      const envelope = createSaveEnvelope(world, registry.packRefs, "demo_mid", "Mid-Run");
      const raw = JSON.stringify(envelope);
      const restored = restoreSaveEnvelope(raw);
      world = restored.world;
      console.log(`  [SAVE OK] Mid-run SaveEnvelope JSON round-trip (${raw.length} bytes)`);
    }

    // Run an Emerald Reach expedition during Week 4 & Silver Trial during Week 6
    if (week === 4) {
      world.run!.pendingSceneQueue.push("core.scene_emerald_expedition");
    }
    if (week === 6) {
      world.run!.pendingSceneQueue.push("core.scene_talia_silver_trial");
    }
  }

  // Graduate Talia
  const elig = canManuallyGraduate(world, registry);
  console.log(`\nManual graduation eligible: ${elig.allowed}`);
  const ending = evaluateEnding(world, "graduation", registry, qjs);
  const gradFrame = startScene(world, ending.scene, registry, qjs, renderTemplate);
  console.log(`\n=== ENDING: ${ending.title} (${ending.tier}, priority ${ending.priority}) ===`);
  console.log(gradFrame.renderedText);

  const commit = commitGraduation(world, ending, registry, qjs, chronicle);
  console.log(
    `\nRewards: +${commit.rewardGold}g, +${commit.rewardSkillPts} SP, +${commit.rewardRenown} Renown`,
  );
  console.log(
    `Player Totals: ${world.player.gold}g, ${world.player.skillPoints} SP, Renown ${world.player.renown}`,
  );
  console.log(
    `Persistent NPC: ${commit.npcRecord.name} -> ${commit.npcRecord.postRunStatus} (wage: ${commit.npcRecord.weeklyWageGold}g/wk, romanceActive: ${commit.npcRecord.romanceActive})`,
  );

  // Spend SP on a Trainer Perk
  const perkBuy = spendTrainerPerk(world, "perk.arcane_tutor", registry);
  console.log(`Purchased perk.arcane_tutor: ${perkBuy.ok} (SP left: ${world.player.skillPoints})`);

  // Verify Talia can be hired as Lead Assistant on Run 2 (Vespera if Renown >= 15)
  startTraineeRun(world, "core.vespera_ashbloom", "core.talia_redbrier", registry, 9001);
  console.log(
    `Started Run 2: ${registry.characters[world.run!.trainee.characterId]!.name} coached with past trainee ${commit.npcRecord.name} as Lead Assistant!`,
  );
  console.log(`Chronicle runs completed: ${chronicle.totalRunsCompleted}`);

  qjs.dispose();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
