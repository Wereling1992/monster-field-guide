import { describe, expect, it } from "vitest";
import {
  BOSS_COUNTER_BONUS,
  EVENT_RATE_BY_TERRAIN,
  LANES,
  MAX_STEPS,
  MONSTER_COUNTER_BONUS,
  MONSTER_RATE_BY_TERRAIN,
  PARTNER_HP,
  STEP_EVENT_RATE,
  STEP_MONSTER_RATE,
  TERRAIN_RATES,
  WILD_HP,
} from "../src/config";
import { EVENTS } from "../src/data/events";
import { MONSTERS, STARTERS, beats, monsterById } from "../src/data/monsters";
import { levelForXp } from "../src/engine/battle";
import { rollCounter } from "../src/engine/battle";
import {
  advance,
  attack,
  flee,
  lanePreviews,
  newGame,
  newGameWithRng,
  partnerMaxHp,
} from "../src/engine/state";
import {
  TERRAINS,
  contentForCell,
  generateTrail,
  stepRates,
  type LaneCell,
} from "../src/engine/trail";
import { makeRng } from "../src/rng";
import { battleState, sequence, withCells } from "./helpers/fixtures";

const cell = (overrides: Partial<LaneCell> = {}): LaneCell => ({
  terrain: "pavement",
  roll: 0.99,
  pick: 0,
  ...overrides,
});

describe("three-lane corridor", () => {
  it("builds 3 lanes x 30 steps of terrain plus two pre-rolled uniforms", () => {
    const trail = generateTrail(makeRng("corridor"));
    expect(trail.lanes).toHaveLength(LANES);
    for (const lane of trail.lanes) {
      expect(lane).toHaveLength(MAX_STEPS);
      for (const c of lane) {
        expect(TERRAINS).toContain(c.terrain);
        expect(c.roll).toBeGreaterThanOrEqual(0);
        expect(c.roll).toBeLessThan(1);
        expect(c.pick).toBeGreaterThanOrEqual(0);
        expect(c.pick).toBeLessThan(1);
      }
    }
  });

  it("is reproducible for a seed and different across seeds", () => {
    expect(generateTrail(makeRng("seeded"))).toEqual(generateTrail(makeRng("seeded")));
    expect(generateTrail(makeRng("seeded"))).not.toEqual(generateTrail(makeRng("other")));
  });

  it("draws terrain at the locked rates (weighted means hit the headline rates)", () => {
    let monster = 0;
    let event = 0;
    for (const terrain of TERRAINS) {
      monster += TERRAIN_RATES[terrain] * MONSTER_RATE_BY_TERRAIN[terrain];
      event += TERRAIN_RATES[terrain] * EVENT_RATE_BY_TERRAIN[terrain];
    }
    expect(monster).toBeCloseTo(STEP_MONSTER_RATE, 6);
    expect(event).toBeCloseTo(STEP_EVENT_RATE, 1);
    const total = TERRAINS.reduce((sum, t) => sum + TERRAIN_RATES[t], 0);
    expect(total).toBeCloseTo(1, 6);

    // Empirical terrain mix over the whole corridor stays inside the locked band.
    const trail = generateTrail(makeRng("terrain-mix"));
    const counts: Record<string, number> = { pavement: 0, fringe: 0, water: 0 };
    for (const lane of trail.lanes) for (const c of lane) counts[c.terrain] += 1;
    const total2 = LANES * MAX_STEPS;
    expect(counts.fringe / total2).toBeGreaterThan(0.36);
    expect(counts.fringe / total2).toBeLessThan(0.48);
  });

  it("takes exactly one step per pick and records the landed terrain", () => {
    let state = newGame("stepping", "puddle-wisp");
    const cellAt = state.trail.lanes[2][0];
    const { state: next, event } = advance(state, 2);
    expect(next.step).toBe(1);
    expect(next.stats.steps).toBe(1);
    expect(next.lane).toBe(2);
    expect(next.terrain).toBe(cellAt.terrain);
    expect(event.step).toBe(1);
    expect(event.lane).toBe(2);
    expect(event.terrain).toBe(cellAt.terrain);
    state = next;
    expect(advance(state, 0).state.step).toBe(2);
  });

  it("refuses to step past the 30th step or during another phase", () => {
    const state = newGame("overrun", "puddle-wisp");
    expect(() => advance({ ...state, step: MAX_STEPS }, 1)).toThrow(/corridor is exhausted/);
    expect(() => advance({ ...state, phase: "battle" }, 1)).toThrow(/Cannot advance/);
    expect(() => advance(state, 3 as never)).toThrow(/Unknown lane/);
    expect(() => advance(state, 1.5 as never)).toThrow(/Unknown lane/);
  });
});

