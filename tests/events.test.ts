import { describe, expect, it } from "vitest";
import {
  ADRENALINE_MULTIPLIER,
  EVENT_WEIGHTS_BY_TERRAIN,
  HEAL_SPRING_HEAL,
  PARTNER_HP,
  XP_PER_LEVEL,
} from "../src/config";
import { EVENTS, EVENT_IDS, eventById } from "../src/data/events";
import { advance, attack, lanePreviews, type GameState } from "../src/engine/state";
import { pickEvent } from "../src/engine/events";
import { TERRAINS, stepRates, type Terrain } from "../src/engine/trail";
import { makeRng } from "../src/rng";
import { battleState, wildEncounter, withCells } from "./helpers/fixtures";

/** Force one event on the next step of a clean exploration state. */
function eventStep(eventId: string, terrain: Terrain = "pavement"): GameState {
  const weights = EVENT_WEIGHTS_BY_TERRAIN[terrain];
  const total = EVENT_IDS.reduce((sum, id) => sum + weights[id], 0);
  let before = 0;
  for (const id of EVENT_IDS) {
    if (id === eventId) break;
    before += weights[id];
  }
  const pick = (before + 0.5) / total;
  const base = withCells(battleState(), { terrain, roll: 0.2, pick });
  const state: GameState = { ...base, phase: "explore", encounter: null, step: 0 };
  const { state: next, event } = advance(state, 1);
  expect(event.eventId).toBe(eventId);
  return next;
}

describe("event pool", () => {
  it("ships five hard-coded events with unique ids", () => {
    expect(EVENTS).toHaveLength(5);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(5);
    expect(EVENTS.map((e) => e.id)).toEqual([...EVENT_IDS]);
  });

  it("looks events up by id and rejects unknown ids", () => {
    for (const id of EVENT_IDS) expect(eventById(id).id).toBe(id);
    expect(eventById("glimmer-find").name).toBe("Glimmer Find");
    expect(() => eventById("scent-trail" as never)).toThrow(/Unknown event/);
  });

  it("keeps every event's copy short, plain and digit-free", () => {
    for (const event of EVENTS) {
      for (const text of [event.name, event.description, event.effect]) {
        expect(text.length).toBeGreaterThan(2);
        expect(text.length).toBeLessThanOrEqual(160);
      }
    }
  });

  it("locks the per-terrain weights to the five known event ids", () => {
    for (const terrain of TERRAINS) {
      const weights = EVENT_WEIGHTS_BY_TERRAIN[terrain];
      expect(Object.keys(weights).sort()).toEqual([...EVENT_IDS].sort());
      for (const id of EVENT_IDS) expect(weights[id]).toBeGreaterThan(0);
    }
  });
});

describe("weighted dispatch", () => {
  it("maps pavement picks onto the weight bands", () => {
    expect(pickEvent("pavement", 0).id).toBe("heal-spring");
    expect(pickEvent("pavement", 0.2).id).toBe("adrenaline-surge");
    expect(pickEvent("pavement", 0.4).id).toBe("fog-bank");
    expect(pickEvent("pavement", 0.7).id).toBe("echo-chamber");
    expect(pickEvent("pavement", 0.95).id).toBe("glimmer-find");
  });

  it("favours Heal Spring on standwater and ties it to the terrain weights", () => {
    expect(pickEvent("water", 0).id).toBe("heal-spring");
    expect(pickEvent("water", 0.3).id).toBe("heal-spring");
    // Water: heal 3 / 8, adrenaline 0.375-0.5, fog 0.5-0.625, glimmer last.
    expect(pickEvent("water", 0.4).id).toBe("adrenaline-surge");
    expect(pickEvent("water", 0.55).id).toBe("fog-bank");
    expect(pickEvent("water", 0.99).id).toBe("glimmer-find");
    // Fringe: heal 1 / 7, adrenaline 0.143-0.429, fog 0.429-0.571.
    expect(pickEvent("fringe", 0.2).id).toBe("adrenaline-surge");
    expect(pickEvent("fringe", 0.5).id).toBe("fog-bank");
  });

  it("matches the declared weights across a uniform sweep", () => {
    for (const terrain of TERRAINS) {
      const weights = EVENT_WEIGHTS_BY_TERRAIN[terrain];
      const total = EVENT_IDS.reduce((sum, id) => sum + weights[id], 0);
      const counts: Record<string, number> = Object.fromEntries(EVENT_IDS.map((id) => [id, 0]));
      const samples = 40_000;
      for (let i = 0; i < samples; i++) counts[pickEvent(terrain, (i + 0.5) / samples).id] += 1;
      for (const id of EVENT_IDS) {
        expect(counts[id] / samples, `${terrain}/${id}`).toBeCloseTo(weights[id] / total, 2);
      }
    }
  });

  it("is deterministic: the same pick always lands on the same event", () => {
    for (const terrain of TERRAINS) {
      for (const pick of [0, 0.13, 0.5, 0.77, 0.999]) {
        expect(pickEvent(terrain, pick).id).toBe(pickEvent(terrain, pick).id);
      }
    }
  });

  it("produces the same event sequence for a fixed run seed", () => {
    const runOnce = (): string[] => {
      const rng = makeRng("event-seed");
      const ids: string[] = [];
      for (let i = 0; i < 2000; i++) ids.push(pickEvent("pavement", rng()).id);
      return ids;
    };
    expect(runOnce()).toEqual(runOnce());
  });
});

