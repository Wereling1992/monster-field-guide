import { describe, expect, it } from "vitest";
import {
  CAPTURE_DC,
  D6_SIDES,
  D20_SIDES,
  ENCOUNTER_CHANCE,
  FRINGE_TILE_COUNT,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAX_DICE_COUNT,
  MONSTER_HP,
  PAVEMENT_TILE_COUNT,
  TILE_COUNT,
  WATER_TILE_COUNT,
} from "../src/config";
import {
  ELEMENTS,
  MONSTERS,
  beats,
  monsterById,
  monstersOfElement,
  type Element,
} from "../src/data/monsters";
import {
  damageMultiplier,
  diceCountFor,
  resolveStrike,
  rollStance,
  strikeOnce,
} from "../src/engine/battle";
import { resolveCapture, rollCapture } from "../src/engine/capture";
import { rollDie, rollD20, rollD6, sumDice } from "../src/engine/dice";
import { rollEncounter } from "../src/engine/encounter";
import {
  generateMap,
  inBounds,
  markVisited,
  stepPath,
  terrainCounts,
  tileAt,
  tileCoordinate,
  tileIndex,
  tileSight,
  type Heading,
} from "../src/engine/map";
import {
  attemptCapture,
  diceCount,
  movePlayer,
  newGame,
  newGameWithRng,
  strikeMonster,
  type GameState,
} from "../src/engine/state";
import { distinctElements, hasWon } from "../src/engine/win";
import { makeRng } from "../src/rng";

/** RNG that returns the supplied values in order, then zero. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++] ?? 0;
}

/** RNG that makes a d20 land exactly on `die` (1..20). */
function d20Roll(die: number): () => number {
  return () => (die - 0.5) / D20_SIDES;
}

function findEncounter(seed = "np-mc-0"): {
  state: GameState;
  rng: () => number;
  moves: number;
} {
  const rng = makeRng(seed);
  let state = newGameWithRng(seed, rng);
  const headings: Heading[] = ["e", "s", "w", "n"];
  for (let i = 0; i < 2000 && state.phase === "explore"; i++) {
    state = movePlayer(state, headings[i % headings.length], rng).state;
    if (state.phase === "battle") return { state, rng, moves: i + 1 };
  }
  throw new Error(`No encounter found for seed ${seed}`);
}

function captureReady(
  capturedElements: readonly Element[],
  monsterId = "puddle-wisp",
  rounds = 3,
  seed = "capture-fixture",
): GameState {
  const base = newGame(seed);
  const def = monsterById(monsterId);
  return {
    ...base,
    phase: "capture",
    encounter: {
      monsterId: def.id,
      element: def.element,
      hp: 0,
      maxHp: MONSTER_HP,
      stance: "tide",
      weak: beats("tide", def.element),
      rounds,
    },
    captured: capturedElements.map((element, i) => ({
      monsterId: monstersOfElement(element)[0].id,
      element,
      sight: tileSight(base.player.x, base.player.y),
      atMove: base.stats.moves,
      atRound: 1,
      atTurn: i + 1,
    })),
  };
}

describe("locked L1 constants", () => {
  it("keeps the exact rule values from the brief", () => {
    expect([MAP_WIDTH, MAP_HEIGHT, TILE_COUNT]).toEqual([8, 6, 48]);
    expect([FRINGE_TILE_COUNT, PAVEMENT_TILE_COUNT, WATER_TILE_COUNT]).toEqual([20, 14, 14]);
    expect(FRINGE_TILE_COUNT / TILE_COUNT).toBeCloseTo(0.4167, 3);
    expect(ENCOUNTER_CHANCE).toBe(0.4);
    expect(MONSTER_HP).toBe(36);
    expect(CAPTURE_DC).toBe(15);
    expect(MAX_DICE_COUNT).toBe(4);
    expect(D6_SIDES).toBe(6);
    expect(D20_SIDES).toBe(20);
  });

  it("has six specimens, two per element, all with usable fallback text", () => {
    expect(MONSTERS).toHaveLength(6);
    for (const element of ELEMENTS) expect(monstersOfElement(element)).toHaveLength(2);
    for (const monster of MONSTERS) {
      expect(monster.name.length).toBeGreaterThan(1);
      expect(monster.blurb.length).toBeLessThanOrEqual(60);
      expect(monster.blurb).not.toMatch(/[0-9]/);
    }
  });
});

