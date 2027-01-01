/**
 * The whole game state machine. Pure, immutable transitions, explicit events.
 * The same entry points drive the UI and the 50k-run pacing simulation.
 */
import { MONSTER_HP } from "../config";
import { MONSTERS, monsterById, beats, type Element } from "../data/monsters";
import { makeRng, randInt, type Rng } from "../rng";
import { diceCountFor, resolveStrike, rollStance, type StrikeOutcome } from "./battle";
import { resolveCapture, type CaptureOutcome } from "./capture";
import { rollEncounter, type EncounterCheck } from "./encounter";
import {
  generateMap,
  markVisited,
  stepPath,
  tileAt,
  tileSight,
  type GameMap,
  type Heading,
  type Position,
  type Terrain,
} from "./map";
import { hasWon } from "./win";

export type Phase = "explore" | "battle" | "capture" | "won";

export interface EncounterState {
  readonly monsterId: string;
  readonly element: Element;
  readonly hp: number;
  readonly maxHp: number;
  /** Player's locked stance for this encounter (rolled uniformly, never switchable). */
  readonly stance: Element;
  /** True when the locked stance overpowers the monster's element. */
  readonly weak: boolean;
  readonly rounds: number;
}

export interface CapturedRecord {
  readonly monsterId: string;
  readonly element: Element;
  readonly sight: string;
  readonly atMove: number;
  readonly atRound: number;
  readonly atTurn: number;
}

export interface GameStats {
  readonly moves: number;
  readonly battles: number;
  readonly rounds: number;
  readonly captureAttempts: number;
  readonly captures: number;
  readonly escapes: number;
}

export interface GameState {
  readonly seed: string;
  readonly map: GameMap;
  readonly player: Position & { readonly heading: Heading };
  readonly phase: Phase;
  readonly encounter: EncounterState | null;
  readonly captured: readonly CapturedRecord[];
  readonly stats: GameStats;
  /** Player actions taken this survey. */
  readonly turn: number;
}

export interface MoveEvent {
  readonly kind: "move";
  readonly heading: Heading;
  readonly die: number;
  readonly from: Position;
  readonly path: readonly Position[];
  readonly to: Position;
  readonly terrain: Terrain;
  readonly check: EncounterCheck | null;
  readonly encounter: {
    readonly monsterId: string;
    readonly element: Element;
    readonly stance: Element;
    readonly weak: boolean;
  } | null;
}

export interface StrikeEvent extends StrikeOutcome {
  readonly kind: "strike";
  readonly round: number;
  readonly phaseAfter: Phase;
}

export interface CaptureEvent extends CaptureOutcome {
  readonly kind: "capture";
  readonly monsterId: string;
  readonly element: Element;
  readonly capturedCount: number;
  readonly won: boolean;
  readonly phaseAfter: Phase;
}

export type GameEvent = MoveEvent | StrikeEvent | CaptureEvent;

export interface Transition<T extends GameEvent> {
  readonly state: GameState;
  readonly event: T;
}

const ZERO_STATS: GameStats = {
  moves: 0,
  battles: 0,
  rounds: 0,
  captureAttempts: 0,
  captures: 0,
  escapes: 0,
};

/** Start a survey from a seed string (deterministic, replayable). */
export function newGame(seed: string): GameState {
  return newGameWithRng(seed, makeRng(seed));
}

/** Start a survey using a caller-owned RNG stream (map generation consumes it). */
export function newGameWithRng(seed: string, rng: Rng): GameState {
  const map = generateMap(rng, seed);
  return {
    seed,
    map,
    player: { x: map.start.x, y: map.start.y, heading: "e" },
    phase: "explore",
    encounter: null,
    captured: [],
    stats: ZERO_STATS,
    turn: 0,
  };
}

/** Battle dice pool for the current survey. */
export function diceCount(state: GameState): number {
  return diceCountFor(state.captured.length);
}

/**
 * Explore action: roll a d6, travel that many tiles along the chosen heading
 * (bouncing off edges), and if the landing tile is fringe grass make the
 * encounter check. Only the landing tile can stir.
 */
