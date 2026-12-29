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
  createSaveEnvelope,
  evaluateEnding,
  evaluateWillingness,
  isActivityUnlocked,
  purchaseSanctuaryUpgrade,
  resolveAssistant,
  resolveRefusal,
  resumeScenePresentation,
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
  type SaveEnvelope,
  type ScheduleTemplateScope,
  type SceneAdvanceInput,
  type ScenePresentation,
  type ValidationDiagnostic,
  type WorldState,
} from "../engine/index.js";
import {
  buildContentRegistry,
  createSampleRunecraftSimpack,
  loadPackFromZip,
  QuickJSHost,
  renderTemplate,
  type LoadedPack,
} from "../modding/index.js";
import { loadBuiltinCorePack } from "../modding/builtinCorePack.js";
import {
  applySafeFallbackToWorld,
  createDefaultStorageAdapter,
  downloadBinaryFile,
  downloadTextFile,
  exportPortableSave,
  inspectSavePackCompatibility,
  mergeChronicles,
  parseAndMigratePortableSave,
  type SaveCompatibilityReport,
  type SaveSlotKind,
  type SaveSlotMeta,
  type StorageAdapter,
  type StoredPackRecord,
} from "../storage/index.js";
import {
  getAudioState,
  playCue,
  setAudioMuted,
  setAudioVolume as applyAudioVolume,
} from "../audio/synth.js";
import {
  base64ToUint8,
  consumePendingOpenedFiles,
  isTauriRuntime,
  listenTauriEvent,
  nativeExportBinaryFile,
  nativeExportTextFile,
  openNativeModsDirectory,
} from "../native/tauriBridge.js";

export type AppScreen = "title" | "creation" | "hub" | "run" | "ending";
export type CenterTab = "stage" | "planner";
export type InspectorTab = "stats" | "hearth" | "mentor";
export type MobileTab = "stage" | "plan" | "sheet" | "hearth" | "menu";

interface PendingEndingState {
  ending: EndingDef;
  frame: ScenePresentation;
  commit?: GraduationCommitResult;
}

export interface PendingScriptCheck {
  file: string;
  ok: boolean;
  exports: string[];
  error?: string;
}

export interface PendingPackImport {
  pack: LoadedPack;
  zipBytes: Uint8Array;
  diagnostics: ValidationDiagnostic[];
  scriptChecks: PendingScriptCheck[];
  hasErrors: boolean;
}

export interface PendingLoadCompat {
  envelope: SaveEnvelope;
  chronicle?: ChronicleState;
  report: SaveCompatibilityReport;
}

interface GameStoreState {
  status: "loading" | "ready" | "error";
  errorMessage: string | null;
  screen: AppScreen;
  storage: StorageAdapter;
  corePack: LoadedPack | null;
  loadedPackIds: string[];
  storedPacks: StoredPackRecord[];
  saveSlots: SaveSlotMeta[];
  packDiagnostics: ValidationDiagnostic[];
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
  saveModalOpen: boolean;
  modModalOpen: boolean;
  pendingPackImport: PendingPackImport | null;
  pendingLoadCompat: PendingLoadCompat | null;
  nativeModsDir: string | null;
  audioMuted: boolean;
  audioVolume: number;
  noticeBanner: { tone: "info" | "warn" | "good"; text: string } | null;

  bootstrap: (customStorage?: StorageAdapter) => Promise<void>;
  setupNativeBridge: () => Promise<() => void>;
  openModsFolder: () => Promise<void>;
  setScreen: (screen: AppScreen) => void;
  setActiveCenterTab: (tab: CenterTab) => void;
  setActiveInspectorTab: (tab: InspectorTab) => void;
  setMobileTab: (tab: MobileTab) => void;
  setSelectedDayIndex: (idx: number) => void;
  setInspectorDrawerOpen: (open: boolean) => void;
  setSaveModalOpen: (open: boolean) => void;
  setModModalOpen: (open: boolean) => void;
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

