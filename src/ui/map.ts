/**
 * The 8x6 survey grid: terrain tiles, visited marks, coordinate labels and
 * the player token with its short hop animation. Presentation only — every
 * decision comes from the engine.
 */
import {
  TERRAIN_LABEL,
  tileCoordinate,
  tileSight,
  type GameMap,
  type Heading,
  type Position,
  type Terrain,
} from "../engine/map";
import type { GameState } from "../engine/state";
import { prefersReducedMotion } from "./dice";

const TERRAIN_HINT: Record<Terrain, string> = {
  pavement: "Quiet paving.",
  fringe: "Fringe grass — something could stir here.",
  water: "Standwater. Only reflections.",
};

/** Total hop time stays under the 250ms animation budget for a full d6 move. */
const HOP_MS = 40;

export class MapView {
  private readonly el: HTMLElement;
  private seed = "";
  private board: HTMLElement | null = null;
  private token: HTMLElement | null = null;
  private tiles: HTMLElement[] = [];
  private coordEl: HTMLElement | null = null;
  private visitedEl: HTMLElement | null = null;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  /** Build (or reuse) the grid DOM for a game state. */
  render(state: GameState, opts: { interactive?: boolean } = {}): void {
    if (this.seed !== state.seed || !this.board) this.build(state.map);
    this.update(state);
    this.el.dataset.interactive = opts.interactive ? "true" : "false";
  }

  private build(map: GameMap): void {
    this.seed = map.seed;
    const tiles = map.tiles
      .map((t) => {
        const i = t.y * map.width + t.x;
        return `<div class="tile tile--${t.terrain}" data-terrain="${t.terrain}" data-x="${t.x}" data-y="${t.y}" style="--i:${i}"><span class="tile-tuft" aria-hidden="true"></span><span class="tile-ripple" aria-hidden="true"></span><span class="tile-mark" aria-hidden="true"></span></div>`;
      })
      .join("");

    this.el.innerHTML = `
      <div class="panel map-card">
        <header class="panel-head">
          <div>
            <h2 class="panel-title">Survey Grid</h2>
            <p class="panel-sub">8 × 6 · 20 fringe grass · 48 tiles</p>
          </div>
          <div class="coord-stack">
            <span class="coord-label">CURRENT FIX</span>
            <span class="coord" id="map-coord">00·00</span>
          </div>
        </header>
        <div class="map-board" id="map-board" role="img" aria-label="Survey grid">
          <div class="map-tiles">${tiles}</div>
          <div class="map-token" id="map-token" data-heading="e" aria-hidden="true">
            <span class="token-pulse"></span>
            <span class="token-arrow"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 L10.4 10 L6 7.9 L1.6 10 Z" fill="currentColor"/></svg></span>
            <span class="token-core"></span>
          </div>
          <div class="map-scan" aria-hidden="true"></div>
        </div>
        <footer class="map-legend" aria-hidden="true">
          <span class="legend-item"><i class="swatch swatch--pavement"></i>Pavement</span>
          <span class="legend-item"><i class="swatch swatch--fringe"></i>Fringe Grass</span>
          <span class="legend-item"><i class="swatch swatch--water"></i>Standwater</span>
          <span class="legend-visited" id="map-visited"></span>
        </footer>
      </div>`;

    this.board = this.el.querySelector<HTMLElement>("#map-board");
    this.token = this.el.querySelector<HTMLElement>("#map-token");
    this.coordEl = this.el.querySelector<HTMLElement>("#map-coord");
    this.visitedEl = this.el.querySelector<HTMLElement>("#map-visited");
    this.tiles = Array.from(this.el.querySelectorAll<HTMLElement>(".tile"));
  }

  /** Sync tiles, token and labels with the current state (no animation). */
  update(state: GameState): void {
    if (!this.token) return;
    const { x, y, heading } = state.player;
    let visited = 0;
    for (const tile of this.tiles) {
      const tx = Number(tile.dataset.x);
      const ty = Number(tile.dataset.y);
      const t = state.map.tiles[ty * state.map.width + tx];
      if (!t) continue;
      tile.classList.toggle("is-visited", t.visited);
      tile.classList.toggle("is-current", tx === x && ty === y);
      if (t.visited) visited++;
    }
    this.setToken(x, y, heading);
    const terrain = state.map.tiles[y * state.map.width + x]?.terrain ?? "pavement";
    if (this.coordEl) this.coordEl.textContent = `${tileSight(x, y)} · ${tileCoordinate(x, y)}`;
    if (this.visitedEl) this.visitedEl.textContent = `${visited}/48 surveyed`;
    if (this.board) {
      this.board.setAttribute(
        "aria-label",
        `Survey grid, 8 by 6. You are at grid ${tileSight(x, y)} on ${TERRAIN_LABEL[terrain]}. ${tileCoordinate(x, y)}. ${visited} of 48 tiles surveyed.`,
      );
    }
    this.el.dataset.terrain = terrain;
  }

  private setToken(x: number, y: number, heading: Heading): void {
    if (!this.token) return;
    this.token.style.setProperty("--x", String(x));
    this.token.style.setProperty("--y", String(y));
    this.token.dataset.heading = heading;
  }

  private tileIndexAt(pos: Position): number {
    return pos.y * 8 + pos.x;
  }

  /**
   * Hop the token along the engine's path, then pulse the landing tile.
   * `pulse` is "encounter" when the tile stirred, "quiet" for a normal landing.
   */
  async animateMove(
    from: Position,
    path: readonly Position[],
    heading: Heading,
    pulse: "encounter" | "quiet" | "none",
  ): Promise<void> {
    if (!this.token) return;
    const reduced = prefersReducedMotion();
    const landing = path[path.length - 1] ?? from;
    if (reduced || path.length === 0) {
      this.setToken(landing.x, landing.y, heading);
    } else {
      this.setToken(from.x, from.y, heading);
      for (const step of path) {
        // Force a style flush so each hop transitions from the previous tile.
        void this.token.offsetWidth;
        this.token.classList.add("is-hopping");
        this.setToken(step.x, step.y, heading);
        await new Promise<void>((resolve) => window.setTimeout(resolve, HOP_MS));
      }
      this.token.classList.remove("is-hopping");
    }
    if (pulse !== "none") this.pulse(landing, pulse);
  }

  private pulse(pos: Position, kind: "encounter" | "quiet"): void {
    const tile = this.tiles[this.tileIndexAt(pos)];
    if (!tile) return;
    const cls = kind === "encounter" ? "is-stirring" : "is-landing";
    tile.classList.remove("is-stirring", "is-landing");
    void tile.offsetWidth;
    tile.classList.add(cls);
    window.setTimeout(() => tile.classList.remove(cls), 720);
  }

  hintFor(state: GameState): string {
    const terrain = state.map.tiles[state.player.y * state.map.width + state.player.x]?.terrain ?? "pavement";
    return TERRAIN_HINT[terrain];
  }
}
