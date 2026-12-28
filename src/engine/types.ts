export const BASE_ATTRIBUTE_IDS = [
  "str",
  "agi",
  "vit",
  "int",
  "arc",
  "cha",
  "dis",
] as const;

export type BaseAttributeId = (typeof BASE_ATTRIBUTE_IDS)[number];

export const CORE_SKILL_IDS = [
  "martial",
  "spellcraft",
  "alchemy",
  "crafting",
  "survival",
  "subterfuge",
  "scholarship",
  "etiquette",
  "performance",
  "commerce",
  "domestic",
  "healing",
  "intimacy",
] as const;

export type CoreSkillId = (typeof CORE_SKILL_IDS)[number];
export type SkillId = CoreSkillId | (string & {});

export const CONDITION_IDS = [
  "health",
  "exhaustion",
  "stress",
  "mood",
] as const;

export type ConditionId = (typeof CONDITION_IDS)[number];

export const RELATIONSHIP_AXES = ["trust", "affection", "desire"] as const;
export type RelationshipAxis = (typeof RELATIONSHIP_AXES)[number];

export type RomancePreference =
  | "monogamous"
  | "monogamous_or_trusted_poly"
  | "poly_friendly";

export type WillingnessBand =
  | "enthusiastic"
  | "willing"
  | "reluctant"
  | "refused";

export type SkillCheckOutcome =
  | "critical_success"
  | "success"
  | "partial"
  | "failure";

export type SupervisionMode = "player" | "assistant" | "unsupervised";

export interface PronounSet {
  subject: string;
  object: string;
  possessive: string;
  reflexive: string;
  pluralVerb: boolean;
}

export interface PlayerState {
  name: string;
  sanctuaryName: string;
  pronouns: PronounSet;
  anatomyTags: string[];
  raceId: string;
  originId: string;
  traits: string[];
  attributes: Record<BaseAttributeId, number>;
  skills: Record<SkillId, number>;
  perks: string[];
  renown: number;
  gold: number;
  skillPoints: number;
  mentorship: number;
}

export interface TraineeState {
  characterId: string;
  attributes: Record<BaseAttributeId, number>;
  startingAttributes: Record<BaseAttributeId, number>;
  skills: Record<SkillId, number>;
  startingSkills: Record<SkillId, number>;
  conditions: Record<ConditionId, number>;
  relationships: Record<RelationshipAxis, number>;
  customStats: Record<string, number>;
  bonusCaps: Record<string, number>;
  completedMilestones: string[];
  consecutiveHighStressDays: number;
  refusalsThisWeek: Record<string, number>;
  dailyIntimateRefusalBonusUsed: boolean;
  warnedConditionsThisWeek: Partial<Record<ConditionId, boolean>>;
}

export interface BlockAssignment {
  activityId: string;
  supervision: SupervisionMode;
  playerSelfActivityId?: string;
}

export interface DayPlan {
  dayBlocks: BlockAssignment[];
  nightBlocks: BlockAssignment[];
}

export interface WeeklySchedule {
  days: [DayPlan, DayPlan, DayPlan, DayPlan, DayPlan, DayPlan, DayPlan];
}

export type ScheduleTemplateScope = "day" | "night" | "week";

export interface ScheduleTemplate {
  id: string;
  name: string;
  scope: ScheduleTemplateScope;
  dayBlocks?: BlockAssignment[];
  nightBlocks?: BlockAssignment[];
  days?: [DayPlan, DayPlan, DayPlan, DayPlan, DayPlan, DayPlan, DayPlan];
}

export interface ScheduleCursor {
  dayOfWeek: number; // 0 = Mon .. 6 = Sun
  phase: "day" | "night" | "sleep" | "wrap_up";
  blockIndex: number;
  hoursElapsedInPhase: number;
  nightPausedHandled: boolean;
}

