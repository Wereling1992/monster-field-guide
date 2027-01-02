/**
 * The whole game state machine. Pure, immutable transitions, explicit events.
 * The same entry points drive the UI and the 50k-run pacing simulation.
 */
import {
  ATTACK_PER_LEVEL,
  BOSS_COUNTER_BONUS,
  BOSS_HP,
  GLIMMER_FIND_XP,
  HEAL_SPRING_HEAL,
  HP_PER_LEVEL,
  LEVEL_CHOICES,
  MAX_STEPS,
  MONSTER_COUNTER_BONUS,
  PARTNER_HEAL_AFTER_WIN,
  PARTNER_HP,
  WILD_HP,
  XP_ON_DEFEAT,
  XP_ON_FLEE,
  XP_PER_HIT,
} from "../config";
import {
  ELEMENTS,
  MONSTERS,
  STARTERS,
  beats,
  bossForElement,
  starterById,
  type Element,
} from "../data/monsters";
import type { EventDef, EventId } from "../data/events";
import { makeRng, randInt, type Rng } from "../rng";
import { levelForXp, rollCounter, rollStrike, type StrikeOutcome } from "./battle";
import { pickEvent } from "./events";
import {
  contentForCell,
  generateTrail,
  type Lane,
  type LaneCell,
  type StepContent,
  type Terrain,
  type Trail,
} from "./trail";

export type Phase = "explore" | "battle" | "boss" | "levelup" | "won" | "lost";
export type { Lane, StepContent, Terrain } from "./trail";
export type LevelChoice = (typeof LEVEL_CHOICES)[number];
export type EndReason = "boss-defeated" | "partner-ko";

export interface PartnerState {
  readonly monsterId: string;
  readonly element: Element;
  readonly hp: number;
  /** Total max-HP gained from level-up choices. */
  readonly hpBonus: number;
  /** Total flat attack gained from level-up choices. */
  readonly attackBonus: number;
  readonly level: number;
  readonly xp: number;
}

export interface EncounterState {
  readonly kind: "wild" | "boss";
  readonly monsterId: string;
  readonly element: Element;
  readonly hp: number;
  readonly maxHp: number;
  /** True when the partner's element overpowers this monster. */
  readonly weak: boolean;
  readonly rounds: number;
}

export interface GameFlags {
  /** A monster landed on the previous step (pity for the next step). */
  readonly pityArmed: boolean;
  /** Fog Bank is armed for the next step. */
  readonly fogArmed: boolean;
  /** Echo Chamber reveals the next step's three lane contents. */
  readonly echoArmed: boolean;
  /** Adrenaline Surge doubles the next attack. */
  readonly adrenalineArmed: boolean;
}

export interface GameStats {
  readonly steps: number;
  readonly battles: number;
  readonly events: number;
  readonly rounds: number;
  readonly flees: number;
}

export interface GameState {
  readonly seed: string;
  readonly trail: Trail;
  /** Boss element drawn once for the run (seeded, independent of the starter). */
  readonly bossElement: Element;
  readonly phase: Phase;
  readonly lane: Lane;
  /** Steps taken, 0..MAX_STEPS. */
  readonly step: number;
  readonly terrain: Terrain;
  readonly partner: PartnerState;
  readonly encounter: EncounterState | null;
  readonly defeatedIds: readonly string[];
  readonly pendingLevelUps: number;
  readonly flags: GameFlags;
  readonly stats: GameStats;
  readonly turn: number;
  readonly endReason: EndReason | null;
}

export interface StepEvent {
  readonly kind: "step";
  readonly lane: Lane;
  readonly step: number;
  readonly terrain: Terrain;
  readonly content: StepContent;
  readonly monsterId: string | null;
  readonly eventId: EventId | null;
  readonly eventDef: EventDef | null;
  readonly xpGained: number;
  readonly pendingLevelUps: number;
  readonly bossStarted: boolean;
  readonly phaseAfter: Phase;
}

export interface AttackEvent extends StrikeOutcome {
  readonly kind: "attack";
  readonly target: "wild" | "boss";
  readonly round: number;
  readonly counter: number;
  readonly partnerHpBefore: number;
  readonly partnerHpAfter: number;
  readonly partnerMaxHp: number;
  readonly healed: number;
  readonly xpGained: number;
  readonly pendingLevelUps: number;
  readonly defeatedMonsterId: string | null;
  readonly bossStarted: boolean;
  readonly phaseAfter: Phase;
}

export interface FleeEvent {
  readonly kind: "flee";
  readonly target: "wild" | "boss";
  readonly xpGained: number;
  readonly pendingLevelUps: number;
  readonly phaseAfter: Phase;
}

