import { create } from "zustand";
import quickjsWasmUrl from "@jitl/quickjs-wasmfile-release-sync/wasm?url";
import {
  advanceScene,
  applyScheduleTemplate,
  buyAndUseItem,
  canManuallyGraduate,
  commitGraduation,
  createEmptyChronicle,
  createNewWorld,
  evaluateEnding,
  evaluateWillingness,
  isActivityUnlocked,
  purchaseSanctuaryUpgrade,
  resolveAssistant,
  resolveRefusal,
  saveScheduleTemplate,
  spendTrainerPerk,
  startScene,
  startTraineeRun,
  stepSchedule,
  swapActiveAssistant,
  type BlockAssignment,
  type ChronicleState,
  type ContentRegistry,
  type DayPlan,
  type EndingDef,
  type GraduationCommitResult,
  type PlayerCreationInput,
  type ScheduleTemplateScope,
  type SceneAdvanceInput,
  type ScenePresentation,
  type WorldState,
} from "../engine/index.js";
import {
  buildContentRegistry,
  QuickJSHost,
  renderTemplate,
} from "../modding/index.js";
import { loadBuiltinCorePack } from "../modding/builtinCorePack.js";
import {
  getAudioState,
  playCue,
  setAudioMuted,
  setAudioVolume as applyAudioVolume,
} from "../audio/synth.js";

export type AppScreen = "title" | "creation" | "hub" | "run" | "ending";
export type CenterTab = "stage" | "planner";
export type InspectorTab = "stats" | "hearth" | "mentor";
export type MobileTab = "stage" | "plan" | "sheet" | "hearth" | "menu";

interface PendingEndingState {
  ending: EndingDef;
  frame: ScenePresentation;
  commit?: GraduationCommitResult;
}

interface GameStoreState {
  status: "loading" | "ready" | "error";
  errorMessage: string | null;
  screen: AppScreen;
  registry: ContentRegistry | null;
  qjs: QuickJSHost | null;
  packAssets: Map<string, Uint8Array> | null;
  world: WorldState | null;
  chronicle: ChronicleState;
  activeSceneFrame: ScenePresentation | null;
  pendingEnding: PendingEndingState | null;
  activeCenterTab: CenterTab;
  activeInspectorTab: InspectorTab;
  mobileTab: MobileTab;
  selectedDayIndex: number;
  inspectorDrawerOpen: boolean;
  audioMuted: boolean;
  audioVolume: number;
  noticeBanner: { tone: "info" | "warn" | "good"; text: string } | null;

  bootstrap: () => Promise<void>;
  setScreen: (screen: AppScreen) => void;
  setActiveCenterTab: (tab: CenterTab) => void;
  setActiveInspectorTab: (tab: InspectorTab) => void;
  setMobileTab: (tab: MobileTab) => void;
  setSelectedDayIndex: (idx: number) => void;
  setInspectorDrawerOpen: (open: boolean) => void;
  clearNotice: () => void;

  startCreation: () => void;
  createMentor: (input: PlayerCreationInput) => void;
  quickStartDemo: () => void;
  acknowledgeContentWarnings: (warnings: string[]) => void;
  recruitTrainee: (characterId: string, assistantId: string | null) => void;

  addBlock: (dayIdx: number, phase: "day" | "night", assignment: BlockAssignment) => void;
  removeBlock: (dayIdx: number, phase: "day" | "night", blockIdx: number) => void;
  updateBlock: (
    dayIdx: number,
    phase: "day" | "night",
    blockIdx: number,
    patch: Partial<BlockAssignment>,
  ) => void;
  copyDayPlan: (fromDayIdx: number, target: "weekdays" | "all") => void;
  saveCurrentTemplate: (name: string, scope: ScheduleTemplateScope, dayIdx?: number) => void;
  applySavedTemplate: (templateId: string, dayIdx?: number) => void;
  togglePauseEveryNight: () => void;
  toggleShowExactOdds: () => void;

  runOneDay: () => void;
  runFullWeek: () => void;
  resumeFromPause: () => void;
  resolveCurrentRefusal: (
    action: { kind: "swap_rest" } | { kind: "replace"; activityId: string },
  ) => void;
  advanceSceneAction: (input: SceneAdvanceInput) => void;

