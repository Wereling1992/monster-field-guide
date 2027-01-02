import { describe, expect, it } from "vitest";
import {
  ATTACK_PER_LEVEL,
  GLIMMER_FIND_XP,
  HP_PER_LEVEL,
  MAX_LEVEL,
  PARTNER_HP,
  XP_ON_DEFEAT,
  XP_ON_FLEE,
  XP_PER_HIT,
  XP_PER_LEVEL,
} from "../src/config";
import type { EncounterState } from "../src/engine/state";
import {
  advance,
  attack,
  chooseLevelUp,
  flee,
  partnerMaxHp,
  type GameState,
} from "../src/engine/state";
import { levelForXp } from "../src/engine/battle";
import { makeRng } from "../src/rng";
import { battleState, wildEncounter, withCells } from "./helpers/fixtures";

/** HP high enough that one strike cannot finish the creature. */
function tanky(overrides: Partial<EncounterState> = {}): EncounterState {
  return wildEncounter({ hp: 200, maxHp: 200, ...overrides });
}

describe("XP sources", () => {
  it("pays +1 for every wild hit", () => {
    const state = battleState({ encounter: tanky() });
    const { state: next, event } = attack(state, makeRng("xp-hit"));
    expect(event.xpGained).toBe(XP_PER_HIT);
    expect(next.partner.xp).toBe(XP_PER_HIT);
    expect(next.partner.level).toBe(1);
    expect(next.pendingLevelUps).toBe(0);
  });

  it("pays +8 for a wild defeat on top of the hit's +1", () => {
    const state = battleState({ encounter: wildEncounter({ hp: 1, maxHp: 200 }) });
    const { state: next, event } = attack(state, makeRng("xp-kill"));
    expect(event.xpGained).toBe(XP_PER_HIT + XP_ON_DEFEAT);
    expect(next.partner.xp).toBe(9);
  });

  it("pays +2 for a successful flee", () => {
    const { state, event } = flee(battleState({ encounter: tanky() }));
    expect(event.xpGained).toBe(XP_ON_FLEE);
    expect(state.partner.xp).toBe(2);
  });

  it("pays nothing for Boss rounds", () => {
    const state = battleState({
      encounter: { ...wildEncounter(), kind: "boss", hp: 500, maxHp: 500 },
      phase: "boss",
    });
    const { state: next, event } = attack(state, makeRng("boss-xp"));
    expect(event.xpGained).toBe(0);
    expect(next.partner.xp).toBe(0);
    expect(next.pendingLevelUps).toBe(0);
  });

  it("pays +2 for a Glimmer Find event", () => {
    // pavement, roll in the event band, pick 0.99 -> the last event (glimmer-find).
    const state = withCells(battleState(), { terrain: "pavement", roll: 0.2, pick: 0.999 });
    const clean: GameState = { ...state, phase: "explore", encounter: null, step: 0 };
    const { state: next, event } = advance(clean, 1);
    expect(event.eventId).toBe("glimmer-find");
    expect(event.xpGained).toBe(GLIMMER_FIND_XP);
    expect(next.partner.xp).toBe(GLIMMER_FIND_XP);
  });
});