export interface LevelUpEvent {
  readonly kind: "levelup";
  readonly choice: LevelChoice;
  readonly level: number;
  readonly attackBonus: number;
  readonly hpBonus: number;
  readonly maxHp: number;
  readonly hp: number;
  readonly pendingLevelUps: number;
  readonly phaseAfter: Phase;
}

export type GameEvent = StepEvent | AttackEvent | FleeEvent | LevelUpEvent;

export interface Transition<T extends GameEvent> {
  readonly state: GameState;
  readonly event: T;
}

const ZERO_STATS: GameStats = {
  steps: 0,
  battles: 0,
  events: 0,
  rounds: 0,
  flees: 0,
};

const ZERO_FLAGS: GameFlags = {
  pityArmed: false,
  fogArmed: false,
  echoArmed: false,
  adrenalineArmed: false,
};

export function partnerMaxHp(partner: PartnerState): number {
  return PARTNER_HP + partner.hpBonus;
}

function makePartner(monsterId: string): PartnerState {
  const starter = starterById(monsterId);
  return {
    monsterId: starter.monsterId,
    element: starter.element,
    hp: PARTNER_HP,
    hpBonus: 0,
    attackBonus: 0,
    level: 1,
    xp: 0,
  };
}

/** Start a run with a chosen starter partner (defaults to the Tide starter). */
export function newGame(seed: string, starterId: string = STARTERS[0].monsterId): GameState {
  return newGameWithRng(seed, makeRng(seed), starterId);
}

/** Start a run using a caller-owned RNG stream (the trail consumes it). */
export function newGameWithRng(
  seed: string,
  rng: Rng,
  starterId: string = STARTERS[0].monsterId,
): GameState {
  const trail = generateTrail(rng);
  // One extra draw after the corridor: the Boss element is random per run.
  const bossElement = ELEMENTS[randInt(rng, ELEMENTS.length)];
  return {
    seed,
    trail,
    bossElement,
    phase: "explore",
    lane: 1,
    step: 0,
    terrain: "pavement",
    partner: makePartner(starterId),
    encounter: null,
    defeatedIds: [],
    pendingLevelUps: 0,
    flags: ZERO_FLAGS,
    stats: ZERO_STATS,
    turn: 0,
    endReason: null,
  };
}

/** The three lane cells offered for the next step (null once the run is due). */
export function nextStepCells(state: GameState): readonly LaneCell[] | null {
  if (state.step >= MAX_STEPS) return null;
  return state.trail.lanes.map((cells) => cells[state.step]);
}

export interface LanePreview {
  readonly lane: Lane;
  readonly terrain: Terrain;
  /** Content type only when Echo Chamber is armed; otherwise null. */
  readonly content: StepContent | null;
}

/** What the lane picker shows: terrain always, content only under Echo. */
export function lanePreviews(state: GameState): readonly LanePreview[] | null {
  const cells = nextStepCells(state);
  if (!cells) return null;
  const mods = { pity: state.flags.pityArmed, fog: state.flags.fogArmed };
  return cells.map((cell, lane) => ({
    lane: lane as Lane,
    terrain: cell.terrain,
    content: state.flags.echoArmed ? contentForCell(cell, mods) : null,
  }));
}

function pickMonster(pick: number): { readonly monsterId: string; readonly element: Element } {
  const index = Math.min(MONSTERS.length - 1, Math.floor(pick * MONSTERS.length));
  const def = MONSTERS[index];
  return { monsterId: def.id, element: def.element };
}

/** Boss stats for the finale; weakness follows the wheel for the drawn element. */
function makeBoss(partner: PartnerState, bossElement: Element): EncounterState {
  const def = bossForElement(bossElement);
  return {
    kind: "boss",
    monsterId: def.id,
    element: def.element,
    hp: BOSS_HP,
    maxHp: BOSS_HP,
    weak: beats(partner.element, def.element),
    rounds: 0,
  };
}

/** Enter the Boss phase once the 30th step has fully resolved. */
function enterBossIfDue(state: GameState): GameState {
  if (state.phase !== "explore" || state.step < MAX_STEPS) return state;
  return {
    ...state,
    phase: "boss",
    encounter: makeBoss(state.partner, state.bossElement),
    flags: { ...state.flags, pityArmed: false, fogArmed: false, echoArmed: false },
  };
}

/** The phase after content settles: level-up first, then Boss, else explore. */
function settle(state: GameState): GameState {
  if (state.pendingLevelUps > 0) return { ...state, phase: "levelup" };
  return enterBossIfDue(state);
}

function grantXp(
  state: GameState,
  amount: number,
): { readonly partner: PartnerState; readonly pendingLevelUps: number } {
  if (amount <= 0) return { partner: state.partner, pendingLevelUps: state.pendingLevelUps };
  const xp = state.partner.xp + amount;
  const level = levelForXp(xp);
  const gained = Math.max(0, level - state.partner.level);
  return {
    partner: { ...state.partner, xp, level },
    pendingLevelUps: state.pendingLevelUps + gained,
  };
}