export interface PersistedNpcRecord {
  characterId: string;
  name: string;
  species: string;
  endingId: string;
  endingTier: EndingTier;
  finalAttributes: Record<BaseAttributeId, number>;
  finalSkills: Record<SkillId, number>;
  relationships: Record<RelationshipAxis, number>;
  perks: string[];
  postRunStatus: "assistant_available" | "visiting" | "relocated" | "departed";
  romanceActive: boolean;
  romancePreference: RomancePreference;
  weeklyWageGold: number;
  meta?: Record<string, unknown>;
}

export type PauseReason =
  | { kind: "scene"; sceneId: string }
  | { kind: "refusal"; activityId: string; reasonCode: string; line: string }
  | { kind: "condition_warning"; condition: ConditionId; value: number }
  | { kind: "night_pause" }
  | { kind: "week_end" }
  | { kind: "milestone"; milestoneId: string }
  | { kind: "graduation_ready" }
  | { kind: "crisis"; crisisType: "collapse" | "burnout" | "medical" };

export interface LogEntry {
  day: number;
  phase: "day" | "night" | "sleep" | "wrap_up" | "scene" | "system";
  category:
    | "activity"
    | "refusal"
    | "economy"
    | "condition"
    | "scene"
    | "hook"
    | "milestone"
    | "ending";
  message: string;
  activityId?: string;
  deltas?: Partial<StateDeltas>;
}

export interface ActiveSceneState {
  sceneId: string;
  nodeId: string;
  speaker?: string;
  portrait?: string;
  cg?: string;
  sfxCues: string[];
}

export interface RunState {
  trainee: TraineeState;
  startDay: number;
  activeAssistantId: string | null;
  schedule: WeeklySchedule;
  cursor: ScheduleCursor;
  pendingSceneQueue: string[];
  activeScene: ActiveSceneState | null;
  pauseReason: PauseReason | null;
  rngState: number;
  log: LogEntry[];
  weekStartHookRanForDay?: number;
  graduationTriggered?: {
    endingId: string;
    triggerKind: EndingTriggerKind;
  };
  pendingEndingResult?: {
    endingId: string;
    rewardGold: number;
    rewardSkillPts: number;
    rewardRenown: number;
  };
}

export interface WorldState {
  absoluteDay: number;
  yearPC: number;
  player: PlayerState;
  sanctuaryUpgrades: Record<string, number>;
  flags: string[];
  completedQuests: string[];
  inventory: Record<string, number>;
  savedTemplates: ScheduleTemplate[];
  npcs: Record<string, PersistedNpcRecord>;
  tightPurse: boolean;
  contentSettings: {
    enabledWarnings: string[];
    showExactOdds: boolean;
    pauseEveryNight: boolean;
  };
  run: RunState | null;
}

export interface PackRef {
  id: string;
  version: string;
  sha256: string;
  enabled: boolean;
  source: "builtin" | "imported";
  contentWarnings: string[];
}

export interface SaveEnvelope {
  schemaVersion: 1;
  appVersion: string;
  savedAtIso: string;
  slotId: string;
  label: string;
  requiredPacks: PackRef[];
  world: WorldState;
}

export interface ChronicleEndingEntry {
  characterId: string;
  endingId: string;
  title: string;
  tier: EndingTier;
  unlockedAtIso: string;
  runDayCount: number;
  flags: string[];
}

export interface ChronicleState {
  schemaVersion: 1;
  unlockedEndings: Record<string, ChronicleEndingEntry>;
  unlockedCgs: string[];
  totalRunsCompleted: number;
}

// ---------- Declarative Pack Entity Definitions ----------

export interface PackDependency {
  id: string;
  version: string;
}

export interface ManifestEntryPoints {
  tuning?: string;
  skills?: string[];
  races?: string[];
  origins?: string[];
  traits?: string[];
  perks?: string[];
  activities?: string[];
  items?: string[];
  assistants?: string[];
  characters?: string[];
  endings?: string[];
  scenes?: string[];
  scripts?: string[];
}

