import { ENCOUNTER_CHANCE } from "../config";
import type { Rng } from "../rng";
import { rollD6 } from "./dice";

export interface EncounterCheck {
  /** The d6 that opens every fringe-grass check. */
  readonly die: number;
  /**
   * When the d6 lands on the edge face (3) a d10 resolves the remainder of
   * the chance: 2/6 + (1/6)(4/10) = 0.40 exactly.
   */
  readonly edgeDie: number | null;
  readonly encounter: boolean;
}

/**
 * Encounter check for stepping onto fringe grass: roll a d6, encounter on
 * 1-2; on 3 the edge roll (d10) decides; on 4-6 nothing stirs.
 * Probability = 1/3 + (1/6)(0.4) = 0.4 exactly.
 */
export function rollEncounter(rng: Rng): EncounterCheck {
  const die = rollD6(rng);
  if (die <= 2) return { die, edgeDie: null, encounter: true };
  if (die === 3) {
    const edgeDie = 1 + Math.floor(rng() * 10);
    return { die, edgeDie, encounter: edgeDie <= Math.round(ENCOUNTER_CHANCE * 10) };
  }
  return { die, edgeDie: null, encounter: false };
}
