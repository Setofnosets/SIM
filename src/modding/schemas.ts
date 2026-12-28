import { z } from "zod";
import {
  BASE_ATTRIBUTE_IDS,
  type ContentRegistry,
  type ValidationDiagnostic,
} from "../engine/types.js";

const safeIdRegex = /^[a-zA-Z0-9._-]+$/;
const forbiddenKeys = new Set(["__proto__", "constructor", "prototype"]);

const finiteNumber = z.number().finite();

export const PronounSetSchema = z.object({
  subject: z.string().min(1),
  object: z.string().min(1),
  possessive: z.string().min(1),
  reflexive: z.string().min(1),
  pluralVerb: z.boolean(),
});

export const ManifestSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  version: z.string().min(1),
  apiVersion: z.string().default("1"),
  author: z.string().min(1),
  description: z.string().default(""),
  packType: z.enum(["core", "global", "character", "hybrid"]),
  license: z.string().default("MIT"),
  dependencies: z
    .array(
      z.object({
        id: z.string().min(1),
        version: z.string().min(1),
      }),
    )
    .default([]),
  overrides: z.array(z.string()).default([]),
  contentWarnings: z.array(z.string()).default([]),
  contentRating: z.enum(["sfw", "suggestive", "adult"]).default("adult"),
  entryPoints: z
    .object({
      tuning: z.string().optional(),
      skills: z.array(z.string()).optional(),
      races: z.array(z.string()).optional(),
      origins: z.array(z.string()).optional(),
      traits: z.array(z.string()).optional(),
      perks: z.array(z.string()).optional(),
      activities: z.array(z.string()).optional(),
      items: z.array(z.string()).optional(),
      assistants: z.array(z.string()).optional(),
      characters: z.array(z.string()).optional(),
      endings: z.array(z.string()).optional(),
      scenes: z.array(z.string()).optional(),
      scripts: z.array(z.string()).optional(),
    })
    .default({}),
});

export const TuningSchema = z.object({
  startYearPC: finiteNumber.default(22),
  daysPerMonth: finiteNumber.default(30),
  monthsPerSeason: finiteNumber.default(3),
  seasonsPerYear: finiteNumber.default(4),
  dayHours: finiteNumber.default(12),
  nightHours: finiteNumber.default(4),
  hardMaxCap: finiteNumber.default(200),
  defaultBaseCap: finiteNumber.default(100),
  baseWeeklyUpkeepGold: finiteNumber.default(18),
  kitchenUpkeepByTier: z
    .tuple([finiteNumber, finiteNumber, finiteNumber, finiteNumber])
    .default([18, 14, 11, 8]),
  upgradeCosts: z
    .tuple([finiteNumber, finiteNumber, finiteNumber])
    .default([150, 380, 800]),
  defaultMinIntimateTrust: finiteNumber.default(60),
  defaultMinIntimateDesire: finiteNumber.default(35),
  skillCheckSteepness: finiteNumber.default(0.085),
  exhaustionWarningThreshold: finiteNumber.default(80),
  exhaustionCollapseThreshold: finiteNumber.default(95),
  stressWarningThreshold: finiteNumber.default(80),
  stressBurnoutThreshold: finiteNumber.default(95),
  healthWarningThreshold: finiteNumber.default(25),
  healthEmergencyThreshold: finiteNumber.default(10),
});

export const TuningPartialSchema = TuningSchema.partial();

const ComparisonShape = {
  gte: finiteNumber.optional(),
  lte: finiteNumber.optional(),
  gt: finiteNumber.optional(),
  lt: finiteNumber.optional(),
  eq: finiteNumber.optional(),
};

