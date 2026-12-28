export function onActivityWillingness(ctx) {
  const { activity, trainee } = ctx;
  const guard = trainee.customStats.guard ?? 80;
  const trust = trainee.relationships.trust ?? 0;

  // Hard consent lock: Seren never engages in intimate actions until her guard drops and trust is earned.
  if (activity.tags.includes("intimate")) {
    if (guard > 25 || trust < 65) {
      return {
        allow: false,
        reasonCode: "seren_guard_locked",
        line: "Seren steps back gently, holding her wrist. \"I trust you more every week, truly—I'm just not ready to be touched like that yet. Please give me a little more time.\"",
      };
    }
    return { allow: true, willingnessOffset: 5 };
  }

  // Avoid loud public performance early while Drell's trackers are sniffing Lanternford.
  if (activity.tags.includes("performance") && (trainee.customStats.pursuit_heat ?? 0) >= 40) {
    return {
      allow: false,
      reasonCode: "seren_too_visible",
      line: "\"A stage full of travelers? I'd rather not hand Drell's scouts a map straight to your door.\"",
    };
  }

  return { willingnessOffset: guard > 60 && activity.tags.includes("risky") ? -18 : 0 };
}

export function onWeekStart(ctx) {
  const heat = ctx.trainee.customStats.pursuit_heat ?? 0;
  const nextDelta = ctx.flags.includes("seren.warden_ally") ? 0.5 : 1.5;
  const queueSceneIds = [];

  if (heat >= 75 && !ctx.flags.includes("seren.tracker_warning_seen")) {
    queueSceneIds.push("core.scene_seren_tracker_evening");
  }

  return {
    deltas: { customStats: { pursuit_heat: nextDelta } },
    queueSceneIds,
    logMessages: heat >= 50 ? ["Unfamiliar cloaked riders were glimpsed down in Bridge Market."] : [],
  };
}

export function onActivityComplete(ctx) {
  const { activity, outcome } = ctx;
  const deltas = { customStats: {} };

  if (outcome === "refused" && activity.tags.includes("intimate")) {
    // Respecting a refusal actively builds safety and softens emotional guard.
    deltas.customStats.guard = -2;
  } else if (activity.tags.includes("bonding")) {
    deltas.customStats.guard = -1.5;
  } else if (activity.tags.includes("performance")) {
    deltas.customStats.pursuit_heat = 6;
  } else if (activity.tags.includes("stealth")) {
    deltas.customStats.pursuit_heat = -5;
  }

  return { deltas };
}