describe("per-step content roll", () => {
  it("splits monster / event / empty on the locked uniforms", () => {
    const mods = { pity: false, fog: false };
    expect(contentForCell(cell({ roll: 0.139 }), mods)).toBe("monster");
    expect(contentForCell(cell({ roll: 0.14 }), mods)).toBe("event");
    expect(contentForCell(cell({ roll: 0.279 }), mods)).toBe("event");
    expect(contentForCell(cell({ roll: 0.28 }), mods)).toBe("empty");
    expect(contentForCell(cell({ terrain: "fringe", roll: 0.18 }), mods)).toBe("monster");
    expect(contentForCell(cell({ terrain: "water", roll: 0.19 }), mods)).toBe("event");
  });

  it("arms pity after a monster step: the next step's monster rate drops to the 15% floor", () => {
    expect(stepRates("fringe", { pity: true, fog: false }).monster).toBeCloseTo(0.15, 6);
    expect(stepRates("pavement", { pity: true, fog: false }).monster).toBeCloseTo(0.15, 6);
    // Pity never lifts the rate above the terrain rate.
    expect(stepRates("water", { pity: false, fog: false }).monster).toBeCloseTo(0.17, 6);
    expect(stepRates("fringe", { pity: false, fog: true }).monster).toBeCloseTo(0.09, 6);
    expect(stepRates("pavement", { pity: true, fog: true }).monster).toBeCloseTo(0.05, 6);
  });

  it("applies pity on the step after a monster, then clears it", () => {
    // A fringe cell with roll 0.16: monster without pity (0.19), event with pity (0.15).
    const start = withCells(newGame("pity-run", "puddle-wisp"), { terrain: "fringe", roll: 0.16 });
    expect(contentForCell(start.trail.lanes[1][0], { pity: false, fog: false })).toBe("monster");
    expect(contentForCell(start.trail.lanes[1][0], { pity: true, fog: false })).toBe("event");

    const first = advance(withCells(start, { terrain: "fringe", roll: 0.01 }), 1);
    expect(first.event.content).toBe("monster");
    expect(first.state.flags.pityArmed).toBe(true);

    // Settle the encounter (the run is now past the monster step) and step again.
    const armed = { ...first.state, phase: "explore" as const, encounter: null };
    const second = advance(withCells(armed, { terrain: "fringe", roll: 0.16 }), 1);
    expect(second.event.content).toBe("event");
    expect(second.state.flags.pityArmed).toBe(false);
  });

  it("spawns a wild creature with locked HP and the element matchup from the table", () => {
    const state = withCells(newGame("roll-monster", "puddle-wisp"), { roll: 0.02, pick: 0.26 });
    const { state: next, event } = advance(state, 1);
    expect(event.content).toBe("monster");
    expect(next.phase).toBe("battle");
    const enc = next.encounter;
    expect(enc).not.toBeNull();
    expect(enc?.kind).toBe("wild");
    expect(enc?.hp).toBe(WILD_HP);
    expect(enc?.maxHp).toBe(WILD_HP);
    // pick 0.26 of six specimens -> index 1 (drain-koi, tide).
    expect(enc?.monsterId).toBe(MONSTERS[1].id);
    expect(enc?.weak).toBe(beats("tide", MONSTERS[1].element));
    expect(next.stats.battles).toBe(1);
  });

  it("rolls an event and applies its hard-coded effect", () => {
    const state = withCells(newGame("roll-event", "puddle-wisp"), {
      terrain: "pavement",
      roll: 0.2,
      pick: 0.0,
    });
    const { state: next, event } = advance(state, 1);
    expect(event.content).toBe("event");
    expect(event.eventId).toBe("heal-spring");
    expect(next.stats.events).toBe(1);
    expect(next.phase).toBe("explore");
  });

  it("an empty step just advances the counter", () => {
    const state = withCells(newGame("roll-empty", "puddle-wisp"), { roll: 0.9 });
    const { state: next, event } = advance(state, 0);
    expect(event.content).toBe("empty");
    expect(event.monsterId).toBeNull();
    expect(event.eventId).toBeNull();
    expect(next.phase).toBe("explore");
    expect(next.encounter).toBeNull();
    expect(next.stats.battles).toBe(0);
    expect(next.stats.events).toBe(0);
  });

  it("keeps every roll in exactly one bucket across the whole corridor", () => {
    const trail = generateTrail(makeRng("buckets"));
    let monsters = 0;
    let events = 0;
    let empty = 0;
    for (const lane of trail.lanes) {
      for (const c of lane) {
        const content = contentForCell(c, { pity: false, fog: false });
        if (content === "monster") monsters++;
        else if (content === "event") events++;
        else empty++;
      }
    }
    expect(monsters + events + empty).toBe(LANES * MAX_STEPS);
    // Two independent 90-cell samples land well inside a 12%-24% band.
    expect(monsters / (LANES * MAX_STEPS)).toBeGreaterThan(0.1);
    expect(monsters / (LANES * MAX_STEPS)).toBeLessThan(0.26);
  });
});