export const PredicateSchema: z.ZodType<Record<string, unknown>> = z.lazy(() =>
  z.object({
    allOf: z.array(PredicateSchema).optional(),
    anyOf: z.array(PredicateSchema).optional(),
    not: PredicateSchema.optional(),
    playerPerk: z.string().optional(),
    assistantPerk: z.string().optional(),
    origin: z.string().optional(),
    questCompleted: z.string().optional(),
    flag: z.string().optional(),
    notFlag: z.string().optional(),
    stat: z
      .object({
        actor: z.enum(["trainee", "player"]).optional(),
        id: z.string(),
        ...ComparisonShape,
      })
      .optional(),
    totalStatsGte: finiteNumber.optional(),
    relationship: z
      .object({
        axis: z.enum(["trust", "affection", "desire"]),
        ...ComparisonShape,
      })
      .optional(),
    condition: z
      .object({
        id: z.enum(["health", "exhaustion", "stress", "mood"]),
        ...ComparisonShape,
      })
      .optional(),
    customStat: z
      .object({
        id: z.string(),
        ...ComparisonShape,
      })
      .optional(),
    renownGte: finiteNumber.optional(),
    goldGte: finiteNumber.optional(),
    dayGte: finiteNumber.optional(),
    dayLte: finiteNumber.optional(),
    hasItem: z.string().optional(),
    anatomyTag: z.string().optional(),
    upgradeTierGte: z
      .object({
        facility: z.string(),
        tier: finiteNumber,
      })
      .optional(),
    script: z.string().optional(),
  }),
);

export const StateDeltasSchema = z.object({
  attributes: z
    .object({
      str: finiteNumber.optional(),
      agi: finiteNumber.optional(),
      vit: finiteNumber.optional(),
      int: finiteNumber.optional(),
      arc: finiteNumber.optional(),
      cha: finiteNumber.optional(),
      dis: finiteNumber.optional(),
    })
    .optional(),
  skills: z.record(z.string(), finiteNumber).optional(),
  conditions: z
    .object({
      health: finiteNumber.optional(),
      exhaustion: finiteNumber.optional(),
      stress: finiteNumber.optional(),
      mood: finiteNumber.optional(),
    })
    .optional(),
  relationships: z
    .object({
      trust: finiteNumber.optional(),
      affection: finiteNumber.optional(),
      desire: finiteNumber.optional(),
    })
    .optional(),
  customStats: z.record(z.string(), finiteNumber).optional(),
  bonusCaps: z.record(z.string(), finiteNumber).optional(),
  gold: finiteNumber.optional(),
  renown: finiteNumber.optional(),
  skillPoints: finiteNumber.optional(),
  mentorship: finiteNumber.optional(),
  flags: z
    .object({
      set: z.array(z.string()).optional(),
      clear: z.array(z.string()).optional(),
    })
    .optional(),
  milestones: z.array(z.string()).optional(),
  completedQuests: z.array(z.string()).optional(),
  items: z.record(z.string(), finiteNumber).optional(),
});

export const SkillDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  description: z.string().default(""),
  parentAttributes: z.object({
    primary: z.array(z.enum(BASE_ATTRIBUTE_IDS)).min(1),
    secondary: z.array(z.enum(BASE_ATTRIBUTE_IDS)).optional(),
  }),
  capGroup: z.string().optional(),
  defaultCap: finiteNumber.default(100),
});

export const RaceDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  description: z.string().default(""),
  attributeOffsets: z.record(z.enum(BASE_ATTRIBUTE_IDS), finiteNumber).default({}),
  flavorPerk: z.string().default(""),
});

export const OriginDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  description: z.string().default(""),
  startingGold: finiteNumber.default(150),
  startingRenown: finiteNumber.default(10),
  startingPerks: z.array(z.string()).default([]),
  statOffsets: z.record(z.string(), finiteNumber).default({}),
});

export const TraitDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  description: z.string().default(""),
  kind: z.enum(["positive", "quirk"]).default("positive"),
  skillPointBonus: finiteNumber.optional(),
  trustGainBonus: finiteNumber.optional(),
  nightExhaustionMult: finiteNumber.optional(),
  moodBonus: finiteNumber.optional(),
  tagGainMultipliers: z.record(z.string(), finiteNumber).optional(),
});

export const PerkDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  branch: z.enum(["martial", "arcana", "arts_commerce", "hearth", "bonds"]),
  costSp: finiteNumber.default(2),
  requiresPerks: z.array(z.string()).default([]),
  description: z.string().default(""),
  capBonuses: z.record(z.string(), finiteNumber).optional(),
  tagGainMultipliers: z.record(z.string(), finiteNumber).optional(),
  jobPayMultiplier: finiteNumber.optional(),
});

