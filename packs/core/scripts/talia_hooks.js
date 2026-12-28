export function onActivityWillingness(ctx) {
  const { activity, trainee } = ctx;
  const wanderlust = trainee.customStats.wanderlust ?? 30;
  const isIndoor =
    activity.tags.includes("study") || activity.tags.includes("domestic");

  if (wanderlust >= 75 && isIndoor) {
    return {
      willingnessOffset: -15,
      line: "Talia's tail taps restlessly against the chair leg. \"Could we run down to the river path right after this?\"",
    };
  }
  if (wanderlust >= 60 && activity.tags.includes("outdoors")) {
    return { willingnessOffset: 12 };
  }
  return { willingnessOffset: 0 };
}

export function onActivityComplete(ctx) {
  const { activity, outcome } = ctx;
  if (outcome === "refused") return {};
  if (activity.tags.includes("outdoors")) {
    return { deltas: { customStats: { wanderlust: -10 } } };
  }
  return {};
}

export function onCustomStatTick(ctx) {
  const dayActs = ctx.dayBlocksExecuted ?? [];
  const wentOut = dayActs.some(
    (id) =>
      id === "core.activity_courier_run" ||
      id === "core.activity_courier_shift" ||
      id === "core.activity_emerald_expedition" ||
      id === "core.activity_lamp_walk",
  );
  const delta = wentOut ? -4 : 3;
  const warnings =
    !wentOut && (ctx.trainee.customStats.wanderlust ?? 30) + delta >= 75
      ? ["Talia looks restless for open skies—an outdoor run or walk would cheer her up."]
      : [];
  return {
    customStatDeltas: { wanderlust: delta },
    warnings,
  };
}
