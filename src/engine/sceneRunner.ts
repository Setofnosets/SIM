import type {
  ContentRegistry,
  HookRunner,
  SceneConditionHookReturn,
  WorldState,
} from "./types.js";
import { getCalendarDate } from "./calendar.js";
import {
  buildHookSnapshot,
  evaluatePredicate,
  resolveAssistant,
} from "./predicates.js";
import { nextRng } from "./rng.js";
import { computeSkillCheckOdds, resolveSkillCheck, type SkillCheckOdds } from "./skillCheck.js";
import { applyDeltas } from "./stats.js";

export type TemplateRenderer = (
  template: string,
  context: Record<string, unknown>,
) => string;

export interface SceneChoicePresentation {
  index: number;
  label: string;
  hint?: string;
  available: boolean;
  lockedReason?: string;
  skillCheckPreview?: SkillCheckOdds;
}

export interface ScenePresentation {
  sceneId: string;
  title: string;
  nodeId: string;
  kind: "narrative" | "choice" | "ended";
  speaker?: string;
  portrait?: string;
  cg?: string;
  sfxCues: string[];
  renderedText: string;
  choices?: SceneChoicePresentation[];
  triggerEndingId?: string;
  lastSkillCheckOutcome?: {
    outcome: "critical_success" | "success" | "partial" | "failure";
    roll: number;
    odds: SkillCheckOdds;
  };
}

export type SceneAdvanceInput =
  | { kind: "continue" }
  | { kind: "choose"; optionIndex: number };

const defaultRenderer: TemplateRenderer = (tpl) => tpl;

export function buildSceneTemplateContext(
  world: WorldState,
  registry: ContentRegistry,
): Record<string, unknown> {
  const cal = getCalendarDate(world.absoluteDay, registry.tuning.startYearPC);
  const charDef = world.run
    ? registry.characters[world.run.trainee.characterId]
    : undefined;
  return {
    player: {
      name: world.player.name,
      pronouns: world.player.pronouns,
      anatomy: world.player.anatomyTags,
      raceId: world.player.raceId,
      originId: world.player.originId,
      renown: world.player.renown,
      gold: world.player.gold,
    },
    sanctuary: {
      name: world.player.sanctuaryName,
    },
    trainee: world.run
      ? {
          id: world.run.trainee.characterId,
          name: charDef?.name ?? world.run.trainee.characterId,
          shortName: charDef?.shortName ?? charDef?.name ?? "Trainee",
          pronouns: charDef?.pronouns ?? {
            subject: "they",
            object: "them",
            possessive: "their",
            reflexive: "themself",
            pluralVerb: true,
          },
          attributes: world.run.trainee.attributes,
          skills: world.run.trainee.skills,
          conditions: world.run.trainee.conditions,
          relationships: world.run.trainee.relationships,
          customStats: world.run.trainee.customStats,
        }
      : null,
    calendar: {
      day: cal.dayOfMonth,
      dayOfYear: cal.dayOfYear,
      month: cal.monthName,
      season: cal.season,
      year: cal.yearPC,
      weekday: cal.weekday,
    },
    flags: world.flags,
  };
}