export const ActivityDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  category: z.enum([
    "training",
    "study",
    "job",
    "outing",
    "rest",
    "bonding",
    "intimate",
    "expedition",
    "player_self",
  ]),
  slotEligibility: z.array(z.enum(["day", "night"])).min(1),
  allowWeekends: z.boolean().default(true),
  hours: finiteNumber.positive(),
  tags: z.array(z.string()).min(1),
  requires: PredicateSchema.optional(),
  minTrust: finiteNumber.optional(),
  minDesire: finiteNumber.optional(),
  luxury: z.boolean().optional(),
  goldCost: finiteNumber.default(0),
  goldReward: finiteNumber.default(0),
  primaryJobStat: z
    .object({
      skill: z.string().optional(),
      attribute: z.enum(BASE_ATTRIBUTE_IDS).optional(),
    })
    .optional(),
  effects: StateDeltasSchema.default({}),
  triggerSceneId: z.string().optional(),
  playerSelfOnly: z.boolean().optional(),
  summary: z.string().default(""),
});

export const ItemDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  category: z.enum(["gift", "reagent", "gear", "book"]),
  priceGold: finiteNumber.nonnegative(),
  tags: z.array(z.string()).default([]),
  effects: StateDeltasSchema.default({}),
  description: z.string().default(""),
});

export const AssistantDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  species: z.string().min(1),
  weeklyWageGold: finiteNumber.nonnegative(),
  perks: z.array(z.string()).default([]),
  stats: z.record(z.string(), finiteNumber).default({}),
  bio: z.string().default(""),
});

export const CharacterDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  name: z.string().min(1),
  shortName: z.string().min(1),
  species: z.string().min(1),
  pronouns: PronounSetSchema,
  tagline: z.string().default(""),
  unlock: z
    .object({
      minRenown: finiteNumber.default(0),
      requiresWarningAck: z.array(z.string()).default([]),
    })
    .default({ minRenown: 0, requiresWarningAck: [] }),
  contentWarnings: z.array(z.string()).default([]),
  romancePreference: z
    .enum(["monogamous", "monogamous_or_trusted_poly", "poly_friendly"])
    .default("monogamous"),
  startingStats: z.object({
    attributes: z.object({
      str: finiteNumber,
      agi: finiteNumber,
      vit: finiteNumber,
      int: finiteNumber,
      arc: finiteNumber,
      cha: finiteNumber,
      dis: finiteNumber,
    }),
    skills: z.record(z.string(), finiteNumber).default({}),
    conditions: z.object({
      health: finiteNumber,
      exhaustion: finiteNumber,
      stress: finiteNumber,
      mood: finiteNumber,
    }),
    relationships: z.object({
      trust: finiteNumber,
      affection: finiteNumber,
      desire: finiteNumber,
    }),
  }),
  baseCaps: z.record(z.string(), finiteNumber).default({ default: 100 }),
  customStats: z
    .array(
      z.object({
        id: z.string().regex(safeIdRegex),
        label: z.string().min(1),
        min: finiteNumber,
        max: finiteNumber,
        initial: finiteNumber,
        displayColor: z.string().default("#6366f1"),
        invertBarMeaning: z.boolean().optional(),
        description: z.string().default(""),
        thresholds: z
          .array(z.object({ at: finiteNumber, label: z.string() }))
          .optional(),
      }),
    )
    .default([]),
  tagAffinities: z.record(z.string(), finiteNumber).default({}),
  consentProfile: z
    .object({
      minIntimateTrust: finiteNumber.default(60),
      minIntimateDesire: finiteNumber.default(35),
      willingnessHook: z.string().optional(),
      respectRefusalTrustBonus: finiteNumber.default(1),
    })
    .default({
      minIntimateTrust: 60,
      minIntimateDesire: 35,
      respectRefusalTrustBonus: 1,
    }),
  graduation: z.object({
    minDay: finiteNumber.default(30),
    requireFlag: z.string().optional(),
    softDeadlineDay: finiteNumber.optional(),
    hardDeadlineDay: finiteNumber.optional(),
    milestones: z
      .array(z.object({ id: z.string(), label: z.string() }))
      .default([]),
  }),
  introSceneId: z.string().optional(),
  portraits: z
    .object({
      default: z.string().default(""),
      expressions: z.record(z.string(), z.string()).default({}),
    })
    .default({ default: "", expressions: {} }),
  hooks: z
    .object({
      onWeekStart: z.string().optional(),
      onActivityWillingness: z.string().optional(),
      onActivityComplete: z.string().optional(),
      onCustomStatTick: z.string().optional(),
      onEndingEvaluate: z.string().optional(),
      onGraduation: z.string().optional(),
    })
    .optional(),
  endings: z.array(z.string()).default([]),
});