  giveGiftItem: (itemId: string) => void;
  buyFacilityUpgrade: (facilityId: string) => void;
  unlockTrainerPerk: (perkId: string) => void;
  changeAssistant: (assistantId: string | null) => void;
  launchMilestoneScene: (sceneId: string) => void;
  triggerManualGraduation: () => void;
  advanceEndingScene: (input: SceneAdvanceInput) => void;
  returnToHubFromEnding: () => void;

  toggleAudioMute: () => void;
  setAudioVolume: (vol: number) => void;

  previewActivity: (activityId: string) => {
    unlocked: boolean;
    willingness: ReturnType<typeof evaluateWillingness>;
  } | null;
}

function cloneWorld(world: WorldState): WorldState {
  return {
    ...world,
    player: {
      ...world.player,
      attributes: { ...world.player.attributes },
      skills: { ...world.player.skills },
      perks: [...world.player.perks],
    },
    sanctuaryUpgrades: { ...world.sanctuaryUpgrades },
    flags: [...world.flags],
    completedQuests: [...world.completedQuests],
    inventory: { ...world.inventory },
    savedTemplates: [...world.savedTemplates],
    npcs: { ...world.npcs },
    contentSettings: {
      ...world.contentSettings,
      enabledWarnings: [...world.contentSettings.enabledWarnings],
    },
    run: world.run
      ? {
          ...world.run,
          trainee: {
            ...world.run.trainee,
            attributes: { ...world.run.trainee.attributes },
            skills: { ...world.run.trainee.skills },
            conditions: { ...world.run.trainee.conditions },
            relationships: { ...world.run.trainee.relationships },
            customStats: { ...world.run.trainee.customStats },
            bonusCaps: { ...world.run.trainee.bonusCaps },
            completedMilestones: [...world.run.trainee.completedMilestones],
            refusalsThisWeek: { ...world.run.trainee.refusalsThisWeek },
            warnedConditionsThisWeek: { ...world.run.trainee.warnedConditionsThisWeek },
          },
          schedule: {
            days: world.run.schedule.days.map((d) => ({
              dayBlocks: d.dayBlocks.map((b) => ({ ...b })),
              nightBlocks: d.nightBlocks.map((b) => ({ ...b })),
            })) as WorldState["run"] extends infer R
              ? R extends { schedule: { days: infer D } }
                ? D
                : never
              : never,
          },
          cursor: { ...world.run.cursor },
          pendingSceneQueue: [...world.run.pendingSceneQueue],
          activeScene: world.run.activeScene ? { ...world.run.activeScene } : null,
          log: [...world.run.log],
        }
      : null,
  };
}

