import { describe, expect, it } from "vitest";
import { fallbackSkin, resolveSkin } from "../src/ai/fallback";
import { MAX_NAME_LENGTH, validateBlurb, validateName, validateSkin } from "../src/ai/schema";
import { MAX_BLURB_LENGTH } from "../src/config";
import { ALL_FACTS, getFact } from "../src/data/facts";
import { MONSTERS, monsterById } from "../src/data/monsters";

const VALID = {
  name: "Gutter Lantern",
  blurb: "A damp glow that gathers beneath the quiet night buses.",
};

describe("AI name validation", () => {
  it("accepts a clean two- or three-word name and normalises spacing", () => {
    expect(validateName("Gutter Lantern")).toBe("Gutter Lantern");
    expect(validateName("  Kerb   Lantern  ")).toBe("Kerb Lantern");
    expect(validateName("Moss-Moth")).toBe("Moss-Moth");
    expect(validateName("O'Neill Wisp")).toBe("O'Neill Wisp");
    expect(validateName("Glow")).toBe("Glow");
  });

  it("rejects empty, non-string, too short, too long, wrong shape, too many words or oversized words", () => {
    for (const bad of [undefined, null, 42, {}, [], "", " ", "A"]) {
      expect(validateName(bad)).toBeNull();
    }
    expect(validateName("Ab")).toBe("Ab"); // two characters is the minimum, one is too short
    expect(validateName("A".repeat(MAX_NAME_LENGTH + 1))).toBeNull();
    expect(validateName("Four Little Night Moths")).toBeNull();
    expect(validateName("Abcdefghijklmnopqrst")).toBeNull(); // one 20-letter word
    expect(validateName("Moss Moth!")).toBeNull();
    expect(validateName("Moss_Moth")).toBeNull();
    expect(validateName("Moss 2")).toBeNull();
    expect(validateName("Moss / Moth")).toBeNull();
  });

  it("rejects digits, dates, place names, banned terms and non-English text", () => {
    const badNames = [
      "Moth 7",
      "Moth 2027-01-01",
      "Tokyo Moth",
      "Hong Kong Wisp",
      "Baker Street Mite",
      "Pokedex Moth",
      "Pokédex Moth",
      "Pokémon Wisp",
      "Ash Moth",
      "Wildmark Wisp",
      "Glow Trap Moth",
      "Field Notes Moth",
      "Monster Journey Moth",
      "SnapMonster Mite",
      "光孢飛蛾",
      "Мотылёк",
      "Moth\u0007",
    ];
    for (const name of badNames) expect(validateName(name), name).toBeNull();
  });
});

describe("AI blurb validation", () => {
  it("accepts a clean blurb and trims/collapses whitespace", () => {
    expect(validateBlurb(VALID.blurb)).toBe(VALID.blurb);
    expect(validateBlurb("  A   quiet\n night.  ")).toBe("A quiet night.");
  });

  it("enforces the <= 60 character ceiling exactly", () => {
    expect(MAX_BLURB_LENGTH).toBe(60);
    const exactly60 = `A${"a".repeat(58)}.`;
    expect(exactly60).toHaveLength(60);
    expect(validateBlurb(exactly60)).toBe(exactly60);
    const over60 = `A${"a".repeat(59)}.`;
    expect(over60).toHaveLength(61);
    expect(validateBlurb(over60)).toBeNull();
    expect(validateBlurb("x".repeat(61))).toBeNull();
    expect(validateBlurb("A".repeat(1000))).toBeNull();
  });

  it("rejects empty, non-string, symbol-only, control-char or non-English blurbs", () => {
    for (const bad of [undefined, null, 7, {}, [], "", "   ", "!!! ...", 123]) {
      expect(validateBlurb(bad)).toBeNull();
    }
    expect(validateBlurb("Quiet night\u0007creature")).toBeNull();
    expect(validateBlurb("A quiet night 光孢")).toBeNull();
    expect(validateBlurb("A quiet night Мотылёк")).toBeNull();
  });

  it("rejects digits and dates in a blurb", () => {
    for (const bad of [
      "A quiet creature with 3 glowing eyes.",
      "It appears on 2027-01-01.",
      "It blooms on 12/25 every winter.",
      "It grows 4.5 inches tall.",
      "Version 2 wanders the drains.",
    ]) {
      expect(validateBlurb(bad), bad).toBeNull();
    }
  });

  it("rejects place names in a blurb, including suffix-style street names", () => {
    for (const bad of [
      "A damp creature from Hong Kong.",
      "It lives beneath Tokyo's oldest bridge.",
      "A small glow near Victoria Harbour.",
      "It nests under Baker Street at night.",
      "A quiet thing on Canal Road.",
      "It sleeps in the Old Bridge.",
    ]) {
      expect(validateBlurb(bad), bad).toBeNull();
    }
  });

  it("rejects every banned term", () => {
    for (const bad of [
      "A Pokedex entry come to life.",
      "A Pokédex sprite in the drain.",
      "A tiny Pokémon in the gutter.",
      "It hides inside a Poké Ball.",
      "It lives in a collection case.",
      "These are its field notes.",
      "A Wildmark trace glows here.",
      "It escapes from the wilds.",
      "A Glow Trap that never closes.",
      "A Monster Journey relic.",
      "A SnapMonster that blinks.",
      "A quiet Ash creature.",
    ]) {
      expect(validateBlurb(bad), bad).toBeNull();
    }
  });
});