describe("starter choice", () => {
  it("offers one partner per element and starts the run with it", () => {
    expect(STARTERS.map((s) => s.element)).toEqual(["tide", "strata", "sporelume"]);
    for (const starter of STARTERS) {
      const state = newGame("starter", starter.monsterId);
      expect(state.partner.monsterId).toBe(starter.monsterId);
      expect(state.partner.element).toBe(starter.element);
      expect(state.partner.hp).toBe(PARTNER_HP);
      expect(state.partner.level).toBe(1);
      expect(state.partner.xp).toBe(0);
      expect(state.partner.attackBonus).toBe(0);
      expect(state.partner.hpBonus).toBe(0);
      expect(monsterById(starter.monsterId).element).toBe(starter.element);
    }
  });

  it("defaults to the Tide starter and rejects unknown partners", () => {
    expect(newGame("default").partner.monsterId).toBe(STARTERS[0].monsterId);
    expect(() => newGame("bad", "no-such-monster")).toThrow(/Unknown starter/);
  });

  it("builds the corridor from the caller's RNG stream", () => {
    const a = newGameWithRng("stream", makeRng("stream"), "moss-moth");
    const b = newGameWithRng("stream", makeRng("stream"), "moss-moth");
    expect(a).toEqual(b);
    expect(a.partner.element).toBe("sporelume");
  });

  it("exposes exactly three lane previews until the corridor is done", () => {
    const state = newGame("previews", "crevice-mite");
    const previews = lanePreviews(state);
    expect(previews).toHaveLength(3);
    expect(previews?.map((p) => p.lane)).toEqual([0, 1, 2]);
    for (const preview of previews ?? []) {
      expect(TERRAINS).toContain(preview.terrain);
      expect(preview.content).toBeNull();
    }
    expect(lanePreviews({ ...state, step: MAX_STEPS })).toBeNull();
  });

  it("reveals lane contents only while Echo Chamber is armed", () => {
    const state = withCells(newGame("echo", "crevice-mite"), { roll: 0.05 });
    const hidden = lanePreviews(state) ?? [];
    expect(hidden.every((p) => p.content === null)).toBe(true);
    const revealed =
      lanePreviews({ ...state, flags: { ...state.flags, echoArmed: true } }) ?? [];
    expect(revealed.every((p) => p.content === "monster")).toBe(true);
  });
});

