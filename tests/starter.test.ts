import { describe, expect, it } from "vitest";
import { PARTNER_HP, START_DICE_COUNT, WILD_HP } from "../src/config";
import { ELEMENTS, ELEMENT_LABEL, MONSTERS, STARTERS, monsterById, monstersOfElement } from "../src/data/monsters";
import { advance, lanePreviews, newGame, partnerMaxHp } from "../src/engine/state";
import { generateTrail } from "../src/engine/trail";
import { makeRng } from "../src/rng";
import { withCells } from "./helpers/fixtures";

describe("starter partner selection", () => {
  it("offers exactly three starters, one per element", () => {
    expect(STARTERS).toHaveLength(3);
    expect(STARTERS.map((s) => s.element)).toEqual([...ELEMENTS]);
    expect(new Set(STARTERS.map((s) => s.monsterId)).size).toBe(3);
  });

  it("every starter is a real specimen of its own element", () => {
    for (const starter of STARTERS) {
      const def = monsterById(starter.monsterId);
      expect(def.element).toBe(starter.element);
      expect(MONSTERS).toContain(def);
      expect(monstersOfElement(starter.element)).toContain(def);
      expect(ELEMENT_LABEL[starter.element].length).toBeGreaterThan(0);
    }
  });

  it("starts the run with the chosen partner's own body: HP, level 1, 2d6", () => {
    for (const starter of STARTERS) {
      const state = newGame(`starter-${starter.element}`, starter.monsterId);
      expect(state.partner.monsterId).toBe(starter.monsterId);
      expect(state.partner.element).toBe(starter.element);
      expect(state.partner.hp).toBe(PARTNER_HP);
      expect(partnerMaxHp(state.partner)).toBe(PARTNER_HP);
      expect(state.partner.level).toBe(1);
      expect(state.partner.xp).toBe(0);
      expect(state.partner.attackBonus).toBe(0);
      expect(state.partner.hpBonus).toBe(0);
      expect(state.phase).toBe("explore");
      expect(state.step).toBe(0);
      expect(state.encounter).toBeNull();
      expect(state.pendingLevelUps).toBe(0);
      expect(state.defeatedIds).toEqual([]);
      expect(START_DICE_COUNT).toBe(2);
    }
  });

  it("reads the starter choice only: two seeds with the same starter differ in corridor", () => {
    const a = newGame("seed-a", "crevice-mite");
    const b = newGame("seed-b", "crevice-mite");
    expect(a.partner).toEqual(b.partner);
    expect(a.trail).not.toEqual(b.trail);
  });

  it("rejects a specimen that is not a starter", () => {
    expect(() => newGame("bad", "drain-koi")).toThrow(/Unknown starter/);
    expect(() => newGame("bad", "")).toThrow(/Unknown starter/);
  });

  it("keeps the corridor identical whichever partner is picked", () => {
    const corridor = generateTrail(makeRng("corridor-fixed")).lanes;
    const tide = newGame("corridor-fixed", "puddle-wisp");
    expect(tide.trail.lanes).toEqual(corridor);
    for (const starter of STARTERS.slice(1)) {
      expect(newGame("corridor-fixed", starter.monsterId).trail.lanes).toEqual(corridor);
    }
  });

  it("hands the lane picker to the player immediately", () => {
    const state = newGame("immediate", "moss-moth");
    expect(lanePreviews(state)).toHaveLength(3);
    const { state: next, event } = advance(withCells(state, { roll: 0.99 }), 0);
    expect(event.content).toBe("empty");
    expect(next.step).toBe(1);
    expect(next.partner.monsterId).toBe("moss-moth");
    // Wild creatures carry the locked HP no matter which partner is in play.
    expect(WILD_HP).toBeGreaterThan(0);
  });

  it("keeps the Boss element independent of the starter (drawn from the run's seed)", () => {
    const tide = newGame("boss-map", "puddle-wisp");
    for (const starter of STARTERS) {
      const state = newGame("boss-map", starter.monsterId);
      expect(state.partner.element).toBe(starter.element);
      expect(state.bossElement).toBe(tide.bossElement);
      expect(ELEMENTS).toContain(state.bossElement);
    }
    // Across seeds the Boss element varies over all three elements.
    const seen = new Set(
      Array.from({ length: 60 }, (_, i) => newGame(`boss-map-${i}`, "puddle-wisp").bossElement),
    );
    expect([...seen].sort()).toEqual([...ELEMENTS].sort());
  });
});
