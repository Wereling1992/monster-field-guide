import { ELEMENT_LABEL, type MonsterDef } from "../data/monsters";

/** Bump when the wording below changes so cached portraits are not reused. */
export const PROMPT_VERSION = "v1";

/**
 * Fixed portrait skeleton from the plan: only the creature name and element
 * change, so every specimen shares one cyanotype look.
 */
export function imagePrompt(monster: MonsterDef): string {
  return (
    "A bespoke original creature portrait for a night urban field guide, " +
    `subject: ${monster.name} — ${ELEMENT_LABEL[monster.element]} type, ` +
    "urban crevice habitat, wet concrete, neon reflections, " +
    "cyanotype blue-and-white field-mark aesthetic, high detail, " +
    "moody rim light, centered square composition, no text, no watermark, no logo."
  );
}

/**
 * Name + blurb prompt. The model returns JSON only; every field is validated
 * afterwards and any violation falls back to the hard-coded skin.
 */
export function textPrompt(monster: MonsterDef): string {
  return (
    "You name and describe one original creature for a night urban field guide.\n" +
    'Return JSON only: {"name": "<2-3 words, no numbers>", "blurb": "<=60 chars, no digits, no dates, no place names>"}.\n' +
    `Element: ${ELEMENT_LABEL[monster.element]}. Habitat: urban crevice at night.`
  );
}
