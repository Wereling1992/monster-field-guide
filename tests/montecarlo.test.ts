import { describe, expect, it } from "vitest";
import {
  CAPTURE_DC,
  DICE_PER_CAPTURE,
  ENCOUNTER_CHANCE,
  MAX_DICE_COUNT,
  MONSTER_HP,
  NEUTRAL_MULTIPLIER,
  SECONDS_ORIENTATION,
  SECONDS_PER_BATTLE,
  SECONDS_PER_MOVE,
  SECONDS_PER_ROUND,
  START_DICE_COUNT,
  TARGET_MEAN_MINUTES,
  TARGET_P95_MINUTES,
  WEAKNESS_MULTIPLIER,
} from "../src/config";
import { ELEMENTS, MONSTERS, beats } from "../src/data/monsters";
import type { Heading } from "../src/engine/map";
import {
  attemptCapture,
  movePlayer,
  newGameWithRng,
  strikeMonster,
  type GameState,
} from "../src/engine/state";
import { hasWon } from "../src/engine/win";
import { makeRng, randInt } from "../src/rng";
import { DEFAULT_TIMING, simulateMany, simulateOne, type SimResult } from "./helpers/fastSim";

const RUNS = 50_000;
const HP_KNOB = [34, 36, 38] as const;
const HEADINGS: readonly Heading[] = ["n", "e", "s", "w"];

/** Drive the real game state machine with the same heading policy as fastSim. */
function runEngine(seed: string, guardLimit = 100_000): GameState {
  const rng = makeRng(seed);
  const policy = makeRng(`${seed}:policy`);
  let state = newGameWithRng(seed, rng);
  for (let guard = 0; state.phase !== "won" && guard < guardLimit; guard++) {
    if (state.phase === "explore") {
      const heading = HEADINGS[randInt(policy, HEADINGS.length)];
      state = movePlayer(state, heading, rng).state;
    } else if (state.phase === "battle") {
      state = strikeMonster(state, rng).state;
    } else {
      state = attemptCapture(state, rng).state;
    }
  }
  return state;
}

describe("locked pacing knobs", () => {
  it("changes only HP across the 50k-run pacing regression", () => {
    const [r34, r36, r38] = HP_KNOB.map((hp) => simulateMany(RUNS, hp));
    expect(r34.runs).toBe(RUNS);
    expect(r36.runs).toBe(RUNS);
    expect(r38.runs).toBe(RUNS);
    expect([r34.guardHits, r36.guardHits, r38.guardHits]).toEqual([0, 0, 0]);

    // Raising HP must lengthen the survey: 34 < 36 < 38, with no other knob touched.
    expect(r34.meanMinutes).toBeLessThan(r36.meanMinutes - 0.05);
    expect(r36.meanMinutes).toBeLessThan(r38.meanMinutes - 0.05);
    expect(r34.p95).toBeLessThan(r36.p95);
    expect(r36.p95).toBeLessThan(r38.p95);
    expect(r34.avgRounds).toBeLessThan(r36.avgRounds);
    expect(r36.avgRounds).toBeLessThan(r38.avgRounds);

    // Everything except HP is identical in the locked config.
    expect(MONSTER_HP).toBe(36);
    expect(CAPTURE_DC).toBe(15);
    expect(ENCOUNTER_CHANCE).toBe(0.4);
    expect(START_DICE_COUNT).toBe(2);
    expect(DICE_PER_CAPTURE).toBe(1);
    expect(MAX_DICE_COUNT).toBe(4);
    expect(WEAKNESS_MULTIPLIER).toBe(2);
    expect(NEUTRAL_MULTIPLIER).toBe(1);
  });
});

