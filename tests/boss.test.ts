import { describe, expect, it } from "vitest";
import {
  BOSS_COUNTER_BONUS,
  BOSS_HP,
  MAX_STEPS,
  PARTNER_HP,
} from "../src/config";
import {
  ELEMENTS,
  MONSTERS,
  STARTERS,
  beats,
  bossForElement,
  monsterById,
  monstersOfElement,
} from "../src/data/monsters";
import { advance, attack, flee, newGame, type GameState } from "../src/engine/state";
import { makeRng } from "../src/rng";
import { battleState, bossEncounter, partner, wildEncounter, withCells } from "./helpers/fixtures";

/** A run parked on the final step with the corridor about to end. */
function lastStep(starterId = STARTERS[0].monsterId): GameState {
  const base = newGame("boss-trigger", starterId);
  return withCells(
    { ...base, step: MAX_STEPS - 1, stats: { ...base.stats, steps: MAX_STEPS - 1 } },
    { roll: 0.99 },
  );
}

describe("Boss trigger", () => {
  it("enters the Boss phase once the 30th step resolves", () => {
    const before = lastStep();
    const { state: next, event } = advance(before, 1);
    expect(next.step).toBe(MAX_STEPS);
    expect(event.bossStarted).toBe(true);
    expect(next.phase).toBe("boss");
    const boss = next.encounter;
    expect(boss).not.toBeNull();
    expect(boss?.kind).toBe("boss");
    expect(boss?.hp).toBe(BOSS_HP);
    expect(boss?.maxHp).toBe(BOSS_HP);
  });

  it("waits for the level-up choice before starting the Boss", () => {
    const state: GameState = { ...lastStep(), pendingLevelUps: 1, phase: "levelup" };
    const { state: next } = advance({ ...state, phase: "explore" }, 1);
    expect(next.phase).toBe("levelup");
    expect(next.encounter).toBeNull();
    expect(next.step).toBe(MAX_STEPS);
  });

  it("draws the Boss element randomly per run, independent of the starter", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const state = newGame(`boss-draw-${i}`, STARTERS[i % STARTERS.length].monsterId);
      expect(ELEMENTS).toContain(state.bossElement);
      seen.add(state.bossElement);
    }
    expect([...seen].sort()).toEqual([...ELEMENTS].sort());
    // Reproducible from the seed: same seed → same Boss element for any starter.
    const tide = newGame("boss-fixed", STARTERS[0].monsterId);
    const strata = newGame("boss-fixed", STARTERS[1].monsterId);
    expect(tide.bossElement).toBe(strata.bossElement);
    expect(tide.trail.lanes).toEqual(strata.trail.lanes);
  });

  it("makes the Boss the last creature of the drawn element, with weakness from the wheel", () => {
    for (const starter of STARTERS) {
      for (const bossElement of ELEMENTS) {
        const base = lastStep(starter.monsterId);
        const { state } = advance({ ...base, bossElement }, 2);
        const boss = state.encounter;
        expect(boss).not.toBeNull();
        expect(boss?.kind).toBe("boss");
        expect(boss?.element).toBe(bossElement);
        expect(boss?.monsterId).toBe(bossForElement(bossElement).id);
        expect(monsterById(boss!.monsterId).element).toBe(bossElement);
        expect(boss?.weak).toBe(beats(starter.element, bossElement));
      }
    }
  });

  it("picks the last creature of each element as that element's Boss", () => {
    for (const element of ELEMENTS) {
      const options = monstersOfElement(element);
      expect(bossForElement(element)).toBe(options[options.length - 1]);
      expect(MONSTERS).toContain(bossForElement(element));
    }
  });

  it("locks the Boss numbers inside the approved band", () => {
    expect(BOSS_HP).toBeGreaterThanOrEqual(90);
    expect(BOSS_HP).toBeLessThanOrEqual(120);
    expect(BOSS_COUNTER_BONUS).toBe(4);
    // 1d6 + 4 -> mean 7.5, range 5..10.
    expect(1 + BOSS_COUNTER_BONUS).toBe(5);
    expect(6 + BOSS_COUNTER_BONUS).toBe(10);
  });
});