/**
 * Explore action: pick a lane, advance one step and resolve that cell's
 * monster / event / empty content. A monster step arms pity for the next one.
 */
export function advance(state: GameState, lane: Lane): Transition<StepEvent> {
  if (state.phase !== "explore") {
    throw new Error(`Cannot advance during phase "${state.phase}"`);
  }
  if (state.step >= MAX_STEPS) {
    throw new Error("The corridor is exhausted — the Boss is waiting");
  }
  if (!Number.isInteger(lane) || lane < 0 || lane > 2) {
    throw new Error(`Unknown lane: ${lane}`);
  }
  const cell = state.trail.lanes[lane][state.step];
  const content = contentForCell(cell, {
    pity: state.flags.pityArmed,
    fog: state.flags.fogArmed,
  });

  let next: GameState = {
    ...state,
    lane,
    step: state.step + 1,
    terrain: cell.terrain,
    phase: "explore",
    encounter: null,
    flags: {
      pityArmed: content === "monster",
      fogArmed: false,
      echoArmed: false,
      adrenalineArmed: state.flags.adrenalineArmed,
    },
    stats: { ...state.stats, steps: state.stats.steps + 1 },
    turn: state.turn + 1,
  };

  let monsterId: string | null = null;
  let eventDef: EventDef | null = null;
  let xpGained = 0;

  if (content === "monster") {
    const picked = pickMonster(cell.pick);
    monsterId = picked.monsterId;
    next = {
      ...next,
      phase: "battle",
      encounter: {
        kind: "wild",
        monsterId: picked.monsterId,
        element: picked.element,
        hp: WILD_HP,
        maxHp: WILD_HP,
        weak: beats(state.partner.element, picked.element),
        rounds: 0,
      },
      stats: { ...next.stats, battles: next.stats.battles + 1 },
    };
  } else if (content === "event") {
    eventDef = pickEvent(cell.terrain, cell.pick);
    next = { ...next, stats: { ...next.stats, events: next.stats.events + 1 } };
    if (eventDef.id === "heal-spring") {
      next = {
        ...next,
        partner: {
          ...next.partner,
          hp: Math.min(partnerMaxHp(next.partner), next.partner.hp + HEAL_SPRING_HEAL),
        },
      };
    } else if (eventDef.id === "adrenaline-surge") {
      next = { ...next, flags: { ...next.flags, adrenalineArmed: true } };
    } else if (eventDef.id === "fog-bank") {
      next = { ...next, flags: { ...next.flags, fogArmed: true } };
    } else if (eventDef.id === "echo-chamber") {
      next = { ...next, flags: { ...next.flags, echoArmed: true } };
    } else if (eventDef.id === "glimmer-find") {
      xpGained = GLIMMER_FIND_XP;
      const granted = grantXp(next, xpGained);
      next = { ...next, partner: granted.partner, pendingLevelUps: granted.pendingLevelUps };
    }
  }

  next = settle(next);
  return {
    state: next,
    event: {
      kind: "step",
      lane,
      step: next.step,
      terrain: cell.terrain,
      content,
      monsterId,
      eventId: eventDef?.id ?? null,
      eventDef,
      xpGained,
      pendingLevelUps: next.pendingLevelUps,
      bossStarted: next.phase === "boss",
      phaseAfter: next.phase,
    },
  };
}

/**
 * Attack action: one 2d6 strike, then the living monster counterattacks.
 * Wild hits and defeats feed XP; Boss rounds give none.
 */