  // Milestone 3: Persistence, Portable Saves & Mod Manager
  refreshStorageLists: () => Promise<void>;
  rebuildRegistryFromStorage: () => Promise<void>;
  saveToSlot: (slotId: string, label?: string, kind?: SaveSlotKind) => Promise<void>;
  deleteSaveSlot: (slotId: string) => Promise<void>;
  exportSaveSlot: (slotId?: string) => Promise<void>;
  requestLoadSaveSlot: (slotId: string) => Promise<void>;
  requestImportPortableSave: (rawJson: string) => Promise<void>;
  resolvePendingLoad: (
    mode: "reenable_and_load" | "safe_fallback" | "cancel",
  ) => Promise<void>;
  stagePackZipImport: (zipBytes: Uint8Array) => Promise<void>;
  installSampleExpansionPack: () => Promise<void>;
  downloadSampleExpansionPack: () => void;
  cancelPackImport: () => void;
  confirmPackImport: (enableImmediately: boolean, ackWarnings?: string[]) => Promise<void>;
  toggleStoredPackEnabled: (packId: string) => Promise<void>;
  removeStoredPack: (packId: string) => Promise<void>;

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

async function commitLoadedWorld(
  envelope: SaveEnvelope,
  incomingChronicle: ChronicleState | undefined,
  get: () => GameStoreState,
  set: (partial: Partial<GameStoreState>) => void,
  fallbackWarnings: string[] = [],
): Promise<void> {
  const { registry, qjs, storage, chronicle } = get();
  if (!registry || !qjs) return;

  const nextWorld = cloneWorld(envelope.world);
  let frame: ScenePresentation | null = null;
  if (nextWorld.run?.activeScene) {
    frame = resumeScenePresentation(nextWorld, registry, qjs, renderTemplate);
  }

  let nextChronicle = chronicle;
  if (incomingChronicle) {
    nextChronicle = mergeChronicles(chronicle, incomingChronicle);
    await storage.writeChronicle(nextChronicle);
  }

  playCue("page_turn");
  const warningText =
    fallbackWarnings.length > 0 ? ` ${fallbackWarnings.join(" ")}` : "";
  set({
    world: nextWorld,
    chronicle: nextChronicle,
    activeSceneFrame: frame,
    pendingEnding: null,
    pendingLoadCompat: null,
    saveModalOpen: false,
    screen: nextWorld.run ? "run" : "hub",
    activeCenterTab: frame ? "stage" : "planner",
    mobileTab: frame ? "stage" : "plan",
    selectedDayIndex: nextWorld.run?.cursor.dayOfWeek ?? 0,
    noticeBanner: {
      tone: fallbackWarnings.length > 0 ? "warn" : "good",
      text: `Loaded "${envelope.label}" (Day ${nextWorld.absoluteDay}).${warningText}`,
    },
  });
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  status: "loading",
  errorMessage: null,
  screen: "title",
  storage: createDefaultStorageAdapter(),
  corePack: null,
  loadedPackIds: [],
  storedPacks: [],
  saveSlots: [],
  packDiagnostics: [],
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
  saveModalOpen: false,
  modModalOpen: false,
  pendingPackImport: null,
  pendingLoadCompat: null,
  nativeModsDir: null,
  audioMuted: getAudioState().muted,
  audioVolume: getAudioState().volume,
  noticeBanner: null,

  bootstrap: async (customStorage) => {
    if (get().status === "ready" && get().registry && !customStorage) return;
    try {
      const storage = customStorage ?? get().storage;
      await storage.init();

      const corePack = await loadBuiltinCorePack();
      const qjs = await QuickJSHost.create({ wasmLocation: quickjsWasmUrl });
      const savedChronicle = await storage.readChronicle();

      set({
        storage,
        corePack,
        qjs,
        chronicle: savedChronicle ?? createEmptyChronicle(),
      });

      await get().rebuildRegistryFromStorage();
      await get().refreshStorageLists();

      const { packDiagnostics } = get();
      const fatalCoreErrors = packDiagnostics.filter(
        (d) => d.severity === "error" && d.packId === "core",
      );
      if (fatalCoreErrors.length > 0) {
        set({
          status: "error",
          errorMessage: `Core pack validation failed: ${fatalCoreErrors.map((e) => e.message).join(" | ")}`,
        });
        return;
      }

      set({ status: "ready", errorMessage: null });
    } catch (err) {
      set({
        status: "error",
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  },

  setupNativeBridge: async () => {
    if (!isTauriRuntime()) {
      return () => {};
    }

    const { storage } = get();
    const modsDir = (await storage.getModsDirectoryPath?.().catch(() => null)) ?? null;
    if (modsDir) {
      set({ nativeModsDir: modsDir });
    }

    const processOpenedFiles = async () => {
      try {
        const files = await consumePendingOpenedFiles();
        for (const file of files) {
          const bytes = base64ToUint8(file.dataBase64);
          if (file.kind === "pack") {
            await get().stagePackZipImport(bytes);
          } else {
            const text = new TextDecoder().decode(bytes);
            await get().requestImportPortableSave(text);
          }
        }
      } catch (err) {
        set({
          noticeBanner: {
            tone: "warn",
            text: `Failed to open associated file: ${err instanceof Error ? err.message : String(err)}`,
          },
        });
      }
    };

    const unlistenMods = await listenTauriEvent<{ modsDir?: string }>(
      "hearth://mods-changed",
      () => {
        void get()
          .rebuildRegistryFromStorage()
          .then(() => {
            set({
              noticeBanner: {
                tone: "info",
                text: "Mods folder updated — packs reloaded.",
              },
            });
          });
      },
    );

    const unlistenFiles = await listenTauriEvent<unknown>(
      "hearth://file-opened",
      () => {
        void processOpenedFiles();
      },
    );

    await processOpenedFiles();

    return () => {
      unlistenMods();
      unlistenFiles();
    };
  },

  openModsFolder: async () => {
    try {
      const dir = await openNativeModsDirectory();
      if (dir) {
        set({ nativeModsDir: dir });
      }
    } catch (err) {
      set({
        noticeBanner: {
          tone: "warn",
          text: `Could not open mods folder: ${err instanceof Error ? err.message : String(err)}`,
        },
      });
    }
  },

  refreshStorageLists: async () => {
    const { storage } = get();
    const [saveSlots, storedPacks] = await Promise.all([
      storage.listSaves(),
      storage.listStoredPacks(),
    ]);
    set({ saveSlots, storedPacks });
  },

  rebuildRegistryFromStorage: async () => {
    const { storage, corePack, qjs, loadedPackIds } = get();
    if (!corePack || !qjs) return;

    const storedPacks = await storage.listStoredPacks();
    const enabledPacks: LoadedPack[] = [];
    const loadErrors: ValidationDiagnostic[] = [];

    for (const rec of storedPacks) {
      if (!rec.enabled) continue;
      try {
        const bytes = new Uint8Array(rec.zipBytes.byteLength);
        bytes.set(rec.zipBytes);
        const loaded = await loadPackFromZip(bytes, "imported");
        enabledPacks.push(loaded);
      } catch (err) {
        loadErrors.push({
          severity: "error",
          packId: rec.id,
          message: `Failed to load stored pack archive: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }

    const allPacks = [corePack, ...enabledPacks];
    const { registry, diagnostics } = buildContentRegistry(allPacks);

    // Clear scripts from any previously loaded pack before registering current active set
    for (const oldId of loadedPackIds) {
      qjs.clearPackScripts(oldId);
    }

    const mergedAssets = new Map<string, Uint8Array>();
    const nextPackIds: string[] = [];
    for (const pack of allPacks) {
      qjs.registerPackScripts(pack.manifest.id, pack.scripts);
      nextPackIds.push(pack.manifest.id);
      for (const [assetPath, assetBytes] of pack.assets.entries()) {
        mergedAssets.set(assetPath, assetBytes);
      }
    }

    set({
      registry,
      packAssets: mergedAssets,
      storedPacks,
      loadedPackIds: nextPackIds,
      packDiagnostics: [...loadErrors, ...diagnostics],
    });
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
  setSaveModalOpen: (open) => {
    playCue("ui_click");
    if (open) void get().refreshStorageLists();
    set({ saveModalOpen: open });
  },
  setModModalOpen: (open) => {
    playCue("ui_click");
    if (open) void get().refreshStorageLists();
    set({ modModalOpen: open });
  },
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

    if (pause?.kind === "scene" || pause?.kind === "crisis") {
      void get().saveToSlot("auto_event", "Pre-Event Safety Auto-Save", "auto_event");
    } else if (pause?.kind === "week_end") {
      void get().saveToSlot("auto_weekly", "Weekly Auto-Save", "auto_weekly");
    }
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

    if (pause?.kind === "week_end") {
      void get().saveToSlot("auto_weekly", "Weekly Auto-Save", "auto_weekly");
    } else if (pause?.kind === "scene" || pause?.kind === "crisis") {
      void get().saveToSlot("auto_event", "Pre-Event Safety Auto-Save", "auto_event");
    }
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
    if (pause?.kind === "week_end") {
      void get().saveToSlot("auto_weekly", "Weekly Auto-Save", "auto_weekly");
    }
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
    void get().saveToSlot("auto_event", "Pre-Event Safety Auto-Save", "auto_event");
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
    const { world, registry, qjs, pendingEnding, chronicle, storage } = get();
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
      void storage.writeChronicle(nextChronicle);
      void get().saveToSlot("auto_weekly", "Post-Graduation Auto-Save", "auto_weekly");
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

  // ---------- Milestone 3: Persistence, Portable Saves & Mod Manager ----------

  saveToSlot: async (slotId, label, kind = "manual") => {
    const { world, registry, storage, chronicle } = get();
    if (!world || !registry) return;
    const resolvedLabel =
      label?.trim() ||
      (kind === "auto_weekly"
        ? "Weekly Auto-Save"
        : kind === "auto_event"
          ? "Pre-Event Safety Auto-Save"
          : `${world.player.name} — Day ${world.absoluteDay}`);
    const envelope = createSaveEnvelope(
      world,
      registry.packRefs,
      slotId,
      resolvedLabel,
      "0.3.0",
      new Date().toISOString(),
    );
    await storage.writeSave(envelope, kind);
    await storage.writeChronicle(chronicle);
    const saveSlots = await storage.listSaves();
    set({
      saveSlots,
      ...(kind === "manual"
        ? {
            noticeBanner: {
              tone: "good",
              text: `Saved "${resolvedLabel}" to ${slotId}.`,
            },
          }
        : {}),
    });
    if (kind === "manual") playCue("success_bell");
  },

  deleteSaveSlot: async (slotId) => {
    const { storage } = get();
    await storage.deleteSave(slotId);
    const saveSlots = await storage.listSaves();
    playCue("ui_click");
    set({ saveSlots });
  },

  exportSaveSlot: async (slotId) => {
    const { storage, world, registry, chronicle } = get();
    let envelope: SaveEnvelope | null = null;
    if (slotId) {
      envelope = await storage.readSave(slotId);
    } else if (world && registry) {
      envelope = createSaveEnvelope(
        world,
        registry.packRefs,
        "export",
        `${world.player.name} — Day ${world.absoluteDay}`,
        "0.3.0",
      );
    }
    if (!envelope) {
      set({
        noticeBanner: { tone: "warn", text: "No save data available to export." },
      });
      return;
    }
    const { filename, json } = exportPortableSave(envelope, chronicle);
    if (isTauriRuntime()) {
      const savedPath = await nativeExportTextFile(filename, json);
      if (!savedPath) return;
      playCue("coin_chime");
      set({
        noticeBanner: { tone: "good", text: `Exported portable save to ${savedPath}` },
      });
      return;
    }
    downloadTextFile(filename, json, "application/json");
    playCue("coin_chime");
    set({
      noticeBanner: { tone: "good", text: `Exported portable save: ${filename}` },
    });
  },

  requestLoadSaveSlot: async (slotId) => {
    const { storage, registry, storedPacks } = get();
    if (!registry) return;
    const envelope = await storage.readSave(slotId);
    if (!envelope) {
      set({ noticeBanner: { tone: "warn", text: "Save slot not found." } });
      return;
    }
    const report = inspectSavePackCompatibility(
      envelope,
      registry.packRefs,
      storedPacks,
      registry,
    );
    if (!report.compatible) {
      playCue("gentle_fail");
      set({ pendingLoadCompat: { envelope, report } });
      return;
    }
    await commitLoadedWorld(envelope, undefined, get, set);
  },

  requestImportPortableSave: async (rawJson) => {
    const { registry, storedPacks } = get();
    if (!registry) return;
    try {
      const { envelope, chronicle } = parseAndMigratePortableSave(rawJson);
      const report = inspectSavePackCompatibility(
        envelope,
        registry.packRefs,
        storedPacks,
        registry,
      );
      if (!report.compatible) {
        playCue("gentle_fail");
        set({ pendingLoadCompat: { envelope, chronicle, report } });
        return;
      }
      await commitLoadedWorld(envelope, chronicle, get, set);
    } catch (err) {
      playCue("gentle_fail");
      set({
        noticeBanner: {
          tone: "warn",
          text: err instanceof Error ? err.message : String(err),
        },
      });
    }
  },

  resolvePendingLoad: async (mode) => {
    const { pendingLoadCompat, storage } = get();
    if (!pendingLoadCompat) return;
    if (mode === "cancel") {
      set({ pendingLoadCompat: null });
      return;
    }
    if (mode === "reenable_and_load") {
      for (const item of pendingLoadCompat.report.disabledPacks) {
        await storage.updatePackMeta(item.stored.id, { enabled: true });
      }
      await get().rebuildRegistryFromStorage();
      const { registry, storedPacks } = get();
      if (!registry) return;
      const recheck = inspectSavePackCompatibility(
        pendingLoadCompat.envelope,
        registry.packRefs,
        storedPacks,
        registry,
      );
      if (!recheck.compatible) {
        set({
          pendingLoadCompat: { ...pendingLoadCompat, report: recheck },
          noticeBanner: {
            tone: "warn",
            text: "Some required packs are still missing or mismatched.",
          },
        });
        return;
      }
      await commitLoadedWorld(
        pendingLoadCompat.envelope,
        pendingLoadCompat.chronicle,
        get,
        set,
      );
      return;
    }

    // Safe fallback mode
    const { registry } = get();
    if (!registry) return;
    const { world: safeWorld, warnings } = applySafeFallbackToWorld(
      pendingLoadCompat.envelope.world,
      registry,
    );
    await commitLoadedWorld(
      { ...pendingLoadCompat.envelope, world: safeWorld },
      pendingLoadCompat.chronicle,
      get,
      set,
      warnings,
    );
  },

  stagePackZipImport: async (zipBytes) => {
    const { corePack, storedPacks, qjs } = get();
    if (!corePack || !qjs) return;
    try {
      const cleanBytes = new Uint8Array(zipBytes.byteLength);
      cleanBytes.set(zipBytes);
      const pack = await loadPackFromZip(cleanBytes, "imported");
      if (pack.manifest.id === "core") {
        throw new Error("Cannot overwrite built-in 'core' pack via archive import.");
      }

      // Dry-run validate JS scripts in QuickJS sandbox
      const scriptChecks: PendingScriptCheck[] = [];
      for (const [file, code] of pack.scripts.entries()) {
        const res = qjs.dryRunValidateScript(code, file, pack.scripts);
        scriptChecks.push({ file, ok: res.ok, exports: res.exports, error: res.error });
      }

      // Dry-run registry merge against core + currently enabled other packs
      const otherEnabled: LoadedPack[] = [];
      for (const rec of storedPacks) {
        if (!rec.enabled || rec.id === pack.manifest.id) continue;
        try {
          const b = new Uint8Array(rec.zipBytes.byteLength);
          b.set(rec.zipBytes);
          otherEnabled.push(await loadPackFromZip(b, "imported"));
        } catch {
          // Ignore broken unrelated pack during preview
        }
      }
      const { diagnostics } = buildContentRegistry([corePack, ...otherEnabled, pack]);
      const packOnlyDiagnostics = diagnostics.filter(
        (d) => d.packId === pack.manifest.id || pack.diagnostics.includes(d),
      );
      const hasErrors =
        packOnlyDiagnostics.some((d) => d.severity === "error") ||
        scriptChecks.some((c) => !c.ok);

      playCue(hasErrors ? "gentle_fail" : "page_turn");
      set({
        modModalOpen: true,
        pendingPackImport: {
          pack,
          zipBytes: cleanBytes,
          diagnostics: packOnlyDiagnostics,
          scriptChecks,
          hasErrors,
        },
      });
    } catch (err) {
      playCue("gentle_fail");
      set({
        noticeBanner: {
          tone: "warn",
          text: `Mod import failed: ${err instanceof Error ? err.message : String(err)}`,
        },
      });
    }
  },

  installSampleExpansionPack: async () => {
    const bytes = createSampleRunecraftSimpack();
    await get().stagePackZipImport(bytes);
  },

  downloadSampleExpansionPack: () => {
    const bytes = createSampleRunecraftSimpack();
    if (isTauriRuntime()) {
      void nativeExportBinaryFile("sample_runecraft.simpack", bytes).then((savedPath) => {
        if (!savedPath) return;
        playCue("coin_chime");
        set({
          noticeBanner: { tone: "good", text: `Exported sample pack to ${savedPath}` },
        });
      });
      return;
    }
    downloadBinaryFile("sample_runecraft.simpack", bytes, "application/zip");
    playCue("coin_chime");
  },

  cancelPackImport: () => set({ pendingPackImport: null }),

  confirmPackImport: async (enableImmediately, ackWarnings = []) => {
    const { pendingPackImport, storage, storedPacks } = get();
    if (!pendingPackImport) return;
    const { pack, zipBytes, hasErrors } = pendingPackImport;
    if (enableImmediately && hasErrors) {
      playCue("gentle_fail");
      return;
    }

    const existing = storedPacks.find((p) => p.id === pack.manifest.id);
    const mergedAck = [...new Set([...pack.manifest.contentWarnings, ...ackWarnings])];

    if (existing?.storageKind === "folder") {
      await storage.updatePackMeta(existing.id, {
        enabled: enableImmediately,
        acknowledgedWarnings: mergedAck,
      });
    } else {
      const record: StoredPackRecord = {
        id: pack.manifest.id,
        name: pack.manifest.name,
        version: pack.manifest.version,
        author: pack.manifest.author,
        description: pack.manifest.description,
        license: pack.manifest.license,
        sha256: pack.sha256,
        packType: pack.manifest.packType,
        enabled: enableImmediately,
        loadOrder: existing?.loadOrder ?? storedPacks.length + 1,
        contentWarnings: [...pack.manifest.contentWarnings],
        overrides: [...pack.manifest.overrides],
        zipBytes,
        installedAtIso: new Date().toISOString(),
        acknowledgedWarnings: mergedAck,
      };
      await storage.storePack(record);
    }

    await get().rebuildRegistryFromStorage();
    playCue(enableImmediately ? "level_up" : "ui_click");
    set({
      pendingPackImport: null,
      noticeBanner: {
        tone: "good",
        text: enableImmediately
          ? `Installed and enabled "${pack.manifest.name}" (${pack.manifest.version}).`
          : `Installed "${pack.manifest.name}" (disabled).`,
      },
    });
  },

  toggleStoredPackEnabled: async (packId) => {
    const { storage, storedPacks } = get();
    const rec = storedPacks.find((p) => p.id === packId);
    if (!rec) return;

    if (!rec.enabled && rec.storageKind === "folder") {
      const sensitive = rec.contentWarnings.filter(
        (w) => w.startsWith("cw:") || w.startsWith("adult-"),
      );
      const needsAck = sensitive.some((w) => !rec.acknowledgedWarnings.includes(w));
      if (needsAck) {
        await get().stagePackZipImport(rec.zipBytes);
        return;
      }
    }

    await storage.updatePackMeta(packId, { enabled: !rec.enabled });
    await get().rebuildRegistryFromStorage();
    playCue("ui_click");
    set({
      noticeBanner: {
        tone: "info",
        text: `${!rec.enabled ? "Enabled" : "Disabled"} pack "${rec.name}".`,
      },
    });
  },

  removeStoredPack: async (packId) => {
    const { storage, storedPacks } = get();
    const rec = storedPacks.find((p) => p.id === packId);
    await storage.removePack(packId);
    await get().rebuildRegistryFromStorage();
    playCue("ui_click");
    set({
      noticeBanner: {
        tone: "info",
        text: `Uninstalled pack "${rec?.name ?? packId}".`,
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