describe("validateSkin (schema gate for the whole model reply)", () => {
  it("accepts a JSON object or a JSON string, including a fenced code block", () => {
    expect(validateSkin(VALID)).toEqual(VALID);
    expect(validateSkin(JSON.stringify(VALID))).toEqual(VALID);
    expect(validateSkin(`\`\`\`json\n${JSON.stringify(VALID)}\n\`\`\``)).toEqual(VALID);
    expect(validateSkin({ name: " Glow ", blurb: " A damp glow. ", extra: 123 })).toEqual({
      name: "Glow",
      blurb: "A damp glow.",
    });
  });

  it("fails the whole reply if either field is invalid", () => {
    expect(validateSkin({ ...VALID, name: "Moth 2" })).toBeNull();
    expect(validateSkin({ ...VALID, blurb: "A glow with 2 eyes." })).toBeNull();
    expect(validateSkin({ ...VALID, blurb: "A".repeat(61) })).toBeNull();
    expect(validateSkin({ name: "Tokyo Moth", blurb: "A quiet glow." })).toBeNull();
    expect(validateSkin({ ...VALID, blurb: "A quiet Ash glow." })).toBeNull();
  });

  it("rejects malformed, partial and unexpected structures", () => {
    for (const bad of [
      "",
      "not json",
      "{",
      "[]",
      "null",
      "```json\n[]\n```",
      null,
      undefined,
      [],
      [VALID],
      5,
      true,
      {},
      { name: "Gutter Lantern" },
      { blurb: "A damp glow." },
      { name: 5, blurb: "A damp glow." },
      { name: "Gutter Lantern", blurb: ["A damp glow."] },
    ]) {
      expect(validateSkin(bad)).toBeNull();
    }
  });
});

describe("fallback", () => {
  it("returns the hard-coded name and blurb for every specimen", () => {
    for (const monster of MONSTERS) {
      const skin = fallbackSkin(monster);
      expect(skin).toEqual({ name: monster.name, blurb: monster.blurb });
      expect(validateSkin(skin)).toEqual(skin);
    }
  });

  it("keeps the hard-coded skin when the model reply breaks any rule", () => {
    const monster = monsterById("fog-cap");
    for (const bad of [
      null,
      "",
      "{broken",
      { name: "Fog Cap 2", blurb: "A damp little cap." },
      { name: "Fog Cap", blurb: "A cap with 9 spots that blooms at night." },
      { name: "Fog Cap", blurb: "A cap that blooms in Tokyo." },
      { name: "Fog Cap", blurb: "x".repeat(61) },
      { name: "Fog Cap", blurb: "A Pokédex cap." },
      { name: "Very Long Four Words", blurb: "A damp cap." },
    ]) {
      const resolved = resolveSkin(monster, bad);
      expect(resolved.source).toBe("fallback");
      expect(resolved.text).toEqual({ name: "Fog Cap", blurb: monster.blurb });
    }
  });

  it("adopts a valid reply as an AI skin", () => {
    const monster = monsterById("fog-cap");
    const resolved = resolveSkin(monster, JSON.stringify(VALID));
    expect(resolved.source).toBe("ai");
    expect(resolved.text).toEqual(VALID);
  });

  it("falls back when the generated name duplicates another specimen's name", () => {
    const monster = monsterById("fog-cap");
    const reply = { name: "Puddle Wisp", blurb: "A damp little cap that blooms in the mist." };
    expect(validateSkin(reply)).not.toBeNull();
    const duplicate = resolveSkin(monster, reply, { otherNames: ["Puddle Wisp", "Drain Koi"] });
    expect(duplicate).toEqual({
      text: { name: "Fog Cap", blurb: monster.blurb },
      source: "fallback",
    });
    expect(resolveSkin(monster, reply, { otherNames: ["Moss Moth"] }).source).toBe("ai");
    // A name colliding with the specimen's own hard-coded name is not a duplicate.
    const own = { name: "Fog Cap", blurb: "A damp little cap that blooms in the mist." };
    expect(resolveSkin(monster, own, { otherNames: ["Moss Moth"] }).source).toBe("ai");
  });
});

describe("hard-coded field-note facts", () => {
  it("provides exactly one English, digit-free fact for each of the six specimens", () => {
    expect(Object.keys(ALL_FACTS).sort()).toEqual(MONSTERS.map((m) => m.id).sort());
    for (const monster of MONSTERS) {
      const fact = getFact(monster.id);
      expect(fact).toBe(ALL_FACTS[monster.id]);
      expect(fact.length).toBeGreaterThan(25);
      expect(fact.length).toBeLessThanOrEqual(180);
      expect(fact.endsWith(".")).toBe(true);
      expect(fact).not.toMatch(/[0-9]/);
      expect(fact).not.toMatch(/[\u3000-\u9fff\uac00-\ud7af\u0400-\u04ff]/);
      expect(fact).not.toMatch(/\b(?:pokedex|pokémon|pokemon|wildmark|glow trap|ash)\b/i);
    }
    expect(getFact("unknown-specimen")).toBe("");
  });
});