export function attack(state: GameState, rng: Rng): Transition<AttackEvent> {
  const enc = state.encounter;
  if ((state.phase !== "battle" && state.phase !== "boss") || !enc) {
    throw new Error(`Cannot attack during phase "${state.phase}"`);
  }
  const outcome = rollStrike(
    state.partner.attackBonus,
    enc.hp,
    enc.weak,
    state.flags.adrenalineArmed,
    rng,
  );
  const partnerMax = partnerMaxHp(state.partner);
  let partner = state.partner;
  let pendingLevelUps = state.pendingLevelUps;
  let xpGained = 0;
  let healed = 0;
  let counter = 0;
  let defeatedMonsterId: string | null = null;
  let nextEncounter: EncounterState | null = null;
  let phaseAfter: Phase = enc.kind === "boss" ? "boss" : "battle";
  const stats: GameStats = { ...state.stats, rounds: state.stats.rounds + 1 };

  if (enc.kind === "wild") {
    xpGained = XP_PER_HIT + (outcome.defeated ? XP_ON_DEFEAT : 0);
    const granted = grantXp(state, xpGained);
    partner = granted.partner;
    pendingLevelUps = granted.pendingLevelUps;
  }

  if (outcome.defeated) {
    if (enc.kind === "wild") {
      defeatedMonsterId = enc.monsterId;
      healed = Math.max(0, Math.min(partnerMax - partner.hp, PARTNER_HEAL_AFTER_WIN));
      partner = { ...partner, hp: partner.hp + healed };
      phaseAfter = "explore";
    } else {
      phaseAfter = "won";
    }
  } else {
    counter = rollCounter(enc.kind === "boss" ? BOSS_COUNTER_BONUS : MONSTER_COUNTER_BONUS, rng);
    const hpAfter = Math.max(0, partner.hp - counter);
    partner = { ...partner, hp: hpAfter };
    nextEncounter = { ...enc, hp: outcome.hpAfter, rounds: enc.rounds + 1 };
    if (hpAfter === 0) {
      phaseAfter = "lost";
      nextEncounter = null;
    }
  }

  let next: GameState = {
    ...state,
    phase: phaseAfter,
    encounter: nextEncounter,
    partner,
    flags: { ...state.flags, adrenalineArmed: false },
    pendingLevelUps,
    stats,
    turn: state.turn + 1,
    endReason:
      phaseAfter === "won"
        ? "boss-defeated"
        : phaseAfter === "lost"
          ? "partner-ko"
          : state.endReason,
  };
  if (phaseAfter === "explore") next = settle(next);
  const defeatedIds =
    defeatedMonsterId && !next.defeatedIds.includes(defeatedMonsterId)
      ? [...next.defeatedIds, defeatedMonsterId]
      : next.defeatedIds;
  next = { ...next, defeatedIds };

  return {
    state: next,
    event: {
      kind: "attack",
      ...outcome,
      target: enc.kind,
      round: enc.rounds + 1,
      counter,
      partnerHpBefore: state.partner.hp,
      partnerHpAfter: partner.hp,
      partnerMaxHp: partnerMax,
      healed,
      xpGained,
      pendingLevelUps: next.pendingLevelUps,
      defeatedMonsterId,
      bossStarted: next.phase === "boss",
      phaseAfter: next.phase,
    },
  };
}

/**
 * Flee. A wild encounter always lets the partner escape for a little XP.
 * The Boss cannot be fled: there is no retreat from the finale.
 */
export function flee(state: GameState): Transition<FleeEvent> {
  const enc = state.encounter;
  if ((state.phase !== "battle" && state.phase !== "boss") || !enc) {
    throw new Error(`Cannot flee during phase "${state.phase}"`);
  }
  if (enc.kind === "boss") {
    throw new Error("The Boss cannot be fled — fight to the end");
  }

  const granted = grantXp(state, XP_ON_FLEE);
  let next: GameState = {
    ...state,
    phase: "explore",
    encounter: null,
    partner: granted.partner,
    pendingLevelUps: granted.pendingLevelUps,
    flags: { ...state.flags, adrenalineArmed: false },
    stats: { ...state.stats, flees: state.stats.flees + 1 },
    turn: state.turn + 1,
  };
  next = settle(next);
  return {
    state: next,
    event: {
      kind: "flee",
      target: "wild",
      xpGained: XP_ON_FLEE,
      pendingLevelUps: next.pendingLevelUps,
      phaseAfter: next.phase,
    },
  };
}

/** Spend one pending level-up on +2 attack or +4 max HP (and current HP). */
export function chooseLevelUp(state: GameState, choice: LevelChoice): Transition<LevelUpEvent> {
  if (state.phase !== "levelup" || state.pendingLevelUps <= 0) {
    throw new Error(`No level-up choice is pending in phase "${state.phase}"`);
  }
  if (!LEVEL_CHOICES.includes(choice)) {
    throw new Error(`Unknown level-up choice: ${String(choice)}`);
  }
  let partner = state.partner;
  if (choice === "attack") {
    partner = { ...partner, attackBonus: partner.attackBonus + ATTACK_PER_LEVEL };
  } else {
    const hpBonus = partner.hpBonus + HP_PER_LEVEL;
    const maxHp = PARTNER_HP + hpBonus;
    partner = { ...partner, hpBonus, hp: Math.min(maxHp, partner.hp + HP_PER_LEVEL) };
  }
  const pendingLevelUps = state.pendingLevelUps - 1;
  let next: GameState = {
    ...state,
    partner,
    pendingLevelUps,
    phase: pendingLevelUps > 0 ? "levelup" : "explore",
    turn: state.turn + 1,
  };
  if (pendingLevelUps === 0) next = settle(next);
  return {
    state: next,
    event: {
      kind: "levelup",
      choice,
      level: partner.level,
      attackBonus: partner.attackBonus,
      hpBonus: partner.hpBonus,
      maxHp: partnerMaxHp(partner),
      hp: partner.hp,
      pendingLevelUps: next.pendingLevelUps,
      phaseAfter: next.phase,
    },
  };
}