function stepToInteractiveNode(
  world: WorldState,
  registry: ContentRegistry,
  hooks?: HookRunner,
  renderTemplate: TemplateRenderer = defaultRenderer,
  lastCheck?: ScenePresentation["lastSkillCheckOutcome"],
): ScenePresentation {
  const run = world.run;
  if (!run || !run.activeScene) {
    throw new Error("No active scene in RunState.");
  }
  const scene = registry.scenes[run.activeScene.sceneId];
  if (!scene) {
    throw new Error(`Scene not found: ${run.activeScene.sceneId}`);
  }
  const assistant = resolveAssistant(world, registry, run.activeAssistantId);
  let hops = 0;

  while (hops < 64) {
    hops += 1;
    const node = scene.nodes[run.activeScene.nodeId];
    if (!node) {
      throw new Error(
        `Node '${run.activeScene.nodeId}' not found in scene '${scene.id}'.`,
      );
    }

    switch (node.type) {
      case "effect": {
        applyDeltas(world, node.deltas, registry, assistant, "trainee");
        run.activeScene.nodeId = node.next;
        break;
      }
      case "set_portrait": {
        run.activeScene.portrait = node.expression;
        if (node.expression === "clear_cg") {
          run.activeScene.cg = undefined;
        }
        run.activeScene.nodeId = node.next;
        break;
      }
      case "play_sfx": {
        run.activeScene.sfxCues.push(node.cue);
        run.activeScene.nodeId = node.next;
        break;
      }
      case "branch": {
        const evalCtx = {
          world,
          registry,
          assistant,
          hooks,
          ownerPackId: scene.packId,
        };
        const matched = node.cases.find((c) =>
          evaluatePredicate(c.when, evalCtx),
        );
        run.activeScene.nodeId = matched ? matched.next : node.default;
        break;
      }
      case "skill_check": {
        const resolution = resolveSkillCheck(
          node.check,
          world,
          registry,
          assistant,
          run.rngState,
        );
        run.rngState = resolution.nextRngState;
        lastCheck = {
          outcome: resolution.outcome,
          roll: resolution.roll,
          odds: resolution.odds,
        };
        const nextNode =
          resolution.outcome === "critical_success"
            ? node.outcomes.critical_success
            : resolution.outcome === "success"
              ? node.outcomes.success
              : resolution.outcome === "partial"
                ? (node.outcomes.partial ?? node.outcomes.failure)
                : node.outcomes.failure;
        run.activeScene.nodeId = nextNode;
        break;
      }
      case "call_script": {
        let nextNode = node.next;
        if (hooks) {
          const res = hooks.runHook<SceneConditionHookReturn>(
            scene.packId,
            node.script,
            buildHookSnapshot(world, assistant, { args: node.args ?? {} }),
            () => {
              const r = nextRng(run.rngState);
              run.rngState = r.nextState;
              return r.value;
            },
          );
          if (res.ok && res.value) {
            if (res.value.deltas) {
              applyDeltas(world, res.value.deltas, registry, assistant, "trainee");
            }
            if (res.value.branchKey && node.branchMap?.[res.value.branchKey]) {
              nextNode = node.branchMap[res.value.branchKey]!;
            }
          }
        }
        run.activeScene.nodeId = nextNode;
        break;
      }
      case "narrative": {
        if (node.speaker !== undefined) run.activeScene.speaker = node.speaker;
        if (node.portrait !== undefined) run.activeScene.portrait = node.portrait;
        if (node.cg !== undefined) run.activeScene.cg = node.cg;
        if (node.sfx !== undefined) run.activeScene.sfxCues.push(node.sfx);
        const sfxCues = [...run.activeScene.sfxCues];
        run.activeScene.sfxCues = [];
        return {
          sceneId: scene.id,
          title: scene.title,
          nodeId: run.activeScene.nodeId,
          kind: "narrative",
          speaker: run.activeScene.speaker,
          portrait: run.activeScene.portrait,
          cg: run.activeScene.cg,
          sfxCues,
          renderedText: renderTemplate(
            node.text,
            buildSceneTemplateContext(world, registry),
          ).trim(),
          lastSkillCheckOutcome: lastCheck,
        };
      }
      case "choice": {
        const evalCtx = {
          world,
          registry,
          assistant,
          hooks,
          ownerPackId: scene.packId,
        };
        const choices: SceneChoicePresentation[] = node.options.map(
          (opt, index) => {
            const condOk = evaluatePredicate(opt.when, evalCtx);
            const goldOk =
              opt.cost?.gold === undefined ||
              world.player.gold >= opt.cost.gold;
            const itemOk =
              opt.cost?.item === undefined ||
              (world.inventory[opt.cost.item] ?? 0) > 0;
            const available = condOk && goldOk && itemOk;

            let skillCheckPreview: SkillCheckOdds | undefined;
            const targetNode = scene.nodes[opt.next];
            if (targetNode?.type === "skill_check") {
              skillCheckPreview = computeSkillCheckOdds(
                targetNode.check,
                world,
                registry,
                assistant,
              );
            }
            return {
              index,
              label: renderTemplate(
                opt.label,
                buildSceneTemplateContext(world, registry),
              ),
              hint: opt.hint,
              available,
              lockedReason: available
                ? undefined
                : opt.lockedReason ??
                  (!goldOk
                    ? `Requires ${opt.cost?.gold}g`
                    : !itemOk
                      ? `Requires item`
                      : "Requirement not met"),
              skillCheckPreview,
            };
          },
        );
        const sfxCues = [...run.activeScene.sfxCues];
        run.activeScene.sfxCues = [];
        return {
          sceneId: scene.id,
          title: scene.title,
          nodeId: run.activeScene.nodeId,
          kind: "choice",
          speaker: run.activeScene.speaker,
          portrait: run.activeScene.portrait,
          cg: run.activeScene.cg,
          sfxCues,
          renderedText: renderTemplate(
            node.prompt,
            buildSceneTemplateContext(world, registry),
          ),
          choices,
          lastSkillCheckOutcome: lastCheck,
        };
      }
      case "end_scene": {
        const sfxCues = [...run.activeScene.sfxCues];
        const endedSceneId = scene.id;
        const endedNodeId = run.activeScene.nodeId;
        const triggerEndingId = node.triggerEndingId;
        run.activeScene = null;
        if (run.pauseReason?.kind === "scene") {
          run.pauseReason = null;
        }
        return {
          sceneId: endedSceneId,
          title: scene.title,
          nodeId: endedNodeId,
          kind: "ended",
          sfxCues,
          renderedText: "",
          triggerEndingId,
          lastSkillCheckOutcome: lastCheck,
        };
      }
    }
  }

  throw new Error(
    `Scene '${scene.id}' exceeded 64 non-interactive transitions (possible loop).`,
  );
}