export function movePlayer(
  state: GameState,
  heading: Heading,
  rng: Rng,
): Transition<MoveEvent> {
  if (state.phase !== "explore") {
    throw new Error(`Cannot move during phase "${state.phase}"`);
  }
  const die = 1 + randInt(rng, 6);
  const from: Position = { x: state.player.x, y: state.player.y };
  const path = stepPath(from, heading, die);
  const to = path[path.length - 1] ?? from;
  const terrain = tileAt(state.map, to.x, to.y).terrain;
  const map = markVisited(state.map, path);
  const moves = state.stats.moves + 1;

  let check: EncounterCheck | null = null;
  let encounter: EncounterState | null = null;
  if (terrain === "fringe") {
    check = rollEncounter(rng);
    if (check.encounter) {
      const def = MONSTERS[randInt(rng, MONSTERS.length)];
      const stance = rollStance(rng);
      encounter = {
        monsterId: def.id,
        element: def.element,
        hp: MONSTER_HP,
        maxHp: MONSTER_HP,
        stance,
        weak: beats(stance, def.element),
        rounds: 0,
      };
    }
  }

  const next: GameState = {
    ...state,
    map,
    player: { x: to.x, y: to.y, heading },
    phase: encounter ? "battle" : "explore",
    encounter,
    stats: {
      ...state.stats,
      moves,
      battles: state.stats.battles + (encounter ? 1 : 0),
    },
    turn: state.turn + 1,
  };

  return {
    state: next,
    event: {
      kind: "move",
      heading,
      die,
      from,
      path,
      to,
      terrain,
      check,
      encounter: encounter
        ? {
            monsterId: encounter.monsterId,
            element: encounter.element,
            stance: encounter.stance,
            weak: encounter.weak,
          }
        : null,
    },
  };
}

/** Battle action: roll the dice pool and strike. The monster never answers. */
export function strikeMonster(state: GameState, rng: Rng): Transition<StrikeEvent> {
  const enc = state.encounter;
  if (state.phase !== "battle" || !enc) {
    throw new Error(`Cannot strike during phase "${state.phase}"`);
  }
  const count = diceCount(state);
  const dice: number[] = [];
  for (let i = 0; i < count; i++) dice.push(1 + randInt(rng, 6));
  const outcome = resolveStrike(dice, enc.hp, enc.weak);
  const nextEncounter: EncounterState = {
    ...enc,
    hp: outcome.hpAfter,
    rounds: enc.rounds + 1,
  };
  const phaseAfter: Phase = outcome.defeated ? "capture" : "battle";
  const next: GameState = {
    ...state,
    phase: phaseAfter,
    encounter: nextEncounter,
    stats: { ...state.stats, rounds: state.stats.rounds + 1 },
    turn: state.turn + 1,
  };
  return {
    state: next,
    event: { kind: "strike", ...outcome, round: nextEncounter.rounds, phaseAfter },
  };
}

/**
 * Capture action: one d20 + already-captured count against DC 15.
 * Success files the specimen (and may complete the survey); failure means it
 * flees immediately — the encounter is cleared and there is no reroll.
 */
export function attemptCapture(state: GameState, rng: Rng): Transition<CaptureEvent> {
  const enc = state.encounter;
  if (state.phase !== "capture" || !enc) {
    throw new Error(`Cannot attempt capture during phase "${state.phase}"`);
  }
  const bonus = state.captured.length;
  const die = 1 + randInt(rng, 20);
  const outcome = resolveCapture(die, bonus);
  const stats: GameStats = {
    ...state.stats,
    captureAttempts: state.stats.captureAttempts + 1,
    captures: state.stats.captures + (outcome.success ? 1 : 0),
    escapes: state.stats.escapes + (outcome.success ? 0 : 1),
  };

  if (!outcome.success) {
    const next: GameState = {
      ...state,
      phase: "explore",
      encounter: null,
      stats,
      turn: state.turn + 1,
    };
    return {
      state: next,
      event: {
        kind: "capture",
        ...outcome,
        monsterId: enc.monsterId,
        element: enc.element,
        capturedCount: state.captured.length,
        won: false,
        phaseAfter: "explore",
      },
    };
  }

  const def = monsterById(enc.monsterId);
  const captured: CapturedRecord[] = [
    ...state.captured,
    {
      monsterId: def.id,
      element: def.element,
      sight: tileSight(state.player.x, state.player.y),
      atMove: state.stats.moves,
      atRound: enc.rounds,
      atTurn: state.turn + 1,
    },
  ];
  const won = hasWon(captured);
  const next: GameState = {
    ...state,
    phase: won ? "won" : "explore",
    encounter: null,
    captured,
    stats,
    turn: state.turn + 1,
  };
  return {
    state: next,
    event: {
      kind: "capture",
      ...outcome,
      monsterId: enc.monsterId,
      element: enc.element,
      capturedCount: captured.length,
      won,
      phaseAfter: next.phase,
    },
  };
}
