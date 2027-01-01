import { CAPTURE_DC } from "../config";
import type { Rng } from "../rng";
import { rollD20 } from "./dice";

export interface CaptureOutcome {
  readonly die: number;
  readonly bonus: number;
  readonly total: number;
  readonly dc: number;
  readonly success: boolean;
}

/**
 * The single capture roll: d20 + number already captured >= 15.
 * On a failure the creature flees — there is no reroll path.
 */
export function resolveCapture(die: number, capturedCount: number): CaptureOutcome {
  const total = die + capturedCount;
  return {
    die,
    bonus: capturedCount,
    total,
    dc: CAPTURE_DC,
    success: total >= CAPTURE_DC,
  };
}

export function rollCapture(capturedCount: number, rng: Rng): CaptureOutcome {
  return resolveCapture(rollD20(rng), capturedCount);
}