describe("map generation", () => {
  it("builds 8x6 with exactly 20 fringe, 14 pavement and 14 water", () => {
    for (let i = 0; i < 25; i++) {
      const seed = `map-${i}`;
      const map = generateMap(makeRng(seed), seed);
      expect(map.width).toBe(8);
      expect(map.height).toBe(6);
      expect(map.tiles).toHaveLength(48);
      expect(terrainCounts(map)).toEqual({ pavement: 14, fringe: 20, water: 14 });
      expect(map.tiles.every((t) => inBounds(t.x, t.y))).toBe(true);
      for (let y = 0; y < 6; y++) {
        for (let x = 0; x < 8; x++) {
          const t = tileAt(map, x, y);
          expect(t.x).toBe(x);
          expect(t.y).toBe(y);
        }
      }
    }
  });

  it("starts on a visited pavement tile and is deterministic per seed", () => {
    const a = generateMap(makeRng("same-seed"), "same-seed");
    const b = generateMap(makeRng("same-seed"), "same-seed");
    const c = generateMap(makeRng("other-seed"), "other-seed");
    expect(a.tiles.map((t) => t.terrain)).toEqual(b.tiles.map((t) => t.terrain));
    expect(a.start).toEqual(b.start);
    expect(tileAt(a, a.start.x, a.start.y).terrain).toBe("pavement");
    expect(tileAt(a, a.start.x, a.start.y).visited).toBe(true);
    expect(a.tiles.map((t) => t.terrain)).not.toEqual(c.tiles.map((t) => t.terrain));
  });

  it("throws on out-of-bounds tiles", () => {
    const map = generateMap(makeRng("bounds"), "bounds");
    expect(() => tileAt(map, -1, 0)).toThrow();
    expect(() => tileAt(map, 8, 0)).toThrow();
    expect(() => tileAt(map, 0, 6)).toThrow();
  });

  it("walks a heading and bounces off the edges", () => {
    expect(stepPath({ x: 2, y: 2 }, "e", 3)).toEqual([
      { x: 3, y: 2 },
      { x: 4, y: 2 },
      { x: 5, y: 2 },
    ]);
    expect(stepPath({ x: 0, y: 0 }, "w", 2)).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
    expect(stepPath({ x: 0, y: 0 }, "n", 2)).toEqual([
      { x: 0, y: 1 },
      { x: 0, y: 2 },
    ]);
    expect(stepPath({ x: 7, y: 5 }, "e", 1)).toEqual([{ x: 6, y: 5 }]);
    expect(stepPath({ x: 7, y: 5 }, "s", 1)).toEqual([{ x: 7, y: 4 }]);
    for (let die = 1; die <= 6; die++) {
      for (const heading of ["n", "e", "s", "w"] as Heading[]) {
        const path = stepPath({ x: 3, y: 3 }, heading, die);
        expect(path).toHaveLength(die);
        expect(path.every((p) => inBounds(p.x, p.y))).toBe(true);
      }
    }
  });

  it("marks visited tiles immutably and only once", () => {
    const map = generateMap(makeRng("visited"), "visited");
    const before = map.tiles.filter((t) => t.visited).length;
    const next = markVisited(map, [{ x: 0, y: 0 }]);
    expect(map.tiles.filter((t) => t.visited).length).toBe(before);
    expect(next.tiles[tileIndex(0, 0)].visited).toBe(true);
    expect(markVisited(next, [{ x: 0, y: 0 }]).tiles).toEqual(next.tiles);
    expect(next.tiles.filter((t) => t.visited).length).toBe(before + (map.tiles[tileIndex(0, 0)].visited ? 0 : 1));
  });

  it("uses fictional coordinate labels with no place names", () => {
    expect(tileSight(0, 0)).toBe("01·01");
    expect(tileSight(7, 5)).toBe("08·06");
    expect(tileSight(3, 2)).toBe("04·03");
    // Fictional coordinate labels only: 31.2040° N, 121.4370° E for tile 0,0.
    expect(tileCoordinate(0, 0)).toBe("31.2040° N, 121.4370° E");
    expect(tileCoordinate(7, 5)).toMatch(/^\d{2}\.\d{4}° N, \d{3}\.\d{4}° E$/);
    expect(tileSight(0, 0)).not.toMatch(/[A-Za-z]/);
  });
});

