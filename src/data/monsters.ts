/**
 * The six hard-coded specimens: three elements, two creatures each.
 * Names, blurbs and facts here are the offline fallback skin; AI may only
 * REPLACE the visible name/blurb/image for a specimen — never its element,
 * HP, weakness or anything the rules engine reads.
 */

export const ELEMENTS = ["tide", "strata", "sporelume"] as const;
export type Element = (typeof ELEMENTS)[number];

export const ELEMENT_LABEL: Record<Element, string> = {
  tide: "Tide",
  strata: "Strata",
  sporelume: "Sporelume",
};

/** Tide > Strata > Sporelume > Tide. */
export const ELEMENT_BEATS: Record<Element, Element> = {
  tide: "strata",
  strata: "sporelume",
  sporelume: "tide",
};

/** Which element overpowers the given one. */
export const ELEMENT_WEAK_TO: Record<Element, Element> = {
  tide: "sporelume",
  strata: "tide",
  sporelume: "strata",
};

/** True when `attacker` overpowers `defender` (the defender is weak to it). */
export function beats(attacker: Element, defender: Element): boolean {
  return ELEMENT_BEATS[attacker] === defender;
}

export interface MonsterDef {
  readonly id: string;
  readonly element: Element;
  /** Hard-coded fallback name (used offline or if AI output fails validation). */
  readonly name: string;
  /** Hard-coded fallback blurb, always <= 60 chars, no digits/dates/places. */
  readonly blurb: string;
  /** Deterministic seed offset for the portrait prompt. */
  readonly seed: number;
}

export const MONSTERS: readonly MonsterDef[] = [
  {
    id: "puddle-wisp",
    element: "tide",
    name: "Puddle Wisp",
    blurb: "A lamp-eyed drifter that gathers in rain-slick gutters.",
    seed: 1101,
  },
  {
    id: "drain-koi",
    element: "tide",
    name: "Drain Koi",
    blurb: "It rides drain currents and glows when the street is quiet.",
    seed: 1207,
  },
  {
    id: "crevice-mite",
    element: "strata",
    name: "Crevice Mite",
    blurb: "It nibbles mineral seams between old paving slabs.",
    seed: 2303,
  },
  {
    id: "kerb-golem",
    element: "strata",
    name: "Kerb Golem",
    blurb: "A slow shard-backed guardian of cracked kerbstones.",
    seed: 2411,
  },
  {
    id: "moss-moth",
    element: "sporelume",
    name: "Moss Moth",
    blurb: "Its dusty wings leave faint glowing spores on wet walls.",
    seed: 3517,
  },
  {
    id: "fog-cap",
    element: "sporelume",
    name: "Fog Cap",
    blurb: "A damp little cap that blooms where mist collects.",
    seed: 3613,
  },
];

export const MONSTER_BY_ID: ReadonlyMap<string, MonsterDef> = new Map(
  MONSTERS.map((m) => [m.id, m]),
);

export function monsterById(id: string): MonsterDef {
  const m = MONSTER_BY_ID.get(id);
  if (!m) throw new Error(`Unknown specimen: ${id}`);
  return m;
}

export function monstersOfElement(element: Element): MonsterDef[] {
  return MONSTERS.filter((m) => m.element === element);
}

/** The three partner choices offered at the start of a run (one per element). */
export interface StarterDef {
  readonly element: Element;
  readonly monsterId: string;
}

export const STARTERS: readonly StarterDef[] = [
  { element: "tide", monsterId: "puddle-wisp" },
  { element: "strata", monsterId: "crevice-mite" },
  { element: "sporelume", monsterId: "moss-moth" },
];

export function starterById(monsterId: string): StarterDef {
  const starter = STARTERS.find((s) => s.monsterId === monsterId);
  if (!starter) throw new Error(`Unknown starter: ${monsterId}`);
  return starter;
}

/**
 * The Boss for a drawn element: the last creature of that element. The engine
 * draws the element uniformly per run with its seeded RNG and computes the
 * weakness from the normal wheel (either side may hold it).
 */
export function bossForElement(element: Element): MonsterDef {
  const options = monstersOfElement(element);
  return options[options.length - 1];
}
