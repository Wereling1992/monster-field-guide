import type { LaneCell, Lane, Terrain } from "../../src/engine/trail";
import {
  newGame,
  type EncounterState,
  type GameState,
  type PartnerState,
} from "../../src/engine/state";
import { PARTNER_HP, WILD_HP } from "../../src/config";
import { STARTERS, beats, bossForElement, type Element } from "../../src/data/monsters";

export interface CellSpec {
  readonly terrain?: Terrain;
  readonly roll?: number;
  readonly pick?: number;
}

/** Replace the cell the run is about to step on (deterministic fixtures). */
export function withCell(state: GameState, lane: Lane, spec: CellSpec): GameState {
  const cell: LaneCell = {
    terrain: spec.terrain ?? "pavement",
    roll: spec.roll ?? 0.99,
    pick: spec.pick ?? 0,
  };
  return {
    ...state,
    trail: {
      lanes: state.trail.lanes.map((cells, i) =>
        i === lane ? cells.map((c, j) => (j === state.step ? cell : c)) : cells,
      ),
    },
  };
}

/** Fill every lane's next cell with the same spec (all three lanes agree). */
export function withCells(state: GameState, spec: CellSpec): GameState {
  return withCell(withCell(withCell(state, 0, spec), 1, spec), 2, spec);
}

export function partner(overrides: Partial<PartnerState> = {}): PartnerState {
  return {
    monsterId: STARTERS[0].monsterId,
    element: STARTERS[0].element,
    hp: PARTNER_HP,
    hpBonus: 0,
    attackBonus: 0,
    level: 1,
    xp: 0,
    ...overrides,
  };
}

/** A wild Strata creature: the default Tide starter holds its weak point. */
export function wildEncounter(overrides: Partial<EncounterState> = {}): EncounterState {
  return {
    kind: "wild",
    monsterId: "crevice-mite",
    element: "strata",
    hp: WILD_HP,
    maxHp: WILD_HP,
    weak: true,
    rounds: 0,
    ...overrides,
  };
}

/**
 * A Boss encounter fixture. Defaults to the Strata Boss against the default
 * Tide partner (so `weak` is true); pass `element` / `partnerElement` to build
 * either direction of the wheel.
 */
export function bossEncounter(
  overrides: Partial<EncounterState> = {},
  partnerElement: Element = STARTERS[0].element,
): EncounterState {
  const element = (overrides.element ?? "strata") as Element;
  const def = bossForElement(element);
  return {
    kind: "boss",
    monsterId: def.id,
    element: def.element,
    hp: 110,
    maxHp: 110,
    weak: beats(partnerElement, def.element),
    rounds: 0,
    ...overrides,
  };
}

/** A run parked in a battle (or boss) phase, ready for attack tests. */
export function battleState(
  opts: {
    encounter?: EncounterState;
    partner?: Partial<PartnerState>;
    phase?: "battle" | "boss";
    step?: number;
  } = {},
): GameState {
  const base = newGame("fixture-battle", STARTERS[0].monsterId);
  const encounter = opts.encounter ?? wildEncounter();
  return {
    ...base,
    phase: opts.phase ?? (encounter.kind === "boss" ? "boss" : "battle"),
    step: opts.step ?? 0,
    partner: partner(opts.partner),
    encounter,
  };
}

/** RNG that returns the supplied uniforms in order, then repeats the last one. */
export function sequence(...values: number[]): () => number {
  let i = 0;
  return () => {
    const value = values[Math.min(i, values.length - 1)] ?? 0;
    i += 1;
    return value;
  };
}