describe("levels and pending upgrades", () => {
  it("crosses a level on the 10th XP and queues exactly one choice", () => {
    const state = battleState({ encounter: wildEncounter({ hp: 1, maxHp: 200 }) });
    const first = attack(state, makeRng("level-a"));
    // +9 XP is not enough for Lv2.
    expect(first.state.partner.level).toBe(1);
    expect(first.state.pendingLevelUps).toBe(0);

    const armed = { ...first.state, phase: "battle" as const, encounter: wildEncounter({ hp: 1, maxHp: 200 }) };
    const second = attack(armed, makeRng("level-b"));
    expect(second.state.partner.xp).toBe(18);
    expect(second.state.partner.level).toBe(2);
    expect(second.state.pendingLevelUps).toBe(1);
    // The level-up phase outranks the lanes until the choice is spent.
    expect(second.state.phase).toBe("levelup");
    expect(second.event.phaseAfter).toBe("levelup");
  });

  it("queues one choice per level crossed, then resolves them one at a time", () => {
    const state: GameState = {
      ...battleState({ encounter: wildEncounter({ hp: 1, maxHp: 200 }) }),
      partner: { ...battleState().partner!, xp: 19 },
    };
    const { state: next } = attack(state, makeRng("multi-level"));
    // 19 + 9 = 28 XP -> Lv3, two levels gained.
    expect(next.partner.level).toBe(3);
    expect(next.pendingLevelUps).toBe(2);

    const first = chooseLevelUp(next, "attack");
    expect(first.state.pendingLevelUps).toBe(1);
    expect(first.state.phase).toBe("levelup");
    expect(first.state.partner.attackBonus).toBe(ATTACK_PER_LEVEL);

    const second = chooseLevelUp(first.state, "hp");
    expect(second.state.pendingLevelUps).toBe(0);
    expect(second.state.phase).toBe("explore");
    expect(second.state.partner.hpBonus).toBe(HP_PER_LEVEL);
    expect(second.state.partner.hp).toBe(PARTNER_HP + HP_PER_LEVEL);
  });

  it("+2 attack raises the next strike's damage by exactly 2 per level (x2 weak)", () => {
    const base = battleState({ encounter: tanky() });
    const plain = attack(base, makeRng("same-roll"));
    const buffed = attack(
      { ...base, partner: { ...base.partner, attackBonus: 2 } },
      makeRng("same-roll"),
    );
    expect(buffed.event.raw).toBe(plain.event.raw);
    expect(buffed.event.damage - plain.event.damage).toBe(2 * plain.event.multiplier);
    expect(buffed.event.attackBonus).toBe(2);
  });

  it("+4 HP raises max HP and heals the difference", () => {
    const state: GameState = {
      ...battleState(),
      phase: "levelup",
      pendingLevelUps: 1,
      partner: { ...battleState().partner!, hp: 10, level: 2 },
    };
    const { state: next, event } = chooseLevelUp(state, "hp");
    expect(event.maxHp).toBe(PARTNER_HP + HP_PER_LEVEL);
    expect(next.partner.hpBonus).toBe(HP_PER_LEVEL);
    expect(next.partner.hp).toBe(10 + HP_PER_LEVEL);
    expect(partnerMaxHp(next.partner)).toBe(PARTNER_HP + HP_PER_LEVEL);
  });

  it("refuses a level-up when none is pending or the choice is unknown", () => {
    const state = battleState();
    expect(() => chooseLevelUp(state, "attack")).toThrow(/No level-up choice/);
    expect(() =>
      chooseLevelUp({ ...state, phase: "levelup", pendingLevelUps: 1 }, "magic" as never),
    ).toThrow(/Unknown level-up choice/);
  });

  it("caps the partner at Lv9", () => {
    const state: GameState = {
      ...battleState({ encounter: wildEncounter({ hp: 5, maxHp: 200 }) }),
      partner: { ...battleState().partner!, xp: 79, level: 8 },
    };
    const { state: next } = attack(state, makeRng("cap"));
    expect(next.partner.level).toBe(8 + 1);
    const capped = attack(
      { ...next, phase: "battle", encounter: wildEncounter({ hp: 1, maxHp: 300 }), pendingLevelUps: 0 },
      makeRng("cap-2"),
    );
    expect(capped.state.partner.level).toBe(MAX_LEVEL);
    expect(levelForXp(10_000)).toBe(MAX_LEVEL);
    expect(levelForXp(8 * XP_PER_LEVEL)).toBe(9);
    expect(levelForXp(8 * XP_PER_LEVEL - 1)).toBe(8);
  });

  it("does not re-queue a level that is already banked while a choice pends", () => {
    const state: GameState = {
      ...battleState({ encounter: wildEncounter({ hp: 1, maxHp: 200 }) }),
      partner: { ...battleState().partner!, xp: 10, level: 2 },
      pendingLevelUps: 1,
      phase: "battle",
    };
    const { state: next } = attack(state, makeRng("no-double"));
    expect(next.partner.level).toBe(2);
    expect(next.pendingLevelUps).toBe(1);
  });
});