describe("dice", () => {
  it("rolls within range and honours the seeded stream", () => {
    const a6 = makeRng("dice-seed-6");
    const b6 = makeRng("dice-seed-6");
    const a20 = makeRng("dice-seed-20");
    const b20 = makeRng("dice-seed-20");
    for (let i = 0; i < 300; i++) {
      const d6 = rollD6(a6);
      expect(d6).toBe(rollD6(b6));
      expect(Number.isInteger(d6)).toBe(true);
      expect(d6).toBeGreaterThanOrEqual(1);
      expect(d6).toBeLessThanOrEqual(6);
      const d20 = rollD20(a20);
      expect(d20).toBe(rollD20(b20));
      expect(d20).toBeGreaterThanOrEqual(1);
      expect(d20).toBeLessThanOrEqual(20);
    }
  });

  it("handles extremes and dice sums", () => {
    expect(rollDie(6, () => 0)).toBe(1);
    expect(rollDie(6, () => 0.999999)).toBe(6);
    expect(rollDie(20, () => 0)).toBe(1);
    expect(rollDie(20, () => 0.999999)).toBe(20);
    // A rogue RNG returning exactly 1 is clamped, never out of range.
    expect(rollDie(6, () => 1)).toBe(6);
    expect(sumDice([1, 2, 3, 4])).toBe(10);
    expect(sumDice([])).toBe(0);
  });
});

describe("encounter check (exactly 40%)", () => {
  it("encounters on d6 1-2, resolves 3 with a d10 edge roll, and is safe on 4-6", () => {
    expect(rollEncounter(sequence(0, 0))).toEqual({ die: 1, edgeDie: null, encounter: true });
    expect(rollEncounter(sequence(0.2, 0))).toEqual({ die: 2, edgeDie: null, encounter: true });
    expect(rollEncounter(sequence(0.4, 0.3))).toEqual({ die: 3, edgeDie: 4, encounter: true });
    expect(rollEncounter(sequence(0.4, 0.39))).toEqual({ die: 3, edgeDie: 4, encounter: true });
    expect(rollEncounter(sequence(0.4, 0.4))).toEqual({ die: 3, edgeDie: 5, encounter: false });
    expect(rollEncounter(sequence(0.5, 0))).toEqual({ die: 4, edgeDie: null, encounter: false });
    expect(rollEncounter(sequence(0.7, 0))).toEqual({ die: 5, edgeDie: null, encounter: false });
    expect(rollEncounter(sequence(0.9, 0))).toEqual({ die: 6, edgeDie: null, encounter: false });
  });

  it("yields exactly 24 encounters across all 60 d6 x edge-d10 combinations", () => {
    let encounters = 0;
    for (let d6 = 1; d6 <= 6; d6++) {
      for (let d10 = 1; d10 <= 10; d10++) {
        const rng = sequence((d6 - 0.5) / 6, (d10 - 0.5) / 10);
        if (rollEncounter(rng).encounter) encounters++;
      }
    }
    expect(encounters).toBe(24);
    expect(encounters / 60).toBe(0.4);
  });

  it("simulates close to 40% over a fixed deterministic sample", () => {
    const rng = makeRng("encounter-frequency");
    let hits = 0;
    const n = 60_000;
    for (let i = 0; i < n; i++) if (rollEncounter(rng).encounter) hits++;
    expect(hits / n).toBeGreaterThan(0.39);
    expect(hits / n).toBeLessThan(0.41);
  });
});

