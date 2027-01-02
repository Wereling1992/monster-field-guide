/**
 * Fast, allocation-light replay of the exact rules in src/engine/state.ts.
 * Used only by the 50k-run pacing regression; `montecarlo.test.ts` cross-checks
 * it against the real engine on a sample of seeds to guarantee identical RNG
 * draw order and outcomes.
 */
import {
  ADRENALINE_MULTIPLIER,
  ATTACK_PER_LEVEL,
  BOSS_COUNTER_BONUS,
  BOSS_HP,
  GLIMMER_FIND_XP,
  HEAL_SPRING_HEAL,
  LANES,
  MAX_LEVEL,
  MAX_STEPS,
  MONSTER_COUNTER_BONUS,
  NEUTRAL_MULTIPLIER,
  PARTNER_HEAL_AFTER_WIN,
  PARTNER_HP,
  SECONDS_ORIENTATION,
  SECONDS_PER_BATTLE,
  SECONDS_PER_EVENT,
  SECONDS_PER_MOVE,
  SECONDS_PER_ROUND,
  WEAKNESS_MULTIPLIER,
  WILD_HP,
  XP_ON_DEFEAT,
  XP_PER_HIT,
  XP_PER_LEVEL,
} from "../../src/config";
import { ELEMENTS, MONSTERS, STARTERS, beats, bossForElement } from "../../src/data/monsters";
import { pickEvent } from "../../src/engine/events";
import { contentForCell, generateTrail, type Lane } from "../../src/engine/trail";
import { makeRng, randInt, type Rng } from "../../src/rng";

export interface SimTiming {
  orientation: number;
  secondsPerMove: number;
  secondsPerRound: number;
  secondsPerBattle: number;
  secondsPerEvent: number;
}

export const DEFAULT_TIMING: SimTiming = {
  orientation: SECONDS_ORIENTATION,
  secondsPerMove: SECONDS_PER_MOVE,
  secondsPerRound: SECONDS_PER_ROUND,
  secondsPerBattle: SECONDS_PER_BATTLE,
  secondsPerEvent: SECONDS_PER_EVENT,
};

export interface SimKnobs {
  readonly wildHp?: number;
  readonly partnerHp?: number;
  readonly bossHp?: number;
}

export interface SimResult {
  readonly seed: string;
  readonly won: boolean;
  readonly endReason: "boss-defeated" | "partner-ko" | "guard";
  readonly steps: number;
  readonly battles: number;
  readonly bossStarted: boolean;
  readonly rounds: number;
  readonly events: number;
  readonly levelUps: number;
  readonly xp: number;
  readonly level: number;
  readonly partnerHp: number;
  readonly maxHp: number;
  readonly defeated: number;
  readonly flees: number;
  readonly clicks: number;
  readonly seconds: number;
  readonly guardHit: boolean;
}

function levelForXp(xp: number): number {
  return Math.min(MAX_LEVEL, Math.floor(xp / XP_PER_LEVEL) + 1);
}

