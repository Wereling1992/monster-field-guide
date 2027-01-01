import {
  FRINGE_TILE_COUNT,
  MAP_HEIGHT,
  MAP_WIDTH,
  PAVEMENT_TILE_COUNT,
  TILE_COUNT,
  WATER_TILE_COUNT,
} from "../config";
import { randInt, type Rng } from "../rng";

export const TERRAINS = ["pavement", "fringe", "water"] as const;
export type Terrain = (typeof TERRAINS)[number];

export const TERRAIN_LABEL: Record<Terrain, string> = {
  pavement: "Pavement",
  fringe: "Fringe Grass",
  water: "Standwater",
};

export type Heading = "n" | "e" | "s" | "w";
export const HEADINGS: readonly Heading[] = ["n", "e", "s", "w"];

export interface Position {
  readonly x: number;
  readonly y: number;
}

export interface Tile {
  readonly x: number;
  readonly y: number;
  readonly terrain: Terrain;
  readonly visited: boolean;
}

export interface GameMap {
  readonly width: number;
  readonly height: number;
  readonly seed: string;
  /** Row-major, length width*height. */
  readonly tiles: readonly Tile[];
  readonly start: Position;
}

const HEADING_VECTOR: Record<Heading, readonly [number, number]> = {
  n: [0, -1],
  e: [1, 0],
  s: [0, 1],
  w: [-1, 0],
};

export function tileIndex(x: number, y: number): number {
  return y * MAP_WIDTH + x;
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT;
}

export function tileAt(map: GameMap, x: number, y: number): Tile {
  if (!inBounds(x, y)) throw new Error(`Tile out of bounds: ${x},${y}`);
  return map.tiles[tileIndex(x, y)];
}

/** Number of tiles of each terrain (used by tests and map legend). */
export function terrainCounts(map: GameMap): Record<Terrain, number> {
  const counts: Record<Terrain, number> = { pavement: 0, fringe: 0, water: 0 };
  for (const tile of map.tiles) counts[tile.terrain]++;
  return counts;
}

/**
 * Build the 8x6 survey grid: exactly 20 fringe grass, 14 pavement, 14
 * standwater. The start tile is the pavement tile nearest the grid centre so
 * the opening move always has room to travel.
 */
export function generateMap(rng: Rng, seed: string): GameMap {
  const bag: Terrain[] = [
    ...Array<Terrain>(FRINGE_TILE_COUNT).fill("fringe"),
    ...Array<Terrain>(PAVEMENT_TILE_COUNT).fill("pavement"),
    ...Array<Terrain>(WATER_TILE_COUNT).fill("water"),
  ];
  // Fisher-Yates with the seeded RNG.
  for (let i = bag.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }

  const tiles: Tile[] = [];
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      tiles.push({ x, y, terrain: bag[tileIndex(x, y)], visited: false });
    }
  }

  // Start on the pavement tile closest to the centre (deterministic tie-break).
  const cx = (MAP_WIDTH - 1) / 2;
  const cy = (MAP_HEIGHT - 1) / 2;
  let start: Position | null = null;
  let best = Number.POSITIVE_INFINITY;
  for (const tile of tiles) {
    if (tile.terrain !== "pavement") continue;
    const d = (tile.x - cx) ** 2 + (tile.y - cy) ** 2;
    if (d < best) {
      best = d;
      start = { x: tile.x, y: tile.y };
    }
  }
  // There are always 14 pavement tiles, so start is never null.
  const startPos = start ?? { x: 0, y: 0 };
  const startIdx = tileIndex(startPos.x, startPos.y);
  tiles[startIdx] = { ...tiles[startIdx], visited: true };

  return { width: MAP_WIDTH, height: MAP_HEIGHT, seed, tiles, start: startPos };
}

/**
 * Walk `steps` tiles from `from` in `heading`, bouncing off the edges (the
 * unused part of a step reflects back into the grid). Returns every tile
 * entered, in order; the last entry is the landing tile.
 */
export function stepPath(from: Position, heading: Heading, steps: number): Position[] {
  const path: Position[] = [];
  let x = from.x;
  let y = from.y;
  let [dx, dy] = HEADING_VECTOR[heading];
  for (let i = 0; i < steps; i++) {
    let nx = x + dx;
    let ny = y + dy;
    if (nx < 0 || nx >= MAP_WIDTH) {
      dx = -dx;
      nx = x + dx;
    }
    if (ny < 0 || ny >= MAP_HEIGHT) {
      dy = -dy;
      ny = y + dy;
    }
    if (nx < 0 || nx >= MAP_WIDTH || ny < 0 || ny >= MAP_HEIGHT) break;
    x = nx;
    y = ny;
    path.push({ x, y });
  }
  return path;
}

/** Immutably mark tiles visited. */
export function markVisited(map: GameMap, positions: readonly Position[]): GameMap {
  if (positions.length === 0) return map;
  const visitedIdx = new Set(positions.map((p) => tileIndex(p.x, p.y)));
  const tiles = map.tiles.map((t) =>
    visitedIdx.has(tileIndex(t.x, t.y)) && !t.visited ? { ...t, visited: true } : t,
  );
  return { ...map, tiles };
}

/** Fictional coordinate label for a grid tile (no real place names). */
export function tileCoordinate(x: number, y: number): string {
  const lat = 31.204 + y * 0.012 + x * 0.0017;
  const lon = 121.437 + x * 0.014 + y * 0.0013;
  return `${lat.toFixed(4)}° N, ${lon.toFixed(4)}° E`;
}

/** Short sighting label, e.g. "04·02". */
export function tileSight(x: number, y: number): string {
  return `${String(x + 1).padStart(2, "0")}·${String(y + 1).padStart(2, "0")}`;
}

export { TILE_COUNT, FRINGE_TILE_COUNT };