describe("element wheel, weakness and damage", () => {
  it("obeys Tide > Strata > Sporelume > Tide", () => {
    expect(beats("tide", "strata")).toBe(true);
    expect(beats("strata", "sporelume")).toBe(true);
    expect(beats("sporelume", "tide")).toBe(true);
    expect(beats("strata", "tide")).toBe(false);
    expect(beats("sporelume", "strata")).toBe(false);
    expect(beats("tide", "sporelume")).toBe(false);
    for (const element of ELEMENTS) expect(beats(element, element)).toBe(false);
  });

  it("only allows x2 or x1 — no resistance halving exists", () => {
    const multipliers: number[] = [];
    for (const stance of ELEMENTS) {
      for (const monsterElement of ELEMENTS) {
        multipliers.push(damageMultiplier(stance, monsterElement));
      }
    }
    expect(multipliers.every((m) => m === 1 || m === 2)).toBe(true);
    expect(multipliers.filter((m) => m === 2)).toHaveLength(3);
    expect(multipliers.filter((m) => m === 1)).toHaveLength(6);
    expect(damageMultiplier("tide", "sporelume")).toBe(1);
    expect(damageMultiplier("tide", "tide")).toBe(1);
  });

  it("gives a uniform locked stance with a 1/3 weakness chance across all matchups", () => {
    const stances = new Set<Element>();
    for (let i = 0; i < 300; i++) stances.add(rollStance(makeRng(`stance-${i}`)));
    expect([...stances].sort()).toEqual([...ELEMENTS].sort());

    let pairs = 0;
    let weakPairs = 0;
    for (const monster of MONSTERS) {
      for (const stance of ELEMENTS) {
        pairs++;
        if (beats(stance, monster.element)) weakPairs++;
      }
    }
    expect(weakPairs / pairs).toBeCloseTo(1 / 3, 10);
  });

  it("resolves strikes: weak x2, neutral x1, clamped at zero HP", () => {
    const neutral = resolveStrike([3, 4], 36, false);
    expect(neutral).toMatchObject({
      dice: [3, 4],
      raw: 7,
      multiplier: 1,
      weak: false,
      damage: 7,
      hpBefore: 36,
      hpAfter: 29,
      defeated: false,
    });
    const weak = resolveStrike([3, 4], 36, true);
    expect(weak).toMatchObject({ raw: 7, multiplier: 2, weak: true, damage: 14, hpAfter: 22 });
    const lethal = resolveStrike([6, 6], 5, true);
    expect(lethal).toMatchObject({ raw: 12, damage: 24, hpAfter: 0, defeated: true });
    const exact = resolveStrike([6, 6], 12, false);
    expect(exact).toMatchObject({ hpAfter: 0, defeated: true });
    const notQuite = resolveStrike([6, 5], 12, false);
    expect(notQuite).toMatchObject({ hpAfter: 1, defeated: false });
  });

  it("rolls 2d6 from the start, +1d6 per capture, capped at 4d6", () => {
    expect([0, 1, 2, 3, 4, 9].map(diceCountFor)).toEqual([2, 3, 4, 4, 4, 4]);
    const rng = makeRng("strike-dice");
    const outcome = strikeOnce(4, 36, false, rng);
    expect(outcome.dice).toHaveLength(4);
    expect(outcome.raw).toBe(sumDice(outcome.dice));
    expect(outcome.raw).toBeGreaterThanOrEqual(4);
    expect(outcome.raw).toBeLessThanOrEqual(24);
  });
});

