import {
  NEUTRAL_MULTIPLIER,
  START_DICE_COUNT,
  DICE_PER_CAPTURE,
  MAX_DICE_COUNT,
  WEAKNESS_MULTIPLIER,
} from "../config";
import { ELEMENTS, beats, type Element } from "../data/monsters";
import { randInt, type Rng } from "../rng";
import { rollPool, sumDice } from "./dice";

/** The player's locked stance for one encounter: an element rolled uniformly. */
export function rollStance(rng: Rng): Element {
  return ELEMENTS[randInt(rng, ELEMENTS.length)];
}

/**
 * Damage multiplier for a stance against a monster element.
 * The wheel gives x2 to the countering element; everything else is x1.
 * There is no resistance halving in L1.
 */
export function damageMultiplier(stance: Element, monsterElement: Element): number {
  return beats(stance, monsterElement) ? WEAKNESS_MULTIPLIER : NEUTRAL_MULTIPLIER;
}

/** Battle dice pool size: 2d6 to start, +1d6 per capture, capped at 4d6. */
export function diceCountFor(capturedCount: number): number {
  return Math.min(MAX_DICE_COUNT, START_DICE_COUNT + capturedCount * DICE_PER_CAPTURE);
}

export interface StrikeOutcome {
  readonly dice: readonly number[];
  readonly raw: number;
  readonly multiplier: number;
  /** True when the locked stance matched the specimen's weak point (x2). */
  readonly weak: boolean;
  readonly damage: number;
  readonly hpBefore: number;
  readonly hpAfter: number;
  readonly defeated: boolean;
}

/**
 * One player strike. The monster never answers, so this is the only half of
 * the exchange: roll the pool, sum it, multiply on a weakness, clamp at zero.
 */
export function resolveStrike(
  dice: readonly number[],
  hpBefore: number,
  weak: boolean,
): StrikeOutcome {
  const raw = sumDice(dice);
  const multiplier = weak ? WEAKNESS_MULTIPLIER : NEUTRAL_MULTIPLIER;
  const damage = raw * multiplier;
  const hpAfter = Math.max(0, hpBefore - damage);
  return { dice: [...dice], raw, multiplier, weak, damage, hpBefore, hpAfter, defeated: hpAfter === 0 };
}

/** Roll the battle dice pool and apply it to the monster. */
export function strikeOnce(
  diceCount: number,
  hpBefore: number,
  weak: boolean,
  rng: Rng,
): StrikeOutcome {
  return resolveStrike(rollPool(diceCount, rng), hpBefore, weak);
}