export interface ManifestDef {
  id: string;
  name: string;
  version: string;
  apiVersion: string;
  author: string;
  description: string;
  packType: "core" | "global" | "character" | "hybrid";
  license: string;
  dependencies: PackDependency[];
  overrides: string[];
  contentWarnings: string[];
  contentRating: "sfw" | "suggestive" | "adult";
  entryPoints: ManifestEntryPoints;
}

export interface TuningConfig {
  startYearPC: number;
  daysPerMonth: number;
  monthsPerSeason: number;
  seasonsPerYear: number;
  dayHours: number;
  nightHours: number;
  hardMaxCap: number;
  defaultBaseCap: number;
  baseWeeklyUpkeepGold: number;
  kitchenUpkeepByTier: [number, number, number, number];
  upgradeCosts: [number, number, number];
  defaultMinIntimateTrust: number;
  defaultMinIntimateDesire: number;
  skillCheckSteepness: number;
  exhaustionWarningThreshold: number;
  exhaustionCollapseThreshold: number;
  stressWarningThreshold: number;
  stressBurnoutThreshold: number;
  healthWarningThreshold: number;
  healthEmergencyThreshold: number;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  parentAttributes: {
    primary: BaseAttributeId[];
    secondary?: BaseAttributeId[];
  };
  capGroup?: string;
  defaultCap: number;
}

export interface RaceDef {
  id: string;
  name: string;
  description: string;
  attributeOffsets: Partial<Record<BaseAttributeId, number>>;
  flavorPerk: string;
}

export interface OriginDef {
  id: string;
  name: string;
  description: string;
  startingGold: number;
  startingRenown: number;
  startingPerks: string[];
  statOffsets: Record<string, number>;
}

export interface TraitDef {
  id: string;
  name: string;
  description: string;
  kind: "positive" | "quirk";
  skillPointBonus?: number;
  trustGainBonus?: number;
  nightExhaustionMult?: number;
  moodBonus?: number;
  tagGainMultipliers?: Record<string, number>;
}

export interface PerkDef {
  id: string;
  name: string;
  branch: "martial" | "arcana" | "arts_commerce" | "hearth" | "bonds";
  costSp: number;
  requiresPerks: string[];
  description: string;
  capBonuses?: Record<string, number>;
  tagGainMultipliers?: Record<string, number>;
  jobPayMultiplier?: number;
}

export interface PredicateComparison {
  gte?: number;
  lte?: number;
  gt?: number;
  lt?: number;
  eq?: number;
}

export interface Predicate {
  allOf?: Predicate[];
  anyOf?: Predicate[];
  not?: Predicate;
  playerPerk?: string;
  assistantPerk?: string;
  origin?: string;
  questCompleted?: string;
  flag?: string;
  notFlag?: string;
  stat?: { actor?: "trainee" | "player"; id: string } & PredicateComparison;
  totalStatsGte?: number;
  relationship?: { axis: RelationshipAxis } & PredicateComparison;
  condition?: { id: ConditionId } & PredicateComparison;
  customStat?: { id: string } & PredicateComparison;
  renownGte?: number;
  goldGte?: number;
  dayGte?: number;
  dayLte?: number;
  hasItem?: string;
  anatomyTag?: string;
  upgradeTierGte?: { facility: string; tier: number };
  script?: string;
}

export interface StateDeltas {
  attributes?: Partial<Record<BaseAttributeId, number>>;
  skills?: Record<string, number>;
  conditions?: Partial<Record<ConditionId, number>>;
  relationships?: Partial<Record<RelationshipAxis, number>>;
  customStats?: Record<string, number>;
  bonusCaps?: Record<string, number>;
  gold?: number;
  renown?: number;
  skillPoints?: number;
  mentorship?: number;
  flags?: {
    set?: string[];
    clear?: string[];
  };
  milestones?: string[];
  completedQuests?: string[];
  items?: Record<string, number>;
}

