import type { MonsterDef } from "../data/monsters";
import { validateSkin, type SkinText } from "./schema";

/** The hard-coded skin shipped with the app: always available, always valid. */
export function fallbackSkin(monster: MonsterDef): SkinText {
  return { name: monster.name, blurb: monster.blurb };
}

export interface ResolvedSkin {
  readonly text: SkinText;
  readonly source: "ai" | "fallback";
}

export interface ResolveSkinOptions {
  /**
   * Names already used by other specimens (hard-coded or AI-resolved).
   * A generated name that collides with any of them is treated as a duplicate
   * and falls back to the hard-coded skin, so a survey never files two
   * creatures under the same name.
   */
  readonly otherNames?: Iterable<string>;
}

/**
 * Resolve a model response against a specimen: valid output becomes the
 * specimen's skin text, anything else falls back without retrying (no extra
 * budget burn). Schema validation (length, digits, dates, places, banned
 * terms) runs first, then the duplicate-name check.
 */
export function resolveSkin(
  monster: MonsterDef,
  raw: unknown,
  options: ResolveSkinOptions = {},
): ResolvedSkin {
  const valid = validateSkin(raw);
  if (!valid) return { text: fallbackSkin(monster), source: "fallback" };
  const key = valid.name.toLowerCase();
  for (const other of options.otherNames ?? []) {
    if (other.trim().toLowerCase() === key) {
      return { text: fallbackSkin(monster), source: "fallback" };
    }
  }
  return { text: valid, source: "ai" };
}
