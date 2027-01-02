/**
 * Turn-based combat maths: a partner strike, the monster's counterattack and
 * the XP curve. Dice structure is locked: a strike is always 2d6, the counter
 * is always 1d6 plus a fixed bonus.
 */
import {
  ADRENALINE_MULTIPLIER,
  MAX_LEVEL,
  NEUTRAL_MULTIPLIER,
  START_DICE_COUNT,
  WEAKNESS_MULTIPLIER,
  XP_PER_LEVEL,
} from "../config";
import { beats, type Element } from "../data/monsters";
import { randInt, type Rng } from "../rng";
import { rollPool, sumDice } from "./dice";

/** The wheel gives x2 to the countering element; everything else is x1. */
export function damageMultiplier(attacker: Element, defender: Element): number {
  return beats(attacker, defender) ? WEAKNESS_MULTIPLIER : NEUTRAL_MULTIPLIER;
}

export interface StrikeOutcome {
  readonly dice: readonly number[];
  readonly raw: number;
  readonly attackBonus: number;
  readonly weak: boolean;
  readonly multiplier: number;
  readonly adrenaline: boolean;
  readonly damage: number;
  readonly hpBefore: number;
  readonly hpAfter: number;
  readonly defeated: boolean;
}

/**
 * Apply one strike: (2d6 sum + level attack bonus) x weakness, doubled once
 * more when an Adrenaline Surge is armed. HP clamps at zero.
 */
export function resolveStrike(
  dice: readonly number[],
  hpBefore: number,
  weak: boolean,
  attackBonus: number,
  adrenaline: boolean,
): StrikeOutcome {
  const raw = sumDice(dice);
  const multiplier = weak ? WEAKNESS_MULTIPLIER : NEUTRAL_MULTIPLIER;
  const damage = (raw + attackBonus) * multiplier * (adrenaline ? ADRENALINE_MULTIPLIER : 1);
  const hpAfter = Math.max(0, hpBefore - damage);
  return {
    dice: [...dice],
    raw,
    attackBonus,
    weak,
    multiplier,
    adrenaline,
    damage,
    hpBefore,
    hpAfter,
    defeated: hpAfter === 0,
  };
}

/** Roll the locked 2d6 pool and strike. */
export function rollStrike(
  attackBonus: number,
  hpBefore: number,
  weak: boolean,
  adrenaline: boolean,
  rng: Rng,
): StrikeOutcome {
  return resolveStrike(rollPool(START_DICE_COUNT, rng), hpBefore, weak, attackBonus, adrenaline);
}

/** Monster counterattack damage: one d6 plus the locked counter bonus. */
export function rollCounter(bonus: number, rng: Rng): number {
  return 1 + randInt(rng, 6) + bonus;
}

/** level = floor(xp / 10) + 1, capped at MAX_LEVEL. */
export function levelForXp(xp: number): number {
  return Math.min(MAX_LEVEL, Math.floor(xp / XP_PER_LEVEL) + 1);
}