describe("Boss battle", () => {
  it("offers only Attack: fleeing the Boss throws", () => {
    const state = battleState({ encounter: bossEncounter(), phase: "boss" });
    expect(() => flee(state)).toThrow(/Boss cannot be fled/);
    expect(state.phase).toBe("boss");
    expect(state.encounter?.kind).toBe("boss");
  });

  it("counterattacks with 1d6+4 and deals no XP", () => {
    const state = battleState({ encounter: bossEncounter(), phase: "boss" });
    const { state: next, event } = attack(state, makeRng("boss-round"));
    expect(event.target).toBe("boss");
    expect(event.xpGained).toBe(0);
    expect(event.counter).toBeGreaterThanOrEqual(5);
    expect(event.counter).toBeLessThanOrEqual(10);
    expect(next.partner.hp).toBe(PARTNER_HP - event.counter);
    expect(next.partner.xp).toBe(0);
    expect(next.phase).toBe("boss");
    expect(event.phaseAfter).toBe("boss");
  });

  it("deals double damage on the Boss's weak point", () => {
    const state = battleState({ encounter: bossEncounter(), phase: "boss" });
    const { event } = attack(state, makeRng("boss-weak"));
    expect(event.weak).toBe(true);
    expect(event.multiplier).toBe(2);
    expect(event.damage).toBe(event.raw * 2);
  });

  it("winning the Boss ends the run as boss-defeated", () => {
    const state = battleState({
      encounter: bossEncounter({ hp: 1, maxHp: 110 }),
      phase: "boss",
    });
    const { state: next, event } = attack(state, makeRng("boss-win"));
    expect(event.defeated).toBe(true);
    expect(event.phaseAfter).toBe("won");
    expect(next.phase).toBe("won");
    expect(next.endReason).toBe("boss-defeated");
    expect(next.encounter).toBeNull();
    // Boss defeats stay out of the journal: only wild creatures are recorded.
    expect(next.defeatedIds).toEqual([]);
  });

  it("losing the Boss is the bump-wall ending, not a journal entry", () => {
    const state = battleState({
      encounter: bossEncounter({ hp: 500, maxHp: 500 }),
      partner: { hp: 1 },
      phase: "boss",
    });
    const { state: next, event } = attack(state, makeRng("boss-loss"));
    expect(event.phaseAfter).toBe("lost");
    expect(next.phase).toBe("lost");
    expect(next.endReason).toBe("partner-ko");
    expect(next.encounter).toBeNull();
    expect(next.defeatedIds).toEqual([]);
  });

  it("cannot attack a stale Boss phase without an encounter", () => {
    const state = battleState({ encounter: bossEncounter(), phase: "boss" });
    expect(() => attack({ ...state, encounter: null }, makeRng("stale"))).toThrow(/Cannot attack/);
  });
});

describe("Boss weakness follows the normal element wheel", () => {
  it("the partner holds the weak point only when its element beats the Boss — otherwise it strikes neutral", () => {
    let weakCases = 0;
    let neutralCases = 0;
    for (const partnerElement of ELEMENTS) {
      for (const bossElement of ELEMENTS) {
        const expected = beats(partnerElement, bossElement);
        const state = battleState({
          encounter: bossEncounter({ element: bossElement }, partnerElement),
          partner: { element: partnerElement },
          phase: "boss",
        });
        expect(state.encounter?.weak).toBe(expected);
        const { event } = attack(state, makeRng(`wheel-${partnerElement}-${bossElement}`));
        expect(event.weak).toBe(expected);
        expect(event.multiplier).toBe(expected ? 2 : 1);
        expect(event.damage).toBe(event.raw * (expected ? 2 : 1));
        if (expected) weakCases++;
        else neutralCases++;
      }
    }
    // Tide > Strata > Sporelume > Tide: 3 beating pairs, 6 neutral pairs.
    expect(weakCases).toBe(3);
    expect(neutralCases).toBe(6);
  });

  it("a Boss whose element beats the partner still hits the partner with its 1d6+4 counter", () => {
    const state = battleState({
      encounter: bossEncounter({ element: "sporelume" }, "tide"),
      partner: { element: "tide" },
      phase: "boss",
    });
    expect(beats("sporelume", "tide")).toBe(true);
    expect(state.encounter?.weak).toBe(false);
    const { event } = attack(state, makeRng("boss-beats-partner"));
    expect(event.multiplier).toBe(1);
    expect(event.counter).toBeGreaterThanOrEqual(5);
    expect(event.counter).toBeLessThanOrEqual(10);
  });

  it("a partner defeated before the Boss keeps the run lost", () => {
    const lost: GameState = {
      ...battleState({ encounter: wildEncounter({ hp: 500, maxHp: 500 }), partner: partner({ hp: 1 }) }),
      step: MAX_STEPS,
    };
    const { state: next } = attack(lost, makeRng("pre-boss-ko"));
    expect(next.phase).toBe("lost");
    expect(next.endReason).toBe("partner-ko");
    expect(() => advance(next, 1)).toThrow(/Cannot advance/);
  });
});