export interface ActivityDef {
  id: string;
  name: string;
  category:
    | "training"
    | "study"
    | "job"
    | "outing"
    | "rest"
    | "bonding"
    | "intimate"
    | "expedition"
    | "player_self";
  slotEligibility: ("day" | "night")[];
  allowWeekends: boolean;
  hours: number;
  tags: string[];
  requires?: Predicate;
  minTrust?: number;
  minDesire?: number;
  luxury?: boolean;
  goldCost: number;
  goldReward: number;
  primaryJobStat?: {
    skill?: string;
    attribute?: BaseAttributeId;
  };
  effects: StateDeltas;
  triggerSceneId?: string;
  playerSelfOnly?: boolean;
  summary: string;
}

export interface ItemDef {
  id: string;
  name: string;
  category: "gift" | "reagent" | "gear" | "book";
  priceGold: number;
  tags: string[];
  effects: StateDeltas;
  description: string;
}

export interface AssistantDef {
  id: string;
  name: string;
  species: string;
  weeklyWageGold: number;
  perks: string[];
  stats: Record<string, number>;
  bio: string;
}

export interface CustomStatThreshold {
  at: number;
  label: string;
}

export interface CustomStatDef {
  id: string;
  label: string;
  min: number;
  max: number;
  initial: number;
  displayColor: string;
  invertBarMeaning?: boolean;
  description: string;
  thresholds?: CustomStatThreshold[];
}

export interface CharacterMilestoneDef {
  id: string;
  label: string;
}

export interface CharacterDef {
  id: string;
  packId: string;
  name: string;
  shortName: string;
  species: string;
  pronouns: PronounSet;
  tagline: string;
  unlock: {
    minRenown: number;
    requiresWarningAck: string[];
  };
  contentWarnings: string[];
  romancePreference: RomancePreference;
  startingStats: {
    attributes: Record<BaseAttributeId, number>;
    skills: Record<string, number>;
    conditions: Record<ConditionId, number>;
    relationships: Record<RelationshipAxis, number>;
  };
  baseCaps: Record<string, number>;
  customStats: CustomStatDef[];
  tagAffinities: Record<string, number>;
  consentProfile: {
    minIntimateTrust: number;
    minIntimateDesire: number;
    willingnessHook?: string;
    respectRefusalTrustBonus: number;
  };
  graduation: {
    minDay: number;
    requireFlag?: string;
    softDeadlineDay?: number;
    hardDeadlineDay?: number;
    milestones: CharacterMilestoneDef[];
  };
  introSceneId?: string;
  portraits: {
    default: string;
    expressions: Record<string, string>;
  };
  hooks?: {
    onWeekStart?: string;
    onActivityWillingness?: string;
    onActivityComplete?: string;
    onCustomStatTick?: string;
    onEndingEvaluate?: string;
    onGraduation?: string;
  };
  endings: string[];
}

export type EndingTier =
  | "unique_best"
  | "unique_good"
  | "specialized"
  | "generic_good"
  | "neutral"
  | "bad_ending";

export type EndingTriggerKind =
  | "graduation"
  | "climax"
  | "deadline"
  | "crisis";

export interface EndingDef {
  id: string;
  title: string;
  priority: number;
  specificTieBreakWeight?: number;
  endingGroup: "graduation" | "crisis_only" | "any";
  tier: EndingTier;
  characterOnly?: string;
  conditions: Predicate;
  scene: string;
  postRun: {
    npcStatus: "assistant_available" | "visiting" | "relocated" | "departed";
    romanceActive: boolean;
    unlockPortrait?: string;
    wageOverrideGold?: number;
  };
}

export interface SkillCheckSpec {
  actor: "trainee" | "player";
  attributes: Partial<Record<BaseAttributeId, number>>;
  skills: Record<string, number>;
  difficulty: number;
  allowPartial: boolean;
  assistantHelps?: boolean;
  itemBonusId?: string;
  itemBonusValue?: number;
}

export interface SceneChoiceOption {
  label: string;
  when?: Predicate;
  next: string;
  hint?: string;
  lockedReason?: string;
  cost?: {
    gold?: number;
    item?: string;
  };
}

