/**
 * The three-lane corridor: terrain per lane per step plus the seeded uniforms
 * that resolve each step's content. Pure data; the engine owns every rule.
 */
import {
  EVENT_RATE_BY_TERRAIN,
  FOG_BANK_MIN_MONSTER_RATE,
  FOG_BANK_MONSTER_RATE_DROP,
  LANES,
  MAX_STEPS,
  MONSTER_RATE_BY_TERRAIN,
  PITY_MIN_MONSTER_RATE,
  PITY_MONSTER_RATE_DROP,
  TERRAIN_RATES,
} from "../config";
import type { Rng } from "../rng";

export const TERRAINS = ["pavement", "fringe", "water"] as const;
export type Terrain = (typeof TERRAINS)[number];

export const TERRAIN_LABEL: Record<Terrain, string> = {
  pavement: "Pavement",
  fringe: "Fringe Grass",
  water: "Standwater",
};

export const LANE_LABELS = ["Left", "Centre", "Right"] as const;
export type Lane = 0 | 1 | 2;

export type StepContent = "monster" | "event" | "empty";

export interface LaneCell {
  readonly terrain: Terrain;
  /** Uniform [0,1) that decides monster / event / empty for this cell. */
  readonly roll: number;
  /** Uniform [0,1) used to pick which monster or event appears. */
  readonly pick: number;
}

export interface Trail {
  /** lanes[lane][step], exactly LANES x MAX_STEPS cells. */
  readonly lanes: readonly (readonly LaneCell[])[];
}

/** Terrain draw from the locked rates, in TERRAINS order. */
function rollTerrain(rng: Rng): Terrain {
  const roll = rng();
  let edge = 0;
  for (const terrain of TERRAINS) {
    edge += TERRAIN_RATES[terrain];
    if (roll < edge) return terrain;
  }
  return TERRAINS[TERRAINS.length - 1];
}

/**
 * Build the whole corridor up front (4 draws per cell: terrain, content,
 * pool pick — the same order the fast simulation replays).
 */
export function generateTrail(rng: Rng): Trail {
  const lanes: LaneCell[][] = [];
  for (let lane = 0; lane < LANES; lane++) {
    const cells: LaneCell[] = [];
    for (let step = 0; step < MAX_STEPS; step++) {
      cells.push({
        terrain: rollTerrain(rng),
        roll: rng(),
        pick: rng(),
      });
    }
    lanes.push(cells);
  }
  return { lanes };
}

export interface RateModifiers {
  /** Pity was armed by a monster on the previous step. */
  readonly pity: boolean;
  /** A Fog Bank event is armed for this step. */
  readonly fog: boolean;
}

export interface StepRates {
  readonly monster: number;
  readonly event: number;
}

/** Per-step content rates after terrain, pity and Fog Bank modifiers. */
export function stepRates(terrain: Terrain, mods: RateModifiers): StepRates {
  let monster: number = MONSTER_RATE_BY_TERRAIN[terrain];
  if (mods.pity) {
    monster = Math.max(PITY_MIN_MONSTER_RATE, monster - PITY_MONSTER_RATE_DROP);
  }
  if (mods.fog) {
    monster = Math.max(FOG_BANK_MIN_MONSTER_RATE, monster - FOG_BANK_MONSTER_RATE_DROP);
  }
  return { monster, event: EVENT_RATE_BY_TERRAIN[terrain] };
}

/** Resolve one cell's content from its locked uniform draw. */
export function contentForCell(cell: LaneCell, mods: RateModifiers): StepContent {
  const rates = stepRates(cell.terrain, mods);
  if (cell.roll < rates.monster) return "monster";
  if (cell.roll < rates.monster + rates.event) return "event";
  return "empty";
}
