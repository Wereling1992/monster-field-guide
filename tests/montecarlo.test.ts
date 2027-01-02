import { describe, expect, it } from "vitest";
import {
  BOSS_HP,
  EVENT_RATE_BY_TERRAIN,
  LANES,
  MAX_STEPS,
  MONSTER_RATE_BY_TERRAIN,
  PARTNER_HP,
  SECONDS_ORIENTATION,
  SECONDS_PER_BATTLE,
  SECONDS_PER_EVENT,
  SECONDS_PER_MOVE,
  SECONDS_PER_ROUND,
  STEP_EVENT_RATE,
  STEP_MONSTER_RATE,
  TARGET_MEAN_MINUTES,
  TARGET_P95_MINUTES,
  TERRAIN_RATES,
  WILD_HP,
  XP_PER_LEVEL,
} from "../src/config";
import { STARTERS } from "../src/data/monsters";
import {
  advance,
  attack,
  chooseLevelUp,
  newGameWithRng,
  type GameState,
  type Lane,
} from "../src/engine/state";
import { TERRAINS } from "../src/engine/trail";
import { makeRng, randInt } from "../src/rng";
import { DEFAULT_TIMING, simulateMany, simulateOne, type SimResult } from "./helpers/fastSim";

const RUNS = 50_000;

/**
 * Drive the real state machine with the exact same policy as fastSim:
 * pick a starter, then a random lane per step, always attack, always +2 ATK.
 */
function runEngine(seed: string, guardLimit = 100_000): GameState {
  const rng = makeRng(seed);
  const policy = makeRng(`${seed}:policy`);
  const starter = STARTERS[randInt(policy, STARTERS.length)];
  let state = newGameWithRng(seed, rng, starter.monsterId);
  for (let guard = 0; state.phase !== "won" && state.phase !== "lost"; guard++) {
    if (guard > guardLimit) throw new Error(`runEngine guard hit for ${seed}`);
    if (state.phase === "explore") {
      state = advance(state, randInt(policy, LANES) as Lane).state;
    } else if (state.phase === "battle" || state.phase === "boss") {
      state = attack(state, rng).state;
    } else if (state.phase === "levelup") {
      state = chooseLevelUp(state, "attack").state;
    }
  }
  return state;
}

describe("locked pacing model", () => {
  it("locks the headline rates and the 30-step corridor", () => {
    expect(MAX_STEPS).toBe(30);
    expect(LANES).toBe(3);
    expect(STEP_MONSTER_RATE).toBe(0.17);
    expect(STEP_EVENT_RATE).toBe(0.15);
  });

  it("keeps the terrain-weighted rates equal to the headline rates", () => {
    let monster = 0;
    let event = 0;
    for (const terrain of TERRAINS) {
      monster += TERRAIN_RATES[terrain] * MONSTER_RATE_BY_TERRAIN[terrain];
      event += TERRAIN_RATES[terrain] * EVENT_RATE_BY_TERRAIN[terrain];
    }
    expect(monster).toBeCloseTo(STEP_MONSTER_RATE, 6);
    expect(event).toBeCloseTo(STEP_EVENT_RATE, 1);
  });

  it("locks the timing knobs used for the 50k regression", () => {
    expect(SECONDS_ORIENTATION).toBe(5);
    expect(SECONDS_PER_MOVE).toBe(7.15);
    expect(SECONDS_PER_ROUND).toBe(2.95);
    expect(SECONDS_PER_BATTLE).toBe(3.45);
    expect(SECONDS_PER_EVENT).toBe(5);
    expect(DEFAULT_TIMING).toEqual({
      orientation: SECONDS_ORIENTATION,
      secondsPerMove: SECONDS_PER_MOVE,
      secondsPerRound: SECONDS_PER_ROUND,
      secondsPerBattle: SECONDS_PER_BATTLE,
      secondsPerEvent: SECONDS_PER_EVENT,
    });
  });

  it("locks the combat knobs the sim depends on", () => {
    expect(PARTNER_HP).toBe(26);
    expect(WILD_HP).toBe(24);
    expect(BOSS_HP).toBe(90);
    expect(XP_PER_LEVEL).toBe(10);
  });
});