describe("capture roll (DC 15, d20 + captured count, one roll only)", () => {
  it("passes at exactly 15 and fails at 14", () => {
    expect(resolveCapture(14, 0)).toMatchObject({ total: 14, success: false, bonus: 0, dc: 15 });
    expect(resolveCapture(15, 0)).toMatchObject({ total: 15, success: true });
    expect(resolveCapture(12, 2)).toMatchObject({ total: 14, success: false, bonus: 2 });
    expect(resolveCapture(13, 2)).toMatchObject({ total: 15, success: true, bonus: 2 });
    expect(resolveCapture(20, 5)).toMatchObject({ total: 25, success: true });
  });

  it("with zero captures, succeeds only on d20 15-20 (6 of 20 faces)", () => {
    const results = Array.from({ length: 20 }, (_, i) => resolveCapture(i + 1, 0).success);
    expect(results.slice(0, 14).every((r) => !r)).toBe(true);
    expect(results.slice(14).every((r) => r)).toBe(true);
    expect(results.filter(Boolean)).toHaveLength(6);
    // A natural 1 can never succeed, even with four captures banked.
    expect(resolveCapture(1, 4).success).toBe(false);
    expect(resolveCapture(11, 4).success).toBe(true);
  });

  it("rolls a d20 and adds the bonus", () => {
    const out = rollCapture(2, d20Roll(12));
    expect(out).toMatchObject({ die: 12, bonus: 2, total: 14, success: false });
    expect(rollCapture(2, d20Roll(13)).success).toBe(true);
  });
});

