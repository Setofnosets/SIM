export function onActivityWillingness(ctx) {
  const { activity, trainee } = ctx;
  const hunger = trainee.customStats.mana_hunger ?? 35;
  const isIntimate = activity.tags.includes("intimate");

  if (isIntimate && hunger >= 60) {
    return {
      willingnessOffset: 12,
      line: "\"Your timing is dangerously good,\" Vess purrs softly, adjusting her spectacles. \"I could really use a close, consensual recharge tonight.\"",
    };
  }
  if (hunger >= 60 && (activity.tags.includes("study") || activity.tags.includes("magic"))) {
    return { willingnessOffset: -10 };
  }
  return { willingnessOffset: 0 };
}

export function onActivityComplete(ctx) {
  const { activity, outcome } = ctx;
  if (outcome === "refused") return {};
  const customStats = {};
  if (activity.tags.includes("intimate")) {
    customStats.mana_hunger = -35;
  } else if (activity.tags.includes("rest") && activity.id === "core.activity_bathhouse_soak") {
    customStats.mana_hunger = -20;
  } else if (activity.tags.includes("alchemy") || activity.tags.includes("magic")) {
    customStats.mana_hunger = 4;
  }
  if (
    activity.id === "core.activity_etiquette_tea" ||
    activity.id === "core.activity_collegium_audit" ||
    activity.id === "core.activity_apothecary_shift"
  ) {
    customStats.civic_standing = 3;
  }
  return { deltas: { customStats } };
}

export function onCustomStatTick(ctx) {
  const hunger = ctx.trainee.customStats.mana_hunger ?? 35;
  const next = hunger + 2;
  const queueSceneIds = [];
  if (next >= 80 && !ctx.flags.includes("vespera.mana_flush_seen")) {
    queueSceneIds.push("core.scene_vespera_mana_craving");
  }
  return {
    customStatDeltas: { mana_hunger: 2 },
    queueSceneIds,
    warnings: next >= 60 ? ["Vess's Mana Craving is running warm—tea, a bath, or consensual bonding will help."] : [],
  };
}