export function startScene(
  world: WorldState,
  sceneId: string,
  registry: ContentRegistry,
  hooks?: HookRunner,
  renderTemplate: TemplateRenderer = defaultRenderer,
): ScenePresentation {
  const run = world.run;
  if (!run) throw new Error("Cannot start scene without an active run.");
  const scene = registry.scenes[sceneId];
  if (!scene) throw new Error(`Scene not found: ${sceneId}`);

  run.activeScene = {
    sceneId: scene.id,
    nodeId: scene.start,
    sfxCues: [],
  };
  run.pauseReason = { kind: "scene", sceneId: scene.id };
  run.log.push({
    day: world.absoluteDay,
    phase: "scene",
    category: "scene",
    message: `Started scene: ${scene.title}`,
  });

  return stepToInteractiveNode(world, registry, hooks, renderTemplate);
}

/**
 * Re-hydrates the UI frame for an already-active scene loaded from a save,
 * without resetting nodeId or re-executing prior nodes.
 */
export function resumeScenePresentation(
  world: WorldState,
  registry: ContentRegistry,
  hooks?: HookRunner,
  renderTemplate: TemplateRenderer = defaultRenderer,
): ScenePresentation | null {
  const active = world.run?.activeScene;
  if (!active || !registry.scenes[active.sceneId]) {
    return null;
  }
  return stepToInteractiveNode(world, registry, hooks, renderTemplate);
}

export function advanceScene(
  world: WorldState,
  input: SceneAdvanceInput,
  registry: ContentRegistry,
  hooks?: HookRunner,
  renderTemplate: TemplateRenderer = defaultRenderer,
): ScenePresentation {
  const run = world.run;
  if (!run?.activeScene) {
    throw new Error("No active scene to advance.");
  }
  const scene = registry.scenes[run.activeScene.sceneId];
  if (!scene) throw new Error(`Scene not found: ${run.activeScene.sceneId}`);
  const node = scene.nodes[run.activeScene.nodeId];
  if (!node) throw new Error(`Node not found: ${run.activeScene.nodeId}`);

  if (node.type === "narrative") {
    run.activeScene.nodeId = node.next;
    return stepToInteractiveNode(world, registry, hooks, renderTemplate);
  }

  if (node.type === "choice") {
    if (input.kind !== "choose") {
      throw new Error("Choice node requires a choose input.");
    }
    const opt = node.options[input.optionIndex];
    if (!opt) {
      throw new Error(`Invalid choice option index: ${input.optionIndex}`);
    }
    const assistant = resolveAssistant(world, registry, run.activeAssistantId);
    const evalCtx = {
      world,
      registry,
      assistant,
      hooks,
      ownerPackId: scene.packId,
    };
    if (!evaluatePredicate(opt.when, evalCtx)) {
      throw new Error(`Choice option ${input.optionIndex} is locked.`);
    }
    if (opt.cost?.gold !== undefined) {
      if (world.player.gold < opt.cost.gold) {
        throw new Error(`Not enough gold for choice ${input.optionIndex}.`);
      }
      world.player.gold -= opt.cost.gold;
    }
    if (opt.cost?.item !== undefined) {
      if ((world.inventory[opt.cost.item] ?? 0) <= 0) {
        throw new Error(`Missing required item for choice ${input.optionIndex}.`);
      }
      world.inventory[opt.cost.item] = (world.inventory[opt.cost.item] ?? 0) - 1;
    }
    run.activeScene.nodeId = opt.next;
    return stepToInteractiveNode(world, registry, hooks, renderTemplate);
  }

  return stepToInteractiveNode(world, registry, hooks, renderTemplate);
}
