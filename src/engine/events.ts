/**
 * Pick one of the five hard-coded events, weighted by the landing terrain.
 * The pick uniform is pre-rolled with the corridor cell, so the result is
 * deterministic and no extra RNG is consumed mid-run.
 */
import { EVENT_WEIGHTS_BY_TERRAIN } from "../config";
import { EVENTS, type EventDef } from "../data/events";
import type { Terrain } from "./trail";

export function pickEvent(terrain: Terrain, pick: number): EventDef {
  const weights = EVENT_WEIGHTS_BY_TERRAIN[terrain];
  let total = 0;
  for (const event of EVENTS) total += weights[event.id];
  let threshold = pick * total;
  for (const event of EVENTS) {
    threshold -= weights[event.id];
    if (threshold < 0) return event;
  }
  return EVENTS[EVENTS.length - 1];
}