/** One run with random lanes, driven by the same RNG draw order as the engine. */
export function simulateOne(
  seed: string,
  timing: SimTiming = DEFAULT_TIMING,
  knobs: SimKnobs = {},
): SimResult {
  const wildHp = knobs.wildHp ?? WILD_HP;
  const partnerBaseHp = knobs.partnerHp ?? PARTNER_HP;
  const bossHp = knobs.bossHp ?? BOSS_HP;

  const rng: Rng = makeRng(seed);
  const policy = makeRng(`${seed}:policy`);
  const trail = generateTrail(rng).lanes;
  // Same draw as the engine: one uniform after the corridor picks the Boss element.
  const bossElement = ELEMENTS[randInt(rng, ELEMENTS.length)];

  const starter = STARTERS[randInt(policy, STARTERS.length)];
  const maxHp = partnerBaseHp; // the simulated player always takes +2 ATK
  let partnerHp = partnerBaseHp;
  let xp = 0;
  let level = 1;
  let attackBonus = 0;
  let pending = 0;
  let levelUps = 0;
  let step = 0;
  let battles = 0;
  let events = 0;
  let rounds = 0;
  let flees = 0;
  const defeatedIds: string[] = [];
  let pity = false;
  let fog = false;
  let adrenaline = false;
  let phase: "explore" | "battle" | "boss" | "won" | "lost" = "explore";
  let bossStarted = false;
  let guardHit = false;
  type LiveEncounter = {
    kind: "wild" | "boss";
    monsterId: string;
    element: string;
    hp: number;
    weak: boolean;
    rounds: number;
  };
  let encounter: LiveEncounter | null = null;

  const grantXp = (amount: number): void => {
    if (amount <= 0) return;
    xp += amount;
    const newLevel = levelForXp(xp);
    pending += Math.max(0, newLevel - level);
    level = newLevel;
  };

  const enterBoss = (): void => {
    bossStarted = true;
    phase = "boss";
    const boss = bossForElement(bossElement);
    encounter = {
      kind: "boss",
      monsterId: boss.id,
      element: boss.element,
      hp: bossHp,
      weak: beats(starter.element, boss.element),
      rounds: 0,
    };
  };

  const spendLevelUps = (): void => {
    while (pending > 0) {
      attackBonus += ATTACK_PER_LEVEL;
      pending--;
      levelUps++;
    }
  };

  const settle = (): void => {
    phase = "explore";
    if (step >= MAX_STEPS) enterBoss();
  };

  for (let guard = 0; phase !== "won" && phase !== "lost"; guard++) {
    if (guard > 100_000) {
      guardHit = true;
      phase = "lost";
      break;
    }
    if (phase === "explore") {
      if (step >= MAX_STEPS) {
        enterBoss();
        continue;
      }
      const lane = randInt(policy, LANES) as Lane;
      const cell = trail[lane][step];
      const content = contentForCell(cell, { pity, fog });
      step++;
      pity = content === "monster";
      fog = false;
      if (content === "monster") {
        const def = MONSTERS[Math.min(MONSTERS.length - 1, Math.floor(cell.pick * MONSTERS.length))];
        encounter = {
          kind: "wild",
          monsterId: def.id,
          element: def.element,
          hp: wildHp,
          weak: beats(starter.element, def.element),
          rounds: 0,
        };
        battles++;
        phase = "battle";
      } else if (content === "event") {
        events++;
        const event = pickEvent(cell.terrain, cell.pick);
        if (event.id === "heal-spring") {
          partnerHp = Math.min(maxHp, partnerHp + HEAL_SPRING_HEAL);
        } else if (event.id === "adrenaline-surge") {
          adrenaline = true;
        } else if (event.id === "fog-bank") {
          fog = true;
        } else if (event.id === "glimmer-find") {
          grantXp(GLIMMER_FIND_XP);
        }
        if (pending > 0) {
          spendLevelUps();
        }
        settle();
      } else {
        if (pending > 0) spendLevelUps();
        settle();
      }
    } else if (phase === "battle" || phase === "boss") {
      if (!encounter) throw new Error("missing encounter");
      const enc = encounter;
      let raw = 0;
      for (let i = 0; i < 2; i++) raw += randInt(rng, 6) + 1;
      const multiplier = enc.weak ? WEAKNESS_MULTIPLIER : NEUTRAL_MULTIPLIER;
      const damage = (raw + attackBonus) * multiplier * (adrenaline ? ADRENALINE_MULTIPLIER : 1);
      adrenaline = false;
      enc.hp = Math.max(0, enc.hp - damage);
      rounds++;
      enc.rounds++;
      if (enc.kind === "wild") {
        grantXp(XP_PER_HIT + (enc.hp === 0 ? XP_ON_DEFEAT : 0));
      }
      if (enc.hp === 0) {
        if (enc.kind === "wild") {
          if (!defeatedIds.includes(enc.monsterId)) defeatedIds.push(enc.monsterId);
          partnerHp = Math.min(maxHp, partnerHp + PARTNER_HEAL_AFTER_WIN);
          encounter = null;
          if (pending > 0) spendLevelUps();
          settle();
        } else {
          phase = "won";
        }
      } else {
        const bonus = enc.kind === "boss" ? BOSS_COUNTER_BONUS : MONSTER_COUNTER_BONUS;
        partnerHp = Math.max(0, partnerHp - (randInt(rng, 6) + 1 + bonus));
        if (partnerHp === 0) {
          phase = "lost";
          encounter = null;
        }
      }
    }
  }

  const clicks = step + events + rounds + 2 * battles + (bossStarted ? 2 : 0) + flees;
  const seconds =
    timing.orientation +
    step * timing.secondsPerMove +
    rounds * timing.secondsPerRound +
    battles * timing.secondsPerBattle +
    (bossStarted ? timing.secondsPerBattle : 0) +
    events * timing.secondsPerEvent;

  return {
    seed,
    won: phase === "won" && !guardHit,
    endReason: guardHit ? "guard" : phase === "won" ? "boss-defeated" : "partner-ko",
    steps: step,
    battles,
    bossStarted,
    rounds,
    events,
    levelUps,
    xp,
    level,
    partnerHp,
    maxHp,
    defeated: defeatedIds.length,
    flees,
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
  avgSteps: number;
  avgBattles: number;
  avgRounds: number;
  avgEvents: number;
  avgLevel: number;
  avgXp: number;
  avgClicks: number;
  winRate: number;
  bossRate: number;
  guardHits: number;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)));
  return sorted[idx];
}

export function simulateMany(
  runs: number,
  prefix = "np-mc",
  timing: SimTiming = DEFAULT_TIMING,
  knobs: SimKnobs = {},
): SimSummary {
  const minutes: number[] = new Array(runs);
  let steps = 0;
  let battles = 0;
  let rounds = 0;
  let events = 0;
  let level = 0;
  let xp = 0;
  let clicks = 0;
  let wins = 0;
  let boss = 0;
  let guardHits = 0;
  for (let i = 0; i < runs; i++) {
    const r = simulateOne(`${prefix}-${i}`, timing, knobs);
    minutes[i] = r.seconds / 60;
    steps += r.steps;
    battles += r.battles;
    rounds += r.rounds;
    events += r.events;
    level += r.level;
    xp += r.xp;
    clicks += r.clicks;
    if (r.won) wins++;
    if (r.bossStarted) boss++;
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
    avgSteps: steps / runs,
    avgBattles: battles / runs,
    avgRounds: rounds / runs,
    avgEvents: events / runs,
    avgLevel: level / runs,
    avgXp: xp / runs,
    avgClicks: clicks / runs,
    winRate: wins / runs,
    bossRate: boss / runs,
    guardHits,
  };
}
