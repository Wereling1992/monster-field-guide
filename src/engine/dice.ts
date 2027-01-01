import type { Rng } from "../rng";
import { randInt } from "../rng";
import { D20_SIDES, D6_SIDES } from "../config";

/** Roll one fair die with the given number of sides (1..sides). */
export function rollDie(sides: number, rng: Rng): number {
  return randInt(rng, sides) + 1;
}

export function rollD6(rng: Rng): number {
  return rollDie(D6_SIDES, rng);
}

export function rollD20(rng: Rng): number {
  return rollDie(D20_SIDES, rng);
}

/** Roll `count` d6 and return each face, in order. */
export function rollPool(count: number, rng: Rng): number[] {
  const dice: number[] = [];
  for (let i = 0; i < count; i++) dice.push(rollD6(rng));
  return dice;
}

export function sumDice(dice: readonly number[]): number {
  let total = 0;
  for (const d of dice) total += d;
  return total;
}
