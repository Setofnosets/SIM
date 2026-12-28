import type { PronounSet } from "../engine/types.js";

/**
 * Strict, non-eval Handlebars-subset template engine matching
 * docs/04-modding-and-pack-spec.md Section 4.2.
 */

function lookupPath(ctx: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let cur: unknown = ctx;
  for (const part of parts) {
    if (part === "__proto__" || part === "constructor" || part === "prototype") {
      return undefined;
    }
    if (cur === null || cur === undefined || typeof cur !== "object") {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function isPronounSet(val: unknown): val is PronounSet {
  return (
    typeof val === "object" &&
    val !== null &&
    typeof (val as PronounSet).subject === "string" &&
    typeof (val as PronounSet).object === "string" &&
    typeof (val as PronounSet).possessive === "string" &&
    typeof (val as PronounSet).reflexive === "string"
  );
}

function resolveArg(token: string, ctx: Record<string, unknown>): unknown {
  const trimmed = token.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  return lookupPath(ctx, trimmed);
}

function tokenizeArgs(raw: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < raw.length) {
    while (i < raw.length && /\s/.test(raw[i]!)) i += 1;
    if (i >= raw.length) break;
    const ch = raw[i]!;
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < raw.length && raw[j] !== quote) j += 1;
      tokens.push(raw.slice(i, j + 1));
      i = j + 1;
    } else if (ch === "(") {
      let depth = 1;
      let j = i + 1;
      while (j < raw.length && depth > 0) {
        if (raw[j] === "(") depth += 1;
        else if (raw[j] === ")") depth -= 1;
        j += 1;
      }
      tokens.push(raw.slice(i, j));
      i = j;
    } else {
      let j = i;
      while (j < raw.length && !/\s/.test(raw[j]!)) j += 1;
      tokens.push(raw.slice(i, j));
      i = j;
    }
  }
  return tokens;
}

function evalSubExpr(expr: string, ctx: Record<string, unknown>): unknown {
  const trimmed = expr.trim();
  if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    return evalHelper(trimmed.slice(1, -1), ctx);
  }
  return resolveArg(trimmed, ctx);
}

function evalHelper(raw: string, ctx: Record<string, unknown>): unknown {
  const tokens = tokenizeArgs(raw);
  if (tokens.length === 0) return "";
  const helper = tokens[0]!;
  const args = tokens.slice(1).map((t) =>
    t.startsWith("(") && t.endsWith(")")
      ? evalSubExpr(t, ctx)
      : resolveArg(t, ctx),
  );

  switch (helper) {
    case "pronoun":
    case "Pronoun": {
      const actor = args[0];
      const slot = String(args[1] ?? "they").toLowerCase();
      const pronouns: PronounSet | undefined =
        actor && typeof actor === "object" && "pronouns" in actor
          ? (actor as { pronouns: PronounSet }).pronouns
          : isPronounSet(actor)
            ? actor
            : undefined;
      if (!pronouns) return "";
      let out = pronouns.subject;
      if (slot === "them" || slot === "object" || slot === "her" || slot === "him") {
        out = pronouns.object;
      } else if (slot === "their" || slot === "possessive") {
        out = pronouns.possessive;
      } else if (slot === "themself" || slot === "reflexive") {
        out = pronouns.reflexive;
      }
      return helper === "Pronoun" ? capitalize(out) : out;
    }
    case "possessive":
    case "Possessive": {
      const actor = args[0];
      const pronouns: PronounSet | undefined =
        actor && typeof actor === "object" && "pronouns" in actor
          ? (actor as { pronouns: PronounSet }).pronouns
          : isPronounSet(actor)
            ? actor
            : undefined;
      if (!pronouns) return "";
      return helper === "Possessive"
        ? capitalize(pronouns.possessive)
        : pronouns.possessive;
    }
    case "verb": {
      const actor = args[0];
      const singular = String(args[1] ?? "");
      const plural = String(args[2] ?? singular);
      const pronouns: PronounSet | undefined =
        actor && typeof actor === "object" && "pronouns" in actor
          ? (actor as { pronouns: PronounSet }).pronouns
          : isPronounSet(actor)
            ? actor
            : undefined;
      return pronouns?.pluralVerb ? plural : singular;
    }
    case "Cap": {
      return capitalize(String(args[0] ?? ""));
    }
    case "hasTag": {
      const arr = args[0];
      const tag = String(args[1] ?? "");
      return Array.isArray(arr) && arr.includes(tag);
    }
    case "hasFlag": {
      const flag = String(args[0] ?? "");
      const flags = ctx.flags;
      return Array.isArray(flags) && flags.includes(flag);
    }
    case "gte":
      return Number(args[0]) >= Number(args[1]);
    case "lte":
      return Number(args[0]) <= Number(args[1]);
    case "gt":
      return Number(args[0]) > Number(args[1]);
    case "lt":
      return Number(args[0]) < Number(args[1]);
    case "eq":
      return args[0] === args[1];
    case "not":
      return !args[0];
    default: {
      // Plain variable lookup
      const val = lookupPath(ctx, helper);
      return val === undefined || val === null ? "" : val;
    }
  }
}

function findMatchingIfClose(
  input: string,
  startPos: number,
): { elsePos: number; endPos: number; endLength: number } | null {
  let depth = 1;
  let pos = startPos;
  let elsePos = -1;

  while (pos < input.length) {
    const nextOpen = input.indexOf("{{#if", pos);
    const nextElse = input.indexOf("{{else}}", pos);
    const nextClose = input.indexOf("{{/if}}", pos);

    const candidates = [
      { kind: "open" as const, pos: nextOpen },
      { kind: "else" as const, pos: nextElse },
      { kind: "close" as const, pos: nextClose },
    ].filter((c) => c.pos !== -1);

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.pos - b.pos);
    const first = candidates[0]!;

    if (first.kind === "open") {
      depth += 1;
      pos = first.pos + 5;
    } else if (first.kind === "else") {
      if (depth === 1 && elsePos === -1) {
        elsePos = first.pos;
      }
      pos = first.pos + 8;
    } else {
      depth -= 1;
      if (depth === 0) {
        return { elsePos, endPos: first.pos, endLength: 7 };
      }
      pos = first.pos + 7;
    }
  }
  return null;
}

export function renderTemplate(
  template: string,
  ctx: Record<string, unknown>,
): string {
  let out = "";
  let pos = 0;

  while (pos < template.length) {
    const open = template.indexOf("{{", pos);
    if (open === -1) {
      out += template.slice(pos);
      break;
    }
    out += template.slice(pos, open);

    const close = template.indexOf("}}", open + 2);
    if (close === -1) {
      out += template.slice(open);
      break;
    }

    const expr = template.slice(open + 2, close).trim();
    if (expr.startsWith("#if ")) {
      const condRaw = expr.slice(4).trim();
      const match = findMatchingIfClose(template, close + 2);
      if (!match) {
        pos = close + 2;
        continue;
      }
      const condVal = Boolean(evalSubExpr(condRaw, ctx));
      const trueBranch =
        match.elsePos !== -1
          ? template.slice(close + 2, match.elsePos)
          : template.slice(close + 2, match.endPos);
      const falseBranch =
        match.elsePos !== -1
          ? template.slice(match.elsePos + 8, match.endPos)
          : "";
      out += renderTemplate(condVal ? trueBranch : falseBranch, ctx);
      pos = match.endPos + match.endLength;
    } else {
      const result = evalHelper(expr, ctx);
      out +=
        result === undefined || result === null ? "" : String(result);
      pos = close + 2;
    }
  }

  return out;
}