function playFrameSfx(frame: ScenePresentation | null): void {
  if (!frame) return;
  for (const cue of frame.sfxCues) {
    playCue(cue);
  }
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  status: "loading",
  errorMessage: null,
  screen: "title",
  registry: null,
  qjs: null,
  packAssets: null,
  world: null,
  chronicle: createEmptyChronicle(),
  activeSceneFrame: null,
  pendingEnding: null,
  activeCenterTab: "stage",
  activeInspectorTab: "stats",
  mobileTab: "stage",
  selectedDayIndex: 0,
  inspectorDrawerOpen: false,
  audioMuted: getAudioState().muted,
  audioVolume: getAudioState().volume,
  noticeBanner: null,

  bootstrap: async () => {
    if (get().status === "ready" && get().registry) return;
    try {
      const corePack = await loadBuiltinCorePack();
      const { registry, diagnostics } = buildContentRegistry([corePack]);
      const errors = diagnostics.filter((d) => d.severity === "error");
      if (errors.length > 0) {
        set({
          status: "error",
          errorMessage: `Core pack validation failed: ${errors.map((e) => e.message).join(" | ")}`,
        });
        return;
      }

      const qjs = await QuickJSHost.create({ wasmLocation: quickjsWasmUrl });
      qjs.registerPackScripts(corePack.manifest.id, corePack.scripts);

      set({
        status: "ready",
        registry,
        qjs,
        packAssets: corePack.assets,
        errorMessage: null,
      });
    } catch (err) {
      set({
        status: "error",
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  },

  setScreen: (screen) => set({ screen }),
  setActiveCenterTab: (tab) => {
    playCue("ui_click");
    set({
      activeCenterTab: tab,
      mobileTab: tab === "planner" ? "plan" : "stage",
    });
  },
  setActiveInspectorTab: (tab) => {
    playCue("ui_click");
    set({ activeInspectorTab: tab });
  },
  setMobileTab: (tab) => {
    playCue("ui_click");
    if (tab === "stage") set({ mobileTab: tab, activeCenterTab: "stage" });
    else if (tab === "plan") set({ mobileTab: tab, activeCenterTab: "planner" });
    else set({ mobileTab: tab });
  },
  setSelectedDayIndex: (idx) => set({ selectedDayIndex: Math.max(0, Math.min(6, idx)) }),
  setInspectorDrawerOpen: (open) => set({ inspectorDrawerOpen: open }),
  clearNotice: () => set({ noticeBanner: null }),

  startCreation: () => {
    playCue("page_turn");
    set({ screen: "creation", noticeBanner: null });
  },

  createMentor: (input) => {
    const { registry } = get();
    if (!registry) return;
    const world = createNewWorld(input, registry, Date.now() & 0xffffffff);
    playCue("success_bell");
    set({
      world,
      screen: "hub",
      activeSceneFrame: null,
      noticeBanner: {
        tone: "good",
        text: `Welcome to ${world.player.sanctuaryName}, ${world.player.name}. Choose a trainee to begin.`,
      },
    });
  },

  quickStartDemo: () => {
    const { registry, qjs } = get();
    if (!registry || !qjs) return;
    const world = createNewWorld(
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
        enabledWarnings: ["adult-consensual", "adult-forward", "mild-prejudice"],
        showExactOdds: true,
        pauseEveryNight: false,
      },
      registry,
      4242,
    );

    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 4242);

    const weekday: DayPlan = {
      dayBlocks: [
        { activityId: "core.activity_courier_run", supervision: "player" },
        {
          activityId: "core.activity_courier_shift",
          supervision: "assistant",
          playerSelfActivityId: "core.player_guild_commission",
        },
        { activityId: "core.activity_yard_sparring", supervision: "assistant" },
      ],
      nightBlocks: [
        { activityId: "core.activity_evening_talk", supervision: "player" },
        { activityId: "core.activity_hearth_rest", supervision: "unsupervised" },
      ],
    };
    const weekend: DayPlan = {
      dayBlocks: [
        {
          activityId: "core.activity_courier_shift",
          supervision: "unsupervised",
          playerSelfActivityId: "core.player_self_study",
        },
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
      days: [weekday, weekday, weekday, weekday, weekday, weekend, weekend],
    });
    applyScheduleTemplate(world, "tpl_balanced_courier", registry);

    // Open intro scene immediately
    let frame: ScenePresentation | null = null;
    if (world.run && world.run.pendingSceneQueue.length > 0) {
      const nextSceneId = world.run.pendingSceneQueue.shift()!;
      frame = startScene(world, nextSceneId, registry, qjs, renderTemplate);
      playFrameSfx(frame);
    }

    set({
      world: cloneWorld(world),
      screen: "run",
      activeSceneFrame: frame,
      activeCenterTab: "stage",
      mobileTab: "stage",
      selectedDayIndex: 0,
      noticeBanner: {
        tone: "info",
        text: "Starter week loaded for Talia Redbrier with Bram Ironkettle assisting.",
      },
    });
  },

  acknowledgeContentWarnings: (warnings) => {
    const { world } = get();
    if (!world) return;
    const next = cloneWorld(world);
    for (const w of warnings) {
      if (!next.contentSettings.enabledWarnings.includes(w)) {
        next.contentSettings.enabledWarnings.push(w);
      }
    }
    playCue("ui_click");
    set({
      world: next,
      noticeBanner: {
        tone: "info",
        text: `Updated content warning preferences (${warnings.join(", ")}).`,
      },
    });
  },

  recruitTrainee: (characterId, assistantId) => {
    const { world, registry, qjs } = get();
    if (!world || !registry || !qjs) return;
    const next = cloneWorld(world);
    try {
      startTraineeRun(next, characterId, assistantId, registry, Date.now() & 0xffffffff);
    } catch (err) {
      set({
        noticeBanner: {
          tone: "warn",
          text: err instanceof Error ? err.message : String(err),
        },
      });
      return;
    }

    let frame: ScenePresentation | null = null;
    if (next.run && next.run.pendingSceneQueue.length > 0) {
      const sceneId = next.run.pendingSceneQueue.shift()!;
      frame = startScene(next, sceneId, registry, qjs, renderTemplate);
      playFrameSfx(frame);
    }

    set({
      world: cloneWorld(next),
      screen: "run",
      activeSceneFrame: frame,
      activeCenterTab: frame ? "stage" : "planner",
      mobileTab: frame ? "stage" : "plan",
      selectedDayIndex: 0,
      noticeBanner: null,
    });
  },

  addBlock: (dayIdx, phase, assignment) => {
    const { world, registry } = get();
    if (!world?.run || !registry) return;
    const next = cloneWorld(world);
    const act = registry.activities[assignment.activityId];
    const day = next.run!.schedule.days[dayIdx];
    if (!act || !day) return;

    const list = phase === "day" ? day.dayBlocks : day.nightBlocks;
    const budget = phase === "day" ? registry.tuning.dayHours : registry.tuning.nightHours;
    const used = list.reduce((sum, b) => sum + (registry.activities[b.activityId]?.hours ?? 0), 0);
    if (used + act.hours > budget) {
      playCue("gentle_fail");
      set({
        noticeBanner: {
          tone: "warn",
          text: `Not enough hours left in ${phase} (${used}/${budget}h used; ${act.name} needs ${act.hours}h).`,
        },
      });
      return;
    }
    list.push({ ...assignment });
    playCue("ui_click");
    set({ world: next, noticeBanner: null });
  },

  removeBlock: (dayIdx, phase, blockIdx) => {
    const { world } = get();
    if (!world?.run) return;
    const next = cloneWorld(world);
    const day = next.run!.schedule.days[dayIdx];
    if (!day) return;
    const list = phase === "day" ? day.dayBlocks : day.nightBlocks;
    list.splice(blockIdx, 1);
    playCue("ui_click");
    set({ world: next });
  },

  updateBlock: (dayIdx, phase, blockIdx, patch) => {
    const { world } = get();
    if (!world?.run) return;
    const next = cloneWorld(world);
    const day = next.run!.schedule.days[dayIdx];
    if (!day) return;
    const list = phase === "day" ? day.dayBlocks : day.nightBlocks;
    const existing = list[blockIdx];
    if (!existing) return;
    list[blockIdx] = { ...existing, ...patch };
    playCue("ui_click");
    set({ world: next });
  },

  copyDayPlan: (fromDayIdx, target) => {
    const { world, registry } = get();
    if (!world?.run || !registry) return;
    const next = cloneWorld(world);
    const src = next.run!.schedule.days[fromDayIdx];
    if (!src) return;
    const end = target === "weekdays" ? 5 : 7;
    for (let i = 0; i < end; i += 1) {
      if (i === fromDayIdx) continue;
      const isWeekend = i >= 5;
      next.run!.schedule.days[i] = {
        dayBlocks: src.dayBlocks
          .filter((b) => {
            const act = registry.activities[b.activityId];
            return !isWeekend || act?.allowWeekends;
          })
          .map((b) => ({ ...b })),
        nightBlocks: src.nightBlocks
          .filter((b) => {
            const act = registry.activities[b.activityId];
            return !isWeekend || act?.allowWeekends;
          })
          .map((b) => ({ ...b })),
      };
    }
    playCue("page_turn");
    set({
      world: next,
      noticeBanner: {
        tone: "good",
        text: `Copied day plan to ${target === "weekdays" ? "Mon–Fri" : "all 7 days"} (skipping non-weekend slots on Sat/Sun).`,
      },
    });
  },

  saveCurrentTemplate: (name, scope, dayIdx = 0) => {
    const { world } = get();
    if (!world?.run || !name.trim()) return;
    const next = cloneWorld(world);
    const id = `tpl_${Date.now()}`;
    const day = next.run!.schedule.days[dayIdx]!;
    if (scope === "week") {
      saveScheduleTemplate(next, {
        id,
        name: name.trim(),
        scope: "week",
        days: next.run!.schedule.days,
      });
    } else if (scope === "day") {
      saveScheduleTemplate(next, {
        id,
        name: name.trim(),
        scope: "day",
        dayBlocks: day.dayBlocks,
      });
    } else {
      saveScheduleTemplate(next, {
        id,
        name: name.trim(),
        scope: "night",
        nightBlocks: day.nightBlocks,
      });
    }
    playCue("success_bell");
    set({
      world: next,
      noticeBanner: { tone: "good", text: `Saved ${scope} template "${name.trim()}".` },
    });
  },

  applySavedTemplate: (templateId, dayIdx = 0) => {
    const { world, registry } = get();
    if (!world?.run || !registry) return;
    const next = cloneWorld(world);
    const res = applyScheduleTemplate(next, templateId, registry, dayIdx);
    playCue(res.flaggedSlots.length > 0 ? "gentle_fail" : "page_turn");
    set({
      world: next,
      noticeBanner: {
        tone: res.flaggedSlots.length > 0 ? "warn" : "good",
        text:
          res.flaggedSlots.length > 0
            ? `Template applied with ${res.flaggedSlots.length} flagged slot(s) the trainee may decline or need perks for.`
            : "Template applied cleanly.",
      },
    });
  },

  togglePauseEveryNight: () => {
    const { world } = get();
    if (!world) return;
    const next = cloneWorld(world);
    next.contentSettings.pauseEveryNight = !next.contentSettings.pauseEveryNight;
    playCue("ui_click");
    set({ world: next });
  },

  toggleShowExactOdds: () => {
    const { world } = get();
    if (!world) return;
    const next = cloneWorld(world);
    next.contentSettings.showExactOdds = !next.contentSettings.showExactOdds;
    playCue("ui_click");
    set({ world: next });
  },

  runOneDay: () => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const next = cloneWorld(world);
    const pause = stepSchedule(next, "day", registry, qjs);
    let frame: ScenePresentation | null = null;
    if (pause?.kind === "scene") {
      frame = startScene(next, pause.sceneId, registry, qjs, renderTemplate);
      playFrameSfx(frame);
    } else if (pause?.kind === "week_end") {
      playCue("coin_chime");
    } else if (pause?.kind === "refusal" || pause?.kind === "crisis") {
      playCue("gentle_fail");
    } else {
      playCue("page_turn");
    }

    set({
      world: cloneWorld(next),
      activeSceneFrame: frame,
      activeCenterTab: pause ? "stage" : get().activeCenterTab,
      mobileTab: pause ? "stage" : get().mobileTab,
      selectedDayIndex: next.run?.cursor.dayOfWeek ?? 0,
      noticeBanner:
        pause === null
          ? { tone: "good", text: "Day completed cleanly." }
          : null,
    });
  },

  runFullWeek: () => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const next = cloneWorld(world);
    const pause = stepSchedule(next, "week", registry, qjs);
    let frame: ScenePresentation | null = null;
    if (pause?.kind === "scene") {
      frame = startScene(next, pause.sceneId, registry, qjs, renderTemplate);
      playFrameSfx(frame);
    } else if (pause?.kind === "week_end") {
      playCue("coin_chime");
    } else if (pause?.kind === "refusal" || pause?.kind === "crisis") {
      playCue("gentle_fail");
    } else if (pause?.kind === "graduation_ready") {
      playCue("level_up");
    }

    set({
      world: cloneWorld(next),
      activeSceneFrame: frame,
      activeCenterTab: "stage",
      mobileTab: "stage",
      selectedDayIndex: next.run?.cursor.dayOfWeek ?? 0,
      noticeBanner:
        pause?.kind === "week_end"
          ? {
              tone: next.tightPurse ? "warn" : "good",
              text: next.tightPurse
                ? "Week finished — Entered Tight Purse mode (earn gold via jobs/commissions)."
                : "Week completed! Upkeep settled and ready for next Monday.",
            }
          : null,
    });
  },

  resumeFromPause: () => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const next = cloneWorld(world);
    const pause = stepSchedule(next, "resume", registry, qjs);
    let frame: ScenePresentation | null = null;
    if (pause?.kind === "scene") {
      frame = startScene(next, pause.sceneId, registry, qjs, renderTemplate);
      playFrameSfx(frame);
    } else if (pause?.kind === "week_end") {
      playCue("coin_chime");
    } else {
      playCue("ui_click");
    }
    set({
      world: cloneWorld(next),
      activeSceneFrame: frame,
      selectedDayIndex: next.run?.cursor.dayOfWeek ?? 0,
    });
  },

  resolveCurrentRefusal: (action) => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const next = cloneWorld(world);
    const refusedAct =
      next.run!.pauseReason?.kind === "refusal"
        ? registry.activities[next.run!.pauseReason.activityId]
        : undefined;
    resolveRefusal(next, action, registry, qjs);
    playCue("ui_click");
    set({
      world: cloneWorld(next),
      noticeBanner: refusedAct?.tags.includes("intimate")
        ? {
            tone: "good",
            text: "Boundary respected. Trust gently strengthened.",
          }
        : {
            tone: "info",
            text:
              action.kind === "swap_rest"
                ? "Swapped refused block to Free Light Rest."
                : "Replaced refused activity. Press Resume when ready.",
          },
    });
  },

  advanceSceneAction: (input) => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const next = cloneWorld(world);
    const frame = advanceScene(next, input, registry, qjs, renderTemplate);
    playFrameSfx(frame);

    if (frame.lastSkillCheckOutcome) {
      const ok =
        frame.lastSkillCheckOutcome.outcome === "critical_success" ||
        frame.lastSkillCheckOutcome.outcome === "success";
      playCue(ok ? "success_bell" : "gentle_fail");
    }

    if (frame.kind === "ended") {
      if (frame.triggerEndingId && registry.endings[frame.triggerEndingId]) {
        const ending = registry.endings[frame.triggerEndingId]!;
        const endFrame = startScene(next, ending.scene, registry, qjs, renderTemplate);
        playFrameSfx(endFrame);
        set({
          world: cloneWorld(next),
          activeSceneFrame: null,
          pendingEnding: { ending, frame: endFrame },
          screen: "ending",
        });
        return;
      }
      set({
        world: cloneWorld(next),
        activeSceneFrame: null,
        noticeBanner: {
          tone: "good",
          text: `Finished scene: ${frame.title}.`,
        },
      });
      return;
    }

    set({ world: cloneWorld(next), activeSceneFrame: frame });
  },

  giveGiftItem: (itemId) => {
    const { world, registry } = get();
    if (!world?.run || !registry) return;
    const next = cloneWorld(world);
    const asst = resolveAssistant(next, registry, next.run!.activeAssistantId);
    const res = buyAndUseItem(next, itemId, registry, asst);
    if (!res.ok) {
      playCue("gentle_fail");
      set({ noticeBanner: { tone: "warn", text: res.reason ?? "Could not give item." } });
      return;
    }
    const item = registry.items[itemId];
    playCue("tea_pour");
    set({
      world: cloneWorld(next),
      noticeBanner: {
        tone: "good",
        text: `Shared ${item?.name ?? itemId} with ${registry.characters[next.run!.trainee.characterId]?.shortName ?? "trainee"}.`,
      },
    });
  },

  buyFacilityUpgrade: (facilityId) => {
    const { world, registry } = get();
    if (!world || !registry) return;
    const next = cloneWorld(world);
    const res = purchaseSanctuaryUpgrade(next, facilityId, registry);
    if (!res.ok) {
      playCue("gentle_fail");
      set({ noticeBanner: { tone: "warn", text: res.reason ?? "Upgrade failed." } });
      return;
    }
    playCue("level_up");
    set({
      world: cloneWorld(next),
      noticeBanner: {
        tone: "good",
        text: `Upgraded ${facilityId.replace(/_/g, " ")} to Tier ${res.newTier}!`,
      },
    });
  },

  unlockTrainerPerk: (perkId) => {
    const { world, registry } = get();
    if (!world || !registry) return;
    const next = cloneWorld(world);
    const res = spendTrainerPerk(next, perkId, registry);
    if (!res.ok) {
      playCue("gentle_fail");
      set({ noticeBanner: { tone: "warn", text: res.reason ?? "Cannot unlock perk." } });
      return;
    }
    playCue("level_up");
    set({
      world: cloneWorld(next),
      noticeBanner: {
        tone: "good",
        text: `Unlocked Trainer Perk: ${registry.perks[perkId]?.name ?? perkId}.`,
      },
    });
  },

  changeAssistant: (assistantId) => {
    const { world, registry } = get();
    if (!world?.run || !registry) return;
    const next = cloneWorld(world);
    const res = swapActiveAssistant(next, assistantId, registry);
    if (!res.ok) {
      playCue("gentle_fail");
      set({ noticeBanner: { tone: "warn", text: res.reason ?? "Cannot swap assistant." } });
      return;
    }
    playCue("ui_click");
    set({
      world: cloneWorld(next),
      noticeBanner: { tone: "good", text: "Updated Lead Assistant for this week." },
    });
  },

  launchMilestoneScene: (sceneId) => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const next = cloneWorld(world);
    const frame = startScene(next, sceneId, registry, qjs, renderTemplate);
    playFrameSfx(frame);
    set({
      world: cloneWorld(next),
      activeSceneFrame: frame,
      activeCenterTab: "stage",
      mobileTab: "stage",
      inspectorDrawerOpen: false,
    });
  },

  triggerManualGraduation: () => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return;
    const elig = canManuallyGraduate(world, registry);
    if (!elig.allowed) {
      playCue("gentle_fail");
      set({ noticeBanner: { tone: "warn", text: elig.reason ?? "Not eligible to graduate yet." } });
      return;
    }
    const next = cloneWorld(world);
    const ending = evaluateEnding(next, "graduation", registry, qjs);
    const frame = startScene(next, ending.scene, registry, qjs, renderTemplate);
    playFrameSfx(frame);
    playCue("level_up");
    set({
      world: cloneWorld(next),
      activeSceneFrame: null,
      pendingEnding: { ending, frame },
      screen: "ending",
    });
  },

  advanceEndingScene: (input) => {
    const { world, registry, qjs, pendingEnding, chronicle } = get();
    if (!world || !registry || !qjs || !pendingEnding) return;
    if (pendingEnding.commit) return;
    const next = cloneWorld(world);
    const frame = advanceScene(next, input, registry, qjs, renderTemplate);
    playFrameSfx(frame);

    if (frame.kind === "ended") {
      const nextChronicle: ChronicleState = {
        ...chronicle,
        unlockedEndings: { ...chronicle.unlockedEndings },
        unlockedCgs: [...chronicle.unlockedCgs],
      };
      const commit = commitGraduation(
        next,
        pendingEnding.ending,
        registry,
        qjs,
        nextChronicle,
        new Date().toISOString(),
      );
      playCue("success_bell");
      set({
        world: cloneWorld(next),
        chronicle: nextChronicle,
        pendingEnding: { ...pendingEnding, frame, commit },
      });
      return;
    }
    set({
      world: cloneWorld(next),
      pendingEnding: { ...pendingEnding, frame },
    });
  },

  returnToHubFromEnding: () => {
    playCue("page_turn");
    set({
      screen: "hub",
      pendingEnding: null,
      activeSceneFrame: null,
      noticeBanner: {
        tone: "info",
        text: "Returned to the Hearth. Invest Gold/SP or welcome your next trainee.",
      },
    });
  },

  toggleAudioMute: () => {
    const nextMuted = !get().audioMuted;
    setAudioMuted(nextMuted);
    set({ audioMuted: nextMuted });
  },

  setAudioVolume: (vol) => {
    applyAudioVolume(vol);
    set({ audioVolume: vol });
  },

  previewActivity: (activityId) => {
    const { world, registry, qjs } = get();
    if (!world?.run || !registry || !qjs) return null;
    const act = registry.activities[activityId];
    if (!act) return null;
    const asst = resolveAssistant(world, registry, world.run.activeAssistantId);
    const unlocked = isActivityUnlocked(act, world, registry, asst, qjs);
    const willingness = evaluateWillingness(act, world, registry, asst, qjs);
    return { unlocked, willingness };
  },
}));