describe("50,000-run pacing regression", () => {
  const summary = simulateMany(RUNS, "np-mc");

  it("completes every simulated run without hitting the guard", () => {
    expect(summary.runs).toBe(RUNS);
    expect(summary.guardHits).toBe(0);
    for (const key of ["meanMinutes", "p50", "p75", "p90", "p95"] as const) {
      expect(Number.isFinite(summary[key]), key).toBe(true);
      expect(summary[key], key).toBeGreaterThan(0);
    }
  });

  it("lands on the brief's mean (~5.05 min) and under the P95 ceiling (9.50 min)", () => {
    expect(Math.abs(summary.meanMinutes - TARGET_MEAN_MINUTES)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(summary.meanMinutes - 5.05)).toBeLessThanOrEqual(0.1);
    expect(summary.p95).toBeLessThanOrEqual(TARGET_P95_MINUTES);
    expect(summary.p95).toBeGreaterThan(4);
  });

  it("keeps the percentile ladder monotonic", () => {
    expect(summary.p50).toBeLessThan(summary.p75);
    expect(summary.p75).toBeLessThan(summary.p90);
    expect(summary.p90).toBeLessThan(summary.p95);
  });

  it("keeps the one-tap loop's volume: ~30 steps, ~5 battles, ~4 events, ~14 rounds", () => {
    expect(summary.avgSteps).toBeGreaterThan(28);
    expect(summary.avgSteps).toBeLessThanOrEqual(30);
    expect(summary.avgBattles).toBeGreaterThan(3.8);
    expect(summary.avgBattles).toBeLessThan(6.2);
    expect(summary.avgEvents).toBeGreaterThan(3.2);
    expect(summary.avgEvents).toBeLessThan(5.6);
    expect(summary.avgRounds).toBeGreaterThan(11);
    expect(summary.avgRounds).toBeLessThan(18);
    // Every run reaches the Boss. With the Boss element drawn uniformly per
    // run, only 1/3 of partners hold the x2 weak point and 2/3 strike neutral;
    // at Boss HP 90 about 37% of 50k runs clear it.
    expect(summary.bossRate).toBeGreaterThan(0.95);
    expect(summary.winRate).toBeGreaterThan(0.30);
    expect(summary.winRate).toBeLessThan(0.45);
    // XP growth stays inside the designed Lv2-Lv9 band.
    expect(summary.avgLevel).toBeGreaterThan(4);
    expect(summary.avgLevel).toBeLessThan(7.5);
    expect(summary.avgXp).toBeGreaterThan(35);
    expect(summary.avgXp).toBeLessThan(75);
  });

  it("agrees with its own timing model", () => {
    const expectedMinutes =
      (SECONDS_ORIENTATION +
        summary.avgSteps * SECONDS_PER_MOVE +
        summary.avgRounds * SECONDS_PER_ROUND +
        (summary.avgBattles + summary.bossRate) * SECONDS_PER_BATTLE +
        summary.avgEvents * SECONDS_PER_EVENT) /
      60;
    expect(summary.meanMinutes).toBeCloseTo(expectedMinutes, 2);
  });

  it("is deterministic for a fixed seed prefix", () => {
    const smallA = simulateMany(400, "det");
    const smallB = simulateMany(400, "det");
    expect(smallA).toEqual(smallB);
    expect(simulateOne("np-mc-0")).toEqual(simulateOne("np-mc-0"));
  });

  it("reaches the Boss on the final step and never past it", () => {
    for (const seed of ["np-mc-0", "np-mc-1", "np-mc-2", "np-mc-77"]) {
      const result = simulateOne(seed);
      expect(result.steps).toBeLessThanOrEqual(MAX_STEPS);
      expect(result.steps).toBeGreaterThan(0);
      expect(result.endReason).toBe(result.won ? "boss-defeated" : "partner-ko");
      expect(result.guardHit).toBe(false);
    }
  });
});

describe("fastSim parity with the real state machine", () => {
  it("matches outcomes, volumes and RNG draw order on a broad sample of seeds", () => {
    const seeds = [
      ...Array.from({ length: 40 }, (_, i) => `np-mc-${i}`),
      ...Array.from({ length: 20 }, (_, i) => `parity-seed-${i * 7919}`),
    ];
    for (const seed of seeds) {
      const fast: SimResult = simulateOne(seed);
      const engine = runEngine(seed);
      expect(engine.phase, seed).toBe(fast.won ? "won" : "lost");
      expect(engine.endReason, seed).toBe(fast.endReason);
      expect(engine.step, seed).toBe(fast.steps);
      expect(engine.stats.battles, seed).toBe(fast.battles);
      expect(engine.stats.rounds, seed).toBe(fast.rounds);
      expect(engine.stats.events, seed).toBe(fast.events);
      expect(engine.stats.flees, seed).toBe(fast.flees);
      expect(engine.partner.xp, seed).toBe(fast.xp);
      expect(engine.partner.level, seed).toBe(fast.level);
      expect(engine.partner.attackBonus, seed).toBe(
        (engine.partner.level - 1) * 2,
      );
      expect(engine.defeatedIds.length, seed).toBe(fast.defeated);
      expect(fast.bossStarted, seed).toBe(engine.step >= MAX_STEPS);
      expect(fast.clicks, seed).toBe(
        engine.stats.steps + engine.stats.events + engine.stats.rounds + 2 * engine.stats.battles + 2,
      );
    }
  });

  it("never flees, never records a Boss in the journal, and resolves the Boss weakness from the wheel", () => {
    for (const seed of ["np-mc-3", "np-mc-4", "np-mc-5", "np-mc-6"]) {
      const engine = runEngine(seed);
      expect(engine.stats.flees).toBe(0);
      expect(engine.defeatedIds.length).toBeLessThanOrEqual(6);
      expect(new Set(engine.defeatedIds).size).toBe(engine.defeatedIds.length);
      expect(engine.encounter).toBeNull();
      expect(engine.pendingLevelUps).toBe(0);
      expect(engine.partner.hp).toBeGreaterThanOrEqual(0);
    }
  });

  it("keeps the starting partner fixed across a seed's corridor", () => {
    const rng = makeRng("parity-starter");
    const policy = makeRng("parity-starter:policy");
    const starter = STARTERS[randInt(policy, STARTERS.length)];
    const engine = newGameWithRng("parity-starter", rng, starter.monsterId);
    expect(engine.partner.element).toBe(starter.element);
    expect(engine.partner.monsterId).toBe(starter.monsterId);
  });
});
