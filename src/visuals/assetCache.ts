import type { CharacterDef } from "../engine/types.js";
import {
  generatePortraitDataUrl,
  generateSceneCgDataUrl,
} from "./portraitSvg.js";

const blobCache = new Map<string, string>();

export function resolvePortraitSrc(
  character: Pick<CharacterDef, "id" | "name" | "species" | "portraits">,
  expression = "neutral",
  packAssets?: Map<string, Uint8Array>,
): string {
  const pathKey =
    character.portraits.expressions[expression] ??
    character.portraits.default;

  if (pathKey && packAssets?.has(pathKey)) {
    const cached = blobCache.get(pathKey);
    if (cached) return cached;
    const bytes = packAssets.get(pathKey)!;
    const mime = pathKey.endsWith(".svg")
      ? "image/svg+xml"
      : pathKey.endsWith(".png")
        ? "image/png"
        : "image/webp";
    const blobBytes = new Uint8Array(bytes.byteLength);
    blobBytes.set(bytes);
    const url = URL.createObjectURL(new Blob([blobBytes], { type: mime }));
    blobCache.set(pathKey, url);
    return url;
  }

  return generatePortraitDataUrl({
    characterId: character.id,
    name: character.name,
    species: character.species,
    expression,
  });
}

export function resolveCgSrc(
  cgPath: string,
  title: string,
  packAssets?: Map<string, Uint8Array>,
): string {
  if (packAssets?.has(cgPath)) {
    const cached = blobCache.get(cgPath);
    if (cached) return cached;
    const bytes = packAssets.get(cgPath)!;
    const mime = cgPath.endsWith(".png") ? "image/png" : "image/webp";
    const blobBytes = new Uint8Array(bytes.byteLength);
    blobBytes.set(bytes);
    const url = URL.createObjectURL(new Blob([blobBytes], { type: mime }));
    blobCache.set(cgPath, url);
    return url;
  }
  return generateSceneCgDataUrl(cgPath, title);
}