describe("game state machine", () => {
  it("starts fresh: explore phase, no captures, empty stats, visited start tile", () => {
    const state = newGame("fresh-game");
    expect(state.phase).toBe("explore");
    expect(state.encounter).toBeNull();
    expect(state.captured).toEqual([]);
    expect(state.stats).toEqual({
      moves: 0,
      battles: 0,
      rounds: 0,
      captureAttempts: 0,
      captures: 0,
      escapes: 0,
    });
    expect(state.turn).toBe(0);
    expect(state.player).toMatchObject({ heading: "e" });
    expect(tileAt(state.map, state.player.x, state.player.y).terrain).toBe("pavement");
    expect(diceCount(state)).toBe(2);
  });

  it("is deterministic for a given seed and RNG stream", () => {
    const a = newGame("same-game");
    const b = newGame("same-game");
    const c = newGame("different-game");
    expect(a.map.tiles.map((t) => t.terrain)).toEqual(b.map.tiles.map((t) => t.terrain));
    expect(a.map.tiles.map((t) => t.terrain)).not.toEqual(c.map.tiles.map((t) => t.terrain));
  });

  it("moves by a d6, marks visited tiles, and never mutates the old state", () => {
    const game = newGame("move-test");
    const beforeTiles = game.map.tiles;
    const rng = () => 0.2; // die 2, and if fringe is landed on: check die 2 -> encounter
    const { state, event } = movePlayer(game, "s", rng);
    expect(event.kind).toBe("move");
    expect(event.die).toBe(2);
    expect(event.heading).toBe("s");
    expect(event.from).toEqual({ x: game.player.x, y: game.player.y });
    expect(event.path).toEqual(stepPath(event.from, "s", 2));
    expect(event.to).toEqual(event.path[event.path.length - 1]);
    expect(event.path).toHaveLength(2);
    expect(state.player).toMatchObject({ ...event.to, heading: "s" });
    expect(state.stats.moves).toBe(1);
    expect(state.turn).toBe(1);
    expect(game.map.tiles).toBe(beforeTiles);
    expect(game.player).toMatchObject({ x: game.player.x, y: game.player.y, heading: "e" });
    expect(event.terrain).toBe(tileAt(state.map, event.to.x, event.to.y).terrain);
    expect(game.stats.moves).toBe(0);
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const t = tileAt(state.map, x, y);
        if (event.path.some((p) => p.x === x && p.y === y)) expect(t.visited).toBe(true);
      }
    }
    if (event.terrain !== "fringe") {
      expect(event.check).toBeNull();
      expect(event.encounter).toBeNull();
      expect(state.phase).toBe("explore");
      expect(state.stats.battles).toBe(0);
    } else {
      expect(event.check).not.toBeNull();
    }
  });

  it("only makes an encounter check on the landing tile, not on fringe tiles passed over", () => {
    let found: { state: GameState; first: { x: number; y: number }; second: { x: number; y: number } } | null = null;
    for (let i = 0; i < 5000 && !found; i++) {
      const seed = `pass-over-${i}`;
      const state = newGame(seed);
      const path = stepPath(state.player, "e", 2);
      if (path.length !== 2) continue;
      const a = tileAt(state.map, path[0].x, path[0].y);
      const b = tileAt(state.map, path[1].x, path[1].y);
      if (a.terrain === "fringe" && b.terrain === "pavement") {
        found = { state, first: path[0], second: path[1] };
      }
    }
    expect(found).not.toBeNull();
    if (!found) return;
    // rng 0.2 -> first d6 = 2. The landing tile is pavement, so no second d6 is drawn at all.
    const { state, event } = movePlayer(found.state, "e", () => 0.2);
    expect(event.die).toBe(2);
    expect(event.path).toEqual([found.first, found.second]);
    expect(tileAt(found.state.map, found.first.x, found.first.y).terrain).toBe("fringe");
    expect(event.terrain).toBe("pavement");
    expect(event.check).toBeNull();
    expect(event.encounter).toBeNull();
    expect(state.phase).toBe("explore");
    expect(state.stats.battles).toBe(0);
  });

  it("rolls an encounter check whenever the landing tile is fringe grass", () => {
    let found = false;
    for (let i = 0; i < 5000 && !found; i++) {
      const state = newGame(`land-fringe-${i}`);
      const path = stepPath(state.player, "e", 2);
      if (path.length !== 2) continue;
      const landing = tileAt(state.map, path[1].x, path[1].y);
      if (landing.terrain !== "fringe") continue;
      found = true;
      // First d6 = 2. Encounter check then sees 0.8 -> d6 5 -> safe.
      const rng = sequence(0.2, 0.8);
      const result = movePlayer(state, "e", rng);
      expect(result.event.check).toEqual({ die: 5, edgeDie: null, encounter: false });
      expect(result.event.encounter).toBeNull();
      expect(result.state.phase).toBe("explore");
      expect(result.state.stats.battles).toBe(0);
    }
    expect(found).toBe(true);
  });

  it("enters battle with a valid locked stance and full HP 36", () => {
    const { state, moves } = findEncounter();
    const enc = state.encounter;
    expect(enc).not.toBeNull();
    if (!enc) return;
    expect(state.phase).toBe("battle");
    expect(enc.hp).toBe(36);
    expect(enc.maxHp).toBe(36);
    expect(enc.rounds).toBe(0);
    expect(MONSTERS.some((m) => m.id === enc.monsterId)).toBe(true);
    expect(ELEMENTS).toContain(enc.stance);
    expect(state.stats).toMatchObject({ moves, battles: 1, rounds: 0 });
    const def = monsterById(enc.monsterId);
    expect(enc.element).toBe(def.element);
    expect(enc.weak).toBe(beats(enc.stance, def.element));
  });

  it("plays out a battle with no counterattack and keeps stance, element and weak flag locked", () => {
    const { state: start, rng } = findEncounter();
    const enc0 = start.encounter;
    if (!enc0) throw new Error("expected encounter");
    let state = start;
    let strikes = 0;
    while (state.phase === "battle" && strikes < 60) {
      const before = state;
      const { state: next, event } = strikeMonster(state, rng);
      strikes++;
      expect(event.kind).toBe("strike");
      expect(event.dice).toHaveLength(diceCount(before));
      expect(event.raw).toBe(sumDice(event.dice));
      expect(event.multiplier).toBe(enc0.weak ? 2 : 1);
      expect(event.weak).toBe(enc0.weak);
      expect(event.damage).toBe(event.raw * (enc0.weak ? 2 : 1));
      expect(event.hpBefore).toBe(before.encounter?.hp);
      expect(event.hpAfter).toBe(Math.max(0, event.hpBefore - event.damage));
      expect(event.round).toBe((before.encounter?.rounds ?? 0) + 1);
      expect(event.defeated).toBe(event.hpAfter === 0);
      expect(next.encounter).toMatchObject({
        monsterId: enc0.monsterId,
        element: enc0.element,
        stance: enc0.stance,
        weak: enc0.weak,
        hp: event.hpAfter,
        rounds: event.round,
        maxHp: 36,
      });
      expect(next.phase).toBe(event.defeated ? "capture" : "battle");
      expect(event.phaseAfter).toBe(next.phase);
      expect(next.stats.rounds).toBe(before.stats.rounds + 1);
      expect(next.stats.captures).toBe(0);
      expect(next.turn).toBe(before.turn + 1);
      expect(next.captured).toEqual([]);
      state = next;
    }
    expect(state.phase).toBe("capture");
    expect(strikes).toBeLessThan(60);
    expect(state.encounter?.hp).toBe(0);
    expect(state.stats.rounds).toBe(strikes);
    expect(state.encounter?.stance).toBe(enc0.stance);
  });

  it("a failed capture roll means immediate flight, with no reroll and no second chance in that encounter", () => {
    const { state: start, rng } = findEncounter();
    let state = start;
    while (state.phase === "battle") state = strikeMonster(state, rng).state;
    expect(state.phase).toBe("capture");

    const { state: fled, event } = attemptCapture(state, d20Roll(1));
    expect(event).toMatchObject({
      kind: "capture",
      die: 1,
      bonus: 0,
      total: 1,
      success: false,
      won: false,
      phaseAfter: "explore",
    });
    expect(fled.phase).toBe("explore");
    expect(fled.encounter).toBeNull();
    expect(fled.captured).toEqual([]);
    expect(fled.stats).toMatchObject({ captureAttempts: 1, captures: 0, escapes: 1 });
    expect(fled.turn).toBe(state.turn + 1);

    // There is no reroll path: capture and strike are both illegal now.
    expect(() => attemptCapture(fled, d20Roll(20))).toThrow(/capture/i);
    expect(() => strikeMonster(fled, rng)).toThrow(/strike/i);
    expect(() => attemptCapture(fled, d20Roll(20))).toThrow();
    // Exploration resumes, and the same specimen can be encountered again later.
    const moved = movePlayer(fled, "n", makeRng("after-escape"));
    expect(["explore", "battle"]).toContain(moved.state.phase);
  });

  it("succeeds at exactly d20 + captured = 15, files the record, and adds a third element to win", () => {
    const state = captureReady(["tide", "strata"], "fog-cap", 4);
    expect(state.captured.every((c) => c.element !== "sporelume")).toBe(true);
    const { state: next, event } = attemptCapture(state, d20Roll(13));
    expect(event).toMatchObject({
      kind: "capture",
      die: 13,
      bonus: 2,
      total: 15,
      dc: 15,
      success: true,
      capturedCount: 3,
      won: true,
      phaseAfter: "won",
    });
    expect(next.phase).toBe("won");
    expect(next.encounter).toBeNull();
    expect(next.captured).toHaveLength(3);
    expect(next.captured.map((c) => c.element).sort()).toEqual(["sporelume", "strata", "tide"]);
    expect(next.captured[2]).toMatchObject({
      monsterId: "fog-cap",
      element: "sporelume",
      sight: tileSight(state.player.x, state.player.y),
      atMove: state.stats.moves,
      atRound: 4,
      atTurn: state.turn + 1,
    });
    expect(next.stats).toMatchObject({ captureAttempts: 1, captures: 1, escapes: 0 });
    expect(next.turn).toBe(state.turn + 1);
    expect(diceCount(next)).toBe(4);
  });

  it("fails at total 14 with a bonus and does not file anything", () => {
    const state = captureReady(["tide", "strata"], "fog-cap");
    const { state: next, event } = attemptCapture(state, d20Roll(12));
    expect(event).toMatchObject({ die: 12, bonus: 2, total: 14, success: false, won: false });
    expect(next.phase).toBe("explore");
    expect(next.encounter).toBeNull();
    expect(next.captured).toHaveLength(2);
    expect(next.stats).toMatchObject({ captureAttempts: 1, captures: 0, escapes: 1 });
    expect(() => attemptCapture(next, d20Roll(20))).toThrow();
  });

  it("accepts duplicates into the count and dice pool, but does not win without 3 distinct elements", () => {
    const dupState = captureReady(["tide", "tide"], "puddle-wisp", 2);
    expect(diceCount(dupState)).toBe(4);
    const { state: afterDup, event } = attemptCapture(dupState, d20Roll(13));
    expect(event).toMatchObject({ bonus: 2, total: 15, success: true, won: false, capturedCount: 3 });
    expect(afterDup.phase).toBe("explore");
    expect(afterDup.captured).toHaveLength(3);
    expect(distinctElements(afterDup.captured)).toEqual(["tide"]);
    expect(hasWon(afterDup.captured)).toBe(false);

    const twoKinds = captureReady(["tide", "tide", "strata"], "crevice-mite", 2);
    const result = attemptCapture(twoKinds, d20Roll(14));
    expect(result.event.bonus).toBe(3);
    expect(result.event.total).toBe(17);
    expect(result.event.success).toBe(true);
    expect(result.event.won).toBe(false);
    expect(result.state.captured).toHaveLength(4);
    expect(distinctElements(result.state.captured)).toEqual(["tide", "strata"]);

    const threeKinds = captureReady(["strata", "sporelume"], "puddle-wisp", 2);
    const win = attemptCapture(threeKinds, d20Roll(13));
    expect(win.event).toMatchObject({ bonus: 2, total: 15, success: true, won: true });
    expect(win.state.phase).toBe("won");
    expect(distinctElements(win.state.captured)).toHaveLength(3);
  });

  it("rejects every action that does not belong to the current phase", () => {
    const explore = newGame("phases");
    const rng = makeRng("phases-rng");
    expect(() => strikeMonster(explore, rng)).toThrow(/strike/i);
    expect(() => attemptCapture(explore, rng)).toThrow(/capture/i);

    const { state: battle } = findEncounter();
    expect(() => movePlayer(battle, "e", rng)).toThrow(/move/i);
    expect(() => attemptCapture(battle, rng)).toThrow(/capture/i);

    const ready = captureReady(["tide", "strata"], "fog-cap");
    expect(() => movePlayer(ready, "e", rng)).toThrow(/move/i);
    expect(() => strikeMonster(ready, rng)).toThrow(/strike/i);

    const won: GameState = { ...ready, phase: "won", encounter: null };
    expect(() => movePlayer(won, "e", rng)).toThrow(/move/i);
    expect(() => strikeMonster(won, rng)).toThrow(/strike/i);
    expect(() => attemptCapture(won, rng)).toThrow(/capture/i);
  });

  it("reports distinct elements in canonical wheel order", () => {
    expect(distinctElements([{ element: "sporelume" }, { element: "tide" }, { element: "tide" }])).toEqual([
      "tide",
      "sporelume",
    ]);
    expect(hasWon([{ element: "tide" }, { element: "strata" }, { element: "sporelume" }])).toBe(true);
    expect(hasWon([{ element: "tide" }, { element: "tide" }, { element: "strata" }])).toBe(false);
  });
});
