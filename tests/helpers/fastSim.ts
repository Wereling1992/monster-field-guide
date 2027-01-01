/**
 * Fast, allocation-light replay of the exact same rules as src/engine/state.ts.
 * Used only by the 50k-run pacing regression; `montecarlo.test.ts` cross-checks
 * it against the real engine on a sample of seeds to guarantee identical RNG
 * draw order and outcomes.
 */
import {
  CAPTURE_DC,
  D6_SIDES,
  MAP_WIDTH,
  MONSTER_HP,
  SECONDS_ORIENTATION,
  SECONDS_PER_BATTLE,
  SECONDS_PER_MOVE,
  SECONDS_PER_ROUND,
} from "../../src/config";
import { ELEMENTS, MONSTERS, beats } from "../../src/data/monsters";
import { diceCountFor } from "../../src/engine/battle";
import { rollEncounter } from "../../src/engine/encounter";
import { generateMap, stepPath, tileIndex, type Heading } from "../../src/engine/map";
import { hasWon } from "../../src/engine/win";
import { makeRng, randInt, type Rng } from "../../src/rng";

const HEADINGS: readonly Heading[] = ["n", "e", "s", "w"];

export interface SimResult {
  readonly seed: string;
  readonly hp: number;
  readonly won: boolean;
  readonly moves: number;
  readonly battles: number;
  readonly rounds: number;
  readonly captureAttempts: number;
  readonly captures: number;
  readonly escapes: number;
  /** Moves + battle rounds + 2 actions per battle (encounter beat + capture roll). */
  readonly clicks: number;
  readonly seconds: number;
  readonly guardHit: boolean;
}

export interface SimTiming {
  orientation: number;
  secondsPerMove: number;
  secondsPerRound: number;
  secondsPerBattle: number;
}

export const DEFAULT_TIMING: SimTiming = {
  orientation: SECONDS_ORIENTATION,
  secondsPerMove: SECONDS_PER_MOVE,
  secondsPerRound: SECONDS_PER_ROUND,
  secondsPerBattle: SECONDS_PER_BATTLE,
};

/** One survey with random headings, driven by the same RNG draw order as the engine. */
export function simulateOne(
  seed: string,
  hp: number = MONSTER_HP,
  timing: SimTiming = DEFAULT_TIMING,
): SimResult {
  const rng: Rng = makeRng(seed);
  const policy = makeRng(`${seed}:policy`);
  const map = generateMap(rng, seed);
  const terrain: string[] = map.tiles.map((t) => t.terrain);

  let x = map.start.x;
  let y = map.start.y;
  let phase: "explore" | "battle" | "capture" | "won" = "explore";
  let monsterHp = 0;
  let weak = false;
  let monsterElement: (typeof ELEMENTS)[number] = "tide";
  const captured: (typeof ELEMENTS)[number][] = [];

  let moves = 0;
  let battles = 0;
  let rounds = 0;
  let captureAttempts = 0;
  let captures = 0;
  let escapes = 0;
  let guardHit = false;

  for (let guard = 0; phase !== "won"; guard++) {
    if (guard > 100_000) {
      guardHit = true;
      break;
    }
    if (phase === "explore") {
      const heading = HEADINGS[randInt(policy, 4)];
      const die = randInt(rng, D6_SIDES) + 1;
      const path = stepPath({ x, y }, heading, die);
      const to = path[path.length - 1] ?? { x, y };
      x = to.x;
      y = to.y;
      moves++;
      if (terrain[tileIndex(x, y)] === "fringe") {
        const check = rollEncounter(rng);
        if (check.encounter) {
          const def = MONSTERS[randInt(rng, MONSTERS.length)];
          const stance = ELEMENTS[randInt(rng, ELEMENTS.length)];
          monsterElement = def.element;
          weak = beats(stance, def.element);
          monsterHp = hp;
          battles++;
          phase = "battle";
        }
      }
    } else if (phase === "battle") {
      const count = diceCountFor(captured.length);
      let raw = 0;
      for (let i = 0; i < count; i++) raw += randInt(rng, D6_SIDES) + 1;
      const damage = raw * (weak ? 2 : 1);
      monsterHp = Math.max(0, monsterHp - damage);
      rounds++;
      if (monsterHp === 0) phase = "capture";
    } else if (phase === "capture") {
      const die = randInt(rng, 20) + 1;
      captureAttempts++;
      if (die + captured.length >= CAPTURE_DC) {
        captures++;
        captured.push(monsterElement);
        phase = hasWon(captured.map((element) => ({ element }))) ? "won" : "explore";
      } else {
        escapes++;
        phase = "explore";
      }
    }
  }

  const clicks = moves + rounds + 2 * battles;
  const seconds =
    timing.orientation +
    (moves * timing.secondsPerMove +
      rounds * timing.secondsPerRound +
      battles * timing.secondsPerBattle);
  return {
    seed,
    hp,
    won: phase === "won" && !guardHit,
    moves,
    battles,
    rounds,
    captureAttempts,
    captures,
    escapes,
    clicks,
    seconds,
    guardHit,
  };
}

export interface SimSummary {
  runs: number;
  meanMinutes: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  avgMoves: number;
  avgBattles: number;
  avgRounds: number;
  avgClicks: number;
  avgCaptures: number;
  guardHits: number;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)));
  return sorted[idx];
}

export function simulateMany(
  runs: number,
  hp: number = MONSTER_HP,
  prefix = "np-mc",
  timing: SimTiming = DEFAULT_TIMING,
): SimSummary {
  const minutes: number[] = new Array(runs);
  let moves = 0;
  let battles = 0;
  let rounds = 0;
  let clicks = 0;
  let captures = 0;
  let guardHits = 0;
  for (let i = 0; i < runs; i++) {
    const r = simulateOne(`${prefix}-${i}`, hp, timing);
    minutes[i] = r.seconds / 60;
    moves += r.moves;
    battles += r.battles;
    rounds += r.rounds;
    clicks += r.clicks;
    captures += r.captures;
    if (r.guardHit) guardHits++;
  }
  minutes.sort((a, b) => a - b);
  let total = 0;
  for (const m of minutes) total += m;
  return {
    runs,
    meanMinutes: total / runs,
    p50: percentile(minutes, 0.5),
    p75: percentile(minutes, 0.75),
    p90: percentile(minutes, 0.9),
    p95: percentile(minutes, 0.95),
    avgMoves: moves / runs,
    avgBattles: battles / runs,
    avgRounds: rounds / runs,
    avgClicks: clicks / runs,
    avgCaptures: captures / runs,
    guardHits,
  };
}

export { MAP_WIDTH };
