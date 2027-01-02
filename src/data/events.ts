/**
 * The five hard-coded first-release events. Pure text and identifiers only:
 * every numeric effect lives in src/config.ts and is applied by the engine.
 */
export const EVENT_IDS = [
  "heal-spring",
  "adrenaline-surge",
  "fog-bank",
  "echo-chamber",
  "glimmer-find",
] as const;

export type EventId = (typeof EVENT_IDS)[number];

export interface EventDef {
  readonly id: EventId;
  readonly name: string;
  readonly description: string;
  readonly effect: string;
}

export const EVENTS: readonly EventDef[] = [
  {
    id: "heal-spring",
    name: "Heal Spring",
    description: "A warm trickle seeps out of a cracked drain cover.",
    effect: "Your partner recovers 10 HP.",
  },
  {
    id: "adrenaline-surge",
    name: "Adrenaline Surge",
    description: "The night air sharpens and your partner tenses.",
    effect: "Your next attack deals double damage.",
  },
  {
    id: "fog-bank",
    name: "Fog Bank",
    description: "A low fog rolls in and swallows the lane ahead.",
    effect: "The next step's encounter chance drops by 10%.",
  },
  {
    id: "echo-chamber",
    name: "Echo Chamber",
    description: "The lane repeats its whisper back to you.",
    effect: "Reveals what waits in each lane for one step.",
  },
  {
    id: "glimmer-find",
    name: "Glimmer Find",
    description: "Something bright catches your eye in the gutter.",
    effect: "Your partner gains 2 XP.",
  },
];

export function eventById(id: EventId): EventDef {
  const def = EVENTS.find((e) => e.id === id);
  if (!def) throw new Error(`Unknown event: ${id}`);
  return def;
}