export type SceneNodeDef =
  | {
      type: "narrative";
      speaker?: string;
      portrait?: string;
      cg?: string;
      sfx?: string;
      text: string;
      next: string;
    }
  | {
      type: "choice";
      prompt: string;
      options: SceneChoiceOption[];
    }
  | {
      type: "skill_check";
      check: SkillCheckSpec;
      outcomes: {
        critical_success: string;
        success: string;
        partial?: string;
        failure: string;
      };
    }
  | {
      type: "branch";
      cases: Array<{ when: Predicate; next: string }>;
      default: string;
    }
  | {
      type: "effect";
      deltas: StateDeltas;
      next: string;
    }
  | {
      type: "set_portrait";
      expression: string;
      actor?: string;
      next: string;
    }
  | {
      type: "play_sfx";
      cue: string;
      next: string;
    }
  | {
      type: "call_script";
      script: string;
      args?: Record<string, unknown>;
      branchMap?: Record<string, string>;
      next: string;
    }
  | {
      type: "end_scene";
      returnAction?: string;
      triggerEndingId?: string;
    };

export interface SceneGraphDef {
  id: string;
  packId: string;
  title: string;
  trigger?: {
    character?: string;
    customStatGte?: { id: string; value: number };
    onceFlag?: string;
  };
  start: string;
  nodes: Record<string, SceneNodeDef>;
}

// ---------- Hooks & Content Registry ----------

export interface HookResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
  timedOut?: boolean;
  outOfMemory?: boolean;
}

export interface WillingnessHookReturn {
  allow?: boolean;
  willingnessOffset?: number;
  reasonCode?: string;
  line?: string;
}

export interface WeekStartHookReturn {
  deltas?: Partial<StateDeltas>;
  queueSceneIds?: string[];
  logMessages?: string[];
}

export interface ActivityCompleteHookReturn {
  deltas?: Partial<StateDeltas>;
  queueSceneIds?: string[];
  logMessages?: string[];
}

export interface CustomStatTickHookReturn {
  customStatDeltas?: Record<string, number>;
  queueSceneIds?: string[];
  warnings?: string[];
}

export interface SceneConditionHookReturn {
  pass: boolean;
  branchKey?: string;
  deltas?: Partial<StateDeltas>;
}

export interface EndingEvaluateHookReturn {
  bonusFlags?: string[];
  blockEndingIds?: string[];
  unlockEndingIds?: string[];
}

export interface GraduationHookReturn {
  extraFlags?: string[];
  npcMeta?: Record<string, unknown>;
  logMessages?: string[];
}

export interface HookRunner {
  runHook<TResult>(
    packId: string,
    scriptRef: string,
    ctx: Record<string, unknown>,
    rngCallback?: () => number,
  ): HookResult<TResult>;
}

export interface ResolvedAssistant {
  id: string;
  name: string;
  species: string;
  weeklyWageGold: number;
  perks: string[];
  stats: Record<string, number>;
  source: "specialist" | "past_trainee";
  romanceActive?: boolean;
}

export interface ContentRegistry {
  tuning: TuningConfig;
  skills: Record<string, SkillDef>;
  races: Record<string, RaceDef>;
  origins: Record<string, OriginDef>;
  traits: Record<string, TraitDef>;
  perks: Record<string, PerkDef>;
  activities: Record<string, ActivityDef>;
  items: Record<string, ItemDef>;
  assistants: Record<string, AssistantDef>;
  characters: Record<string, CharacterDef>;
  endings: Record<string, EndingDef>;
  scenes: Record<string, SceneGraphDef>;
  packRefs: PackRef[];
  entityOwnerPack: Record<string, string>;
}

export interface ValidationDiagnostic {
  severity: "error" | "warning";
  packId: string;
  file?: string;
  path?: string;
  message: string;
}

export const FACILITY_CAP_GROUPS: Record<string, string[]> = {
  training_yard: ["str", "agi", "vit", "martial"],
  library: ["int", "arc", "scholarship"],
  workshop: ["alchemy", "crafting", "healing"],
  parlor: ["cha", "etiquette", "performance"],
};