export const EndingDefSchema = z.object({
  id: z.string().regex(safeIdRegex),
  title: z.string().min(1),
  priority: finiteNumber,
  specificTieBreakWeight: finiteNumber.optional(),
  endingGroup: z.enum(["graduation", "crisis_only", "any"]).default("graduation"),
  tier: z.enum([
    "unique_best",
    "unique_good",
    "specialized",
    "generic_good",
    "neutral",
    "bad_ending",
  ]),
  characterOnly: z.string().optional(),
  conditions: PredicateSchema.default({}),
  scene: z.string().min(1),
  postRun: z
    .object({
      npcStatus: z
        .enum(["assistant_available", "visiting", "relocated", "departed"])
        .default("visiting"),
      romanceActive: z.boolean().default(false),
      unlockPortrait: z.string().optional(),
      wageOverrideGold: finiteNumber.optional(),
    })
    .default({ npcStatus: "visiting", romanceActive: false }),
});

const SceneNodeSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("narrative"),
    speaker: z.string().optional(),
    portrait: z.string().optional(),
    cg: z.string().optional(),
    sfx: z.string().optional(),
    text: z.string(),
    next: z.string(),
  }),
  z.object({
    type: z.literal("choice"),
    prompt: z.string(),
    options: z
      .array(
        z.object({
          label: z.string(),
          when: PredicateSchema.optional(),
          next: z.string(),
          hint: z.string().optional(),
          lockedReason: z.string().optional(),
          cost: z
            .object({
              gold: finiteNumber.optional(),
              item: z.string().optional(),
            })
            .optional(),
        }),
      )
      .min(1),
  }),
  z.object({
    type: z.literal("skill_check"),
    check: z.object({
      actor: z.enum(["trainee", "player"]).default("trainee"),
      attributes: z.record(z.enum(BASE_ATTRIBUTE_IDS), finiteNumber).default({}),
      skills: z.record(z.string(), finiteNumber).default({}),
      difficulty: finiteNumber,
      allowPartial: z.boolean().default(true),
      assistantHelps: z.boolean().optional(),
      itemBonusId: z.string().optional(),
      itemBonusValue: finiteNumber.optional(),
    }),
    outcomes: z.object({
      critical_success: z.string(),
      success: z.string(),
      partial: z.string().optional(),
      failure: z.string(),
    }),
  }),
  z.object({
    type: z.literal("branch"),
    cases: z.array(
      z.object({
        when: PredicateSchema,
        next: z.string(),
      }),
    ),
    default: z.string(),
  }),
  z.object({
    type: z.literal("effect"),
    deltas: StateDeltasSchema,
    next: z.string(),
  }),
  z.object({
    type: z.literal("set_portrait"),
    expression: z.string(),
    actor: z.string().optional(),
    next: z.string(),
  }),
  z.object({
    type: z.literal("play_sfx"),
    cue: z.string(),
    next: z.string(),
  }),
  z.object({
    type: z.literal("call_script"),
    script: z.string(),
    args: z.record(z.string(), z.unknown()).optional(),
    branchMap: z.record(z.string(), z.string()).optional(),
    next: z.string(),
  }),
  z.object({
    type: z.literal("end_scene"),
    returnAction: z.string().optional(),
    triggerEndingId: z.string().optional(),
  }),
]);

export const SceneGraphSchema = z.object({
  id: z.string().regex(safeIdRegex),
  title: z.string().min(1),
  trigger: z
    .object({
      character: z.string().optional(),
      customStatGte: z
        .object({ id: z.string(), value: finiteNumber })
        .optional(),
      onceFlag: z.string().optional(),
    })
    .optional(),
  start: z.string().min(1),
  nodes: z.record(z.string(), SceneNodeSchema),
});

/**
 * Deeply strips forbidden prototype-pollution keys and rejects non-finite numbers
 * on arbitrary objects returned from sandboxed QuickJS scripts.
 */