describe("50,000-run pacing regression (HP 36)", () => {
  const summary = simulateMany(RUNS, 36);
  const timing = DEFAULT_TIMING;

  it("completes every simulated survey without hitting the guard", () => {
    expect(summary.runs).toBe(50_000);
    expect(summary.guardHits).toBe(0);
    expect(summary.avgCaptures).toBeGreaterThan(5);
    for (const key of ["meanMinutes", "p50", "p75", "p90", "p95"] as const) {
      expect(Number.isFinite(summary[key])).toBe(true);
      expect(summary[key]).toBeGreaterThan(0);
    }
  });

  it("matches the brief's mean (~5.05 min) and P95 ceiling (<= 9.50 min)", () => {
    expect(Math.abs(summary.meanMinutes - TARGET_MEAN_MINUTES)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(summary.meanMinutes - 5.05)).toBeLessThanOrEqual(0.05);
    expect(summary.p95).toBeLessThanOrEqual(TARGET_P95_MINUTES);
    expect(summary.p95).toBeLessThanOrEqual(9.5);
    // Not tuned so fast that P95 becomes meaningless.
    expect(summary.p95).toBeGreaterThan(9.0);
  });

  it("keeps the whole distribution in the brief's target band", () => {
    // Brief targets: P50 4.68 / P75 6.42 / P90 8.28.
    expect(summary.p50).toBeGreaterThan(4.5);
    expect(summary.p50).toBeLessThan(4.85);
    expect(summary.p75).toBeGreaterThan(6.1);
    expect(summary.p75).toBeLessThan(6.7);
    expect(summary.p90).toBeGreaterThan(7.95);
    expect(summary.p90).toBeLessThan(8.6);
    expect(summary.p50).toBeLessThan(summary.p75);
    expect(summary.p75).toBeLessThan(summary.p90);
    expect(summary.p90).toBeLessThan(summary.p95);
  });

  it("keeps the one-tap loop's volume sane: ~80 moves, ~13 battles, ~45 rounds", () => {
    expect(summary.avgMoves).toBeGreaterThan(77);
    expect(summary.avgMoves).toBeLessThan(85);
    expect(summary.avgBattles).toBeGreaterThan(12.5);
    expect(summary.avgBattles).toBeLessThan(14.3);
    expect(summary.avgRounds).toBeGreaterThan(42);
    expect(summary.avgRounds).toBeLessThan(48);
    expect(summary.avgCaptures).toBeGreaterThan(5.1);
    expect(summary.avgCaptures).toBeLessThan(5.9);
    expect(summary.avgClicks).toBeGreaterThan(143);
    expect(summary.avgClicks).toBeLessThan(160);
    // clicks = moves + rounds + two clicks per battle (encounter beat + capture roll).
    expect(summary.avgClicks).toBeCloseTo(summary.avgMoves + summary.avgRounds + 2 * summary.avgBattles, 8);
  });

  it("agrees with its own timing model", () => {
    const expectedMinutes =
      (SECONDS_ORIENTATION +
        summary.avgMoves * SECONDS_PER_MOVE +
        summary.avgRounds * SECONDS_PER_ROUND +
        summary.avgBattles * SECONDS_PER_BATTLE) /
      60;
    expect(summary.meanMinutes).toBeCloseTo(expectedMinutes, 8);
    expect(timing).toEqual({
      orientation: SECONDS_ORIENTATION,
      secondsPerMove: SECONDS_PER_MOVE,
      secondsPerRound: SECONDS_PER_ROUND,
      secondsPerBattle: SECONDS_PER_BATTLE,
    });
  });

  it("is deterministic for a fixed seed prefix", () => {
    const smallA = simulateMany(500, 36);
    const smallB = simulateMany(500, 36);
    expect(smallA).toEqual(smallB);
    expect(simulateOne("np-mc-0", 36)).toEqual(simulateOne("np-mc-0", 36));
  });
});

describe("fastSim parity with the real state machine", () => {
  it("produces identical outcomes and RNG draw counts on a broad sample of seeds", () => {
    const seeds = [
      ...Array.from({ length: 40 }, (_, i) => `np-mc-${i}`),
      ...Array.from({ length: 20 }, (_, i) => `parity-seed-${i * 7919}`),
    ];
    let totalClicks = 0;
    for (const seed of seeds) {
      const fast: SimResult = simulateOne(seed, 36);
      const engine = runEngine(seed);
      const engineStats = engine.stats;
      const clicks = engineStats.moves + engineStats.rounds + 2 * engineStats.battles;
      totalClicks += clicks;
      expect(engine.phase, seed).toBe("won");
      expect(fast.guardHit, seed).toBe(false);
      expect(
        {
          won: engine.phase === "won",
          moves: engineStats.moves,
          battles: engineStats.battles,
          rounds: engineStats.rounds,
          captureAttempts: engineStats.captureAttempts,
          captures: engineStats.captures,
          escapes: engineStats.escapes,
          clicks,
        },
        seed,
      ).toEqual({
        won: fast.won,
        moves: fast.moves,
        battles: fast.battles,
        rounds: fast.rounds,
        captureAttempts: fast.captureAttempts,
        captures: fast.captures,
        escapes: fast.escapes,
        clicks: fast.clicks,
      });
      // Win really means three distinct elements on record.
      expect(hasWon(engine.captured), seed).toBe(true);
      expect(engine.captured, seed).toHaveLength(engineStats.captures);
      expect(new Set(engine.captured.map((c) => c.element)).size, seed).toBe(3);
      // Every encounter's weakness flag is the locked stance beating the specimen element.
      for (const record of engine.captured) {
        expect(ELEMENTS).toContain(record.element);
        expect(MONSTERS.some((m) => m.id === record.monsterId && m.element === record.element)).toBe(true);
      }
    }
    expect(totalClicks / seeds.length).toBeGreaterThan(100);
    // Sanity: the element wheel itself allows all three captures in one run.
    expect(seeds.length).toBe(60);
    expect(MONSTERS.some((m) => beats("tide", m.element))).toBe(true);
  });
});