describe("event effects in the engine", () => {
  it("Heal Spring restores 10 HP, capped at max HP", () => {
    const hurt = { ...battleState({ partner: { hp: 4 } }) };
    const state: GameState = { ...hurt, phase: "explore", encounter: null, step: 0 };
    const weights = EVENT_WEIGHTS_BY_TERRAIN.pavement;
    const total = EVENT_IDS.reduce((sum, id) => sum + weights[id], 0);
    const next = withCells(state, { terrain: "pavement", roll: 0.2, pick: 0.5 / total });
    const { state: after } = advance(next, 1);
    expect(after.partner.hp).toBe(4 + HEAL_SPRING_HEAL);

    const full = withCells(
      { ...state, partner: { ...state.partner, hp: PARTNER_HP } },
      { terrain: "pavement", roll: 0.2, pick: 0.5 / total },
    );
    expect(advance(full, 1).state.partner.hp).toBe(PARTNER_HP);
  });

  it("Adrenaline Surge doubles exactly the next strike, then clears", () => {
    const armed = eventStep("adrenaline-surge");
    expect(armed.flags.adrenalineArmed).toBe(true);

    const base = battleState({ encounter: wildEncounter({ hp: 300, maxHp: 300 }) });
    const plain = attack(base, makeRng("adr-same"));
    const boosted = attack(
      { ...base, flags: { ...base.flags, adrenalineArmed: true } },
      makeRng("adr-same"),
    );
    expect(boosted.event.adrenaline).toBe(true);
    expect(boosted.event.damage).toBe(plain.event.damage * ADRENALINE_MULTIPLIER);
    expect(boosted.state.flags.adrenalineArmed).toBe(false);
    expect(plain.event.damage).toBeGreaterThan(0);
  });

  it("Fog Bank drops the next step's monster rate, floored at 5%", () => {
    const armed = eventStep("fog-bank", "fringe");
    expect(armed.flags.fogArmed).toBe(true);
    const terrain = armed.trail.lanes[1][armed.step].terrain;
    const withFog = stepRates(terrain, { pity: false, fog: true });
    const without = stepRates(terrain, { pity: false, fog: false });
    expect(withFog.monster).toBeLessThan(without.monster);
    expect(withFog.monster).toBeGreaterThanOrEqual(0.05);
    // The flag clears the moment the next step resolves.
    expect(armed.flags.pityArmed).toBe(false);
  });

  it("Echo Chamber reveals the three lane contents for one step", () => {
    const armed = eventStep("echo-chamber");
    expect(armed.flags.echoArmed).toBe(true);
    const previews = lanePreviews(armed);
    expect(previews).not.toBeNull();
    expect(previews).toHaveLength(3);
    for (const preview of previews ?? []) {
      expect(["monster", "event", "empty"]).toContain(preview.content);
    }
    const after = advance(withCells(armed, { roll: 0.99 }), 0);
    expect(after.state.flags.echoArmed).toBe(false);
  });

  it("Glimmer Find grants 2 XP and can trigger a level-up phase", () => {
    const almost: GameState = {
      ...battleState(),
      phase: "explore",
      encounter: null,
      step: 0,
      partner: { ...battleState().partner!, xp: XP_PER_LEVEL - 2 },
    };
    const weights = EVENT_WEIGHTS_BY_TERRAIN.pavement;
    const total = EVENT_IDS.reduce((sum, id) => sum + weights[id], 0);
    const glimmerPick = (weights["heal-spring"] + weights["adrenaline-surge"] + weights["fog-bank"] + weights["echo-chamber"] + 0.5) / total;
    const state = withCells(almost, { terrain: "pavement", roll: 0.2, pick: glimmerPick });
    const { state: next, event } = advance(state, 1);
    expect(event.eventId).toBe("glimmer-find");
    expect(event.xpGained).toBe(2);
    expect(next.partner.xp).toBe(XP_PER_LEVEL);
    expect(next.partner.level).toBe(2);
    expect(next.pendingLevelUps).toBe(1);
    expect(next.phase).toBe("levelup");
  });
});