export function sanitizeHookValue(input: unknown): unknown {
  if (input === null || input === undefined) return undefined;
  if (typeof input === "number") {
    return Number.isFinite(input) ? input : undefined;
  }
  if (typeof input === "string" || typeof input === "boolean") return input;
  if (Array.isArray(input)) {
    return input
      .map((item) => sanitizeHookValue(item))
      .filter((item) => item !== undefined);
  }
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (forbiddenKeys.has(k)) continue;
      const sanitized = sanitizeHookValue(v);
      if (sanitized !== undefined) {
        out[k] = sanitized;
      }
    }
    return out;
  }
  return undefined;
}

export const HookReturnSchemas = {
  onActivityWillingness: z.object({
    allow: z.boolean().optional(),
    willingnessOffset: finiteNumber.optional(),
    reasonCode: z.string().optional(),
    line: z.string().optional(),
  }),
  onWeekStart: z.object({
    deltas: StateDeltasSchema.optional(),
    queueSceneIds: z.array(z.string()).optional(),
    logMessages: z.array(z.string()).optional(),
  }),
  onActivityComplete: z.object({
    deltas: StateDeltasSchema.optional(),
    queueSceneIds: z.array(z.string()).optional(),
    logMessages: z.array(z.string()).optional(),
  }),
  onCustomStatTick: z.object({
    customStatDeltas: z.record(z.string(), finiteNumber).optional(),
    queueSceneIds: z.array(z.string()).optional(),
    warnings: z.array(z.string()).optional(),
  }),
  onSceneCondition: z.object({
    pass: z.boolean(),
    branchKey: z.string().optional(),
    deltas: StateDeltasSchema.optional(),
  }),
  onEndingEvaluate: z.object({
    bonusFlags: z.array(z.string()).optional(),
    blockEndingIds: z.array(z.string()).optional(),
    unlockEndingIds: z.array(z.string()).optional(),
  }),
  onGraduation: z.object({
    extraFlags: z.array(z.string()).optional(),
    npcMeta: z.record(z.string(), z.unknown()).optional(),
    logMessages: z.array(z.string()).optional(),
  }),
};