describe("turn-based wild battle", () => {
  it("deals 2d6 x weakness and takes a 1d6+1 counter back", () => {
    const state = battleState({ encounter: { ...battleState().encounter!, hp: 60, maxHp: 60 } });
    const { state: next, event } = attack(state, makeRng("strike"));
    expect(event.kind).toBe("attack");
    expect(event.dice).toHaveLength(2);
    expect(event.damage).toBe((event.raw + 0) * 2);
    expect(event.counter).toBeGreaterThanOrEqual(1 + MONSTER_COUNTER_BONUS);
    expect(event.counter).toBeLessThanOrEqual(6 + MONSTER_COUNTER_BONUS);
    expect(event.partnerHpAfter).toBe(PARTNER_HP - event.counter);
    expect(next.partner.hp).toBe(event.partnerHpAfter);
    expect(next.phase).toBe("battle");
    expect(next.encounter?.hp).toBe(60 - event.damage);
  });

  it("uses x1 damage against a neutral matchup", () => {
    const state = battleState({ encounter: { ...battleState().encounter!, weak: false } });
    const { event } = attack(state, makeRng("neutral"));
    expect(event.weak).toBe(false);
    expect(event.multiplier).toBe(1);
    expect(event.damage).toBe(event.raw);
  });

  it("no longer lets the partner flee, but the wild Flee is safe and pays XP", () => {
    const state = battleState();
    const { state: next, event } = flee(state);
    expect(event.kind).toBe("flee");
    expect(event.target).toBe("wild");
    expect(event.xpGained).toBe(2);
    expect(next.partner.xp).toBe(2);
    expect(next.encounter).toBeNull();
    expect(next.phase).toBe("explore");
    expect(next.stats.flees).toBe(1);
    expect(() => flee({ ...state, encounter: null })).toThrow(/Cannot flee/);
  });

  it("ends the run when the partner's HP hits zero", () => {
    const state = battleState({
      encounter: { ...battleState().encounter!, hp: 60, maxHp: 60 },
      partner: { hp: 1 },
    });
    const { state: next, event } = attack(state, makeRng("ko"));
    expect(event.partnerHpAfter).toBe(0);
    expect(next.phase).toBe("lost");
    expect(next.endReason).toBe("partner-ko");
    expect(next.encounter).toBeNull();
    expect(next.partner.hp).toBe(0);
  });

  it("heals the partner a little after a wild victory and records the specimen once", () => {
    const state = battleState({
      encounter: { ...battleState().encounter!, hp: 1, maxHp: WILD_HP },
      partner: { hp: 10 },
    });
    const { state: next, event } = attack(state, makeRng("kill"));
    expect(event.defeated).toBe(true);
    expect(event.healed).toBe(8);
    expect(next.partner.hp).toBe(18);
    expect(next.defeatedIds).toEqual(["crevice-mite"]);
    expect(next.phase).toBe("explore");
    expect(next.encounter).toBeNull();

    const again = battleState({
      encounter: { ...battleState().encounter!, hp: 1, maxHp: WILD_HP },
      partner: { hp: 20 },
    });
    const second = attack({ ...again, defeatedIds: ["crevice-mite"] }, makeRng("kill-again"));
    expect(second.state.defeatedIds).toEqual(["crevice-mite"]);
  });

  it("never heals past the partner's max HP", () => {
    const state = battleState({
      encounter: { ...battleState().encounter!, hp: 1, maxHp: WILD_HP },
    });
    const { state: next, event } = attack(state, makeRng("full"));
    expect(event.healed).toBe(0);
    expect(next.partner.hp).toBe(PARTNER_HP);
    expect(partnerMaxHp(next.partner)).toBe(PARTNER_HP);
  });

  it("throws when attacking outside a live encounter", () => {
    const state = newGame("no-encounter");
    expect(() => attack(state, makeRng("x"))).toThrow(/Cannot attack/);
    expect(() => flee(state)).toThrow(/Cannot flee/);
  });

  it("rolls the counter as 1d6 + the locked bonus", () => {
    expect(rollCounter(MONSTER_COUNTER_BONUS, sequence(0))).toBe(1 + MONSTER_COUNTER_BONUS);
    expect(rollCounter(BOSS_COUNTER_BONUS, sequence(0.999))).toBe(6 + BOSS_COUNTER_BONUS);
  });
});

describe("level curve used by the engine", () => {
  it("maps XP to level with the 10-XP step and the Lv9 cap", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(9)).toBe(1);
    expect(levelForXp(10)).toBe(2);
    expect(levelForXp(29)).toBe(3);
    expect(levelForXp(80)).toBe(9);
    expect(levelForXp(10_000)).toBe(9);
  });
});

describe("hard-coded event pool wiring", () => {
  it("ships exactly the five first-release events, all English text", () => {
    expect(EVENTS.map((e) => e.id)).toEqual([
      "heal-spring",
      "adrenaline-surge",
      "fog-bank",
      "echo-chamber",
      "glimmer-find",
    ]);
    for (const event of EVENTS) {
      expect(event.name.length).toBeGreaterThan(0);
      expect(event.effect.length).toBeGreaterThan(0);
      expect(event.description.length).toBeGreaterThan(0);
    }
  });
});