export function validateRegistryIntegrity(
  registry: ContentRegistry,
  packScripts: Record<string, Set<string>>,
): {
  valid: boolean;
  errors: ValidationDiagnostic[];
  warnings: ValidationDiagnostic[];
} {
  const errors: ValidationDiagnostic[] = [];
  const warnings: ValidationDiagnostic[] = [];

  const baseAttrSet = new Set<string>(BASE_ATTRIBUTE_IDS);

  // 1. Validate skill parentAttributes
  for (const skill of Object.values(registry.skills)) {
    const packId = registry.entityOwnerPack[skill.id] ?? "unknown";
    for (const p of [
      ...skill.parentAttributes.primary,
      ...(skill.parentAttributes.secondary ?? []),
    ]) {
      if (!baseAttrSet.has(p)) {
        errors.push({
          severity: "error",
          packId,
          path: `skills.${skill.id}.parentAttributes`,
          message: `Unknown parent attribute '${p}'.`,
        });
      }
    }
  }

  // 2. Validate scene graphs (start node + all next/outcome transitions)
  for (const scene of Object.values(registry.scenes)) {
    if (!scene.nodes[scene.start]) {
      errors.push({
        severity: "error",
        packId: scene.packId,
        path: `scenes.${scene.id}.start`,
        message: `Start node '${scene.start}' does not exist.`,
      });
    }
    for (const [nodeId, node] of Object.entries(scene.nodes)) {
      const checkNodeRef = (target: string | undefined, field: string) => {
        if (target && !scene.nodes[target]) {
          errors.push({
            severity: "error",
            packId: scene.packId,
            path: `scenes.${scene.id}.nodes.${nodeId}.${field}`,
            message: `Broken node link '${target}'.`,
          });
        }
      };

      switch (node.type) {
        case "narrative":
        case "effect":
        case "set_portrait":
        case "play_sfx":
          checkNodeRef(node.next, "next");
          break;
        case "call_script":
          checkNodeRef(node.next, "next");
          if (node.branchMap) {
            for (const [k, v] of Object.entries(node.branchMap)) {
              checkNodeRef(v, `branchMap.${k}`);
            }
          }
          break;
        case "choice":
          node.options.forEach((opt, i) =>
            checkNodeRef(opt.next, `options[${i}].next`),
          );
          break;
        case "skill_check":
          checkNodeRef(node.outcomes.critical_success, "outcomes.critical_success");
          checkNodeRef(node.outcomes.success, "outcomes.success");
          checkNodeRef(node.outcomes.partial, "outcomes.partial");
          checkNodeRef(node.outcomes.failure, "outcomes.failure");
          break;
        case "branch":
          node.cases.forEach((c, i) => checkNodeRef(c.next, `cases[${i}].next`));
          checkNodeRef(node.default, "default");
          break;
        case "end_scene":
          if (node.triggerEndingId && !registry.endings[node.triggerEndingId]) {
            errors.push({
              severity: "error",
              packId: scene.packId,
              path: `scenes.${scene.id}.nodes.${nodeId}.triggerEndingId`,
              message: `Unknown ending '${node.triggerEndingId}'.`,
            });
          }
          break;
      }
    }
  }

  // 3. Validate character references (endings, introSceneId, hooks)
  for (const ch of Object.values(registry.characters)) {
    if (ch.introSceneId && !registry.scenes[ch.introSceneId]) {
      errors.push({
        severity: "error",
        packId: ch.packId,
        path: `characters.${ch.id}.introSceneId`,
        message: `Missing intro scene '${ch.introSceneId}'.`,
      });
    }
    for (const endId of ch.endings) {
      if (!registry.endings[endId]) {
        errors.push({
          severity: "error",
          packId: ch.packId,
          path: `characters.${ch.id}.endings`,
          message: `Missing ending '${endId}'.`,
        });
      }
    }
    const checkHookRef = (ref: string | undefined, field: string) => {
      if (!ref) return;
      const filePart = ref.split("#")[0] ?? "";
      const scripts = packScripts[ch.packId];
      if (!scripts || !scripts.has(filePart)) {
        errors.push({
          severity: "error",
          packId: ch.packId,
          path: `characters.${ch.id}.${field}`,
          message: `Missing script file '${filePart}' referenced by '${ref}'.`,
        });
      }
    };
    checkHookRef(ch.consentProfile.willingnessHook, "consentProfile.willingnessHook");
    if (ch.hooks) {
      checkHookRef(ch.hooks.onWeekStart, "hooks.onWeekStart");
      checkHookRef(ch.hooks.onActivityWillingness, "hooks.onActivityWillingness");
      checkHookRef(ch.hooks.onActivityComplete, "hooks.onActivityComplete");
      checkHookRef(ch.hooks.onCustomStatTick, "hooks.onCustomStatTick");
      checkHookRef(ch.hooks.onEndingEvaluate, "hooks.onEndingEvaluate");
      checkHookRef(ch.hooks.onGraduation, "hooks.onGraduation");
    }
  }

  // 4. Validate endings reference existing scenes
  for (const ending of Object.values(registry.endings)) {
    const packId = registry.entityOwnerPack[ending.id] ?? "unknown";
    if (!registry.scenes[ending.scene]) {
      errors.push({
        severity: "error",
        packId,
        path: `endings.${ending.id}.scene`,
        message: `Ending scene '${ending.scene}' does not exist.`,
      });
    }
  }

  // 5. Validate activity triggerSceneId references
  for (const act of Object.values(registry.activities)) {
    const packId = registry.entityOwnerPack[act.id] ?? "unknown";
    if (act.triggerSceneId && !registry.scenes[act.triggerSceneId]) {
      errors.push({
        severity: "error",
        packId,
        path: `activities.${act.id}.triggerSceneId`,
        message: `Activity trigger scene '${act.triggerSceneId}' does not exist.`,
      });
    }
  }

  // 6. Validate perks referenced by origins & assistants exist
  for (const origin of Object.values(registry.origins)) {
    const packId = registry.entityOwnerPack[origin.id] ?? "unknown";
    for (const p of origin.startingPerks) {
      if (!registry.perks[p]) {
        warnings.push({
          severity: "warning",
          packId,
          path: `origins.${origin.id}.startingPerks`,
          message: `Perk '${p}' is not registered in any loaded pack.`,
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
