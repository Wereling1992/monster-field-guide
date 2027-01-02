/**
 * Three-lane corridor view: three preview cards for the next step, the current
 * step counter and the lane the partner last took. Presentation only — every
 * rule and every random draw lives in the engine.
 */
import type { GameState, LanePreview } from "../engine/state";
import { MAX_STEPS } from "../config";
import { LANE_LABELS, TERRAIN_LABEL, type Lane, type StepContent, type Terrain } from "../engine/trail";
import { prefersReducedMotion } from "./dice";

const TERRAIN_COPY: Record<Terrain, string> = {
  pavement: "Quiet paving. Fewer things stir.",
  fringe: "Fringe grass. High chance of an encounter.",
  water: "Standwater. Events gather here.",
};

const CONTENT_COPY: Record<StepContent, string> = {
  monster: "Encounter",
  event: "Event",
  empty: "Empty",
};

export class LanesView {
  private readonly el: HTMLElement;
  private onPick: ((lane: Lane) => void) | null = null;
  private busy = false;

  constructor(el: HTMLElement, onPick: (lane: Lane) => void) {
    this.el = el;
    this.onPick = onPick;
  }

  render(state: GameState, previews: readonly LanePreview[] | null, opts: { busy?: boolean } = {}): void {
    this.busy = opts.busy ?? false;
    const active = state.phase === "explore" && previews !== null && !this.busy;
    const progress = Math.min(100, (state.step / MAX_STEPS) * 100);
    const cards = previews
      ? previews
          .map((preview, i) => {
            const content = preview.content
              ? `<span class="lane-content lane-content--${preview.content}">${CONTENT_COPY[preview.content]}</span>`
              : `<span class="lane-content lane-content--unknown">Unread</span>`;
            return `<button type="button" class="lane-card lane-card--${preview.terrain}" data-lane="${i}"
              ${active ? "" : "disabled"} aria-label="Take the ${LANE_LABELS[i]} lane, ${TERRAIN_LABEL[preview.terrain]}. ${TERRAIN_COPY[preview.terrain]}">
              <span class="lane-name">${LANE_LABELS[i]}</span>
              <span class="lane-terrain"><i class="swatch swatch--${preview.terrain}" aria-hidden="true"></i>${TERRAIN_LABEL[preview.terrain]}</span>
              ${content}
              <span class="lane-step">STEP ${state.step + 1}</span>
            </button>`;
          })
          .join("")
      : `<div class="lanes-sealed"><p class="lanes-sealed-title">Thirty steps walked</p><p class="lanes-sealed-copy">The corridor ends at the Boss.</p></div>`;

    this.el.innerHTML = `
      <div class="panel lanes-panel">
        <header class="panel-head">
          <div>
            <h2 class="panel-title">Three Lanes</h2>
            <p class="panel-sub">Pick a lane, take one step. ${
              state.flags.echoArmed ? "Echo Chamber reveals the next cells." : "The next cell's terrain is visible."
            }</p>
          </div>
          <div class="step-stack">
            <span class="coord-label">STEP</span>
            <span class="step-count">${state.step} / ${MAX_STEPS}</span>
          </div>
        </header>
        <div class="lane-track" aria-hidden="true"><i style="width:${progress}%"></i></div>
        <div class="lanes-grid" role="group" aria-label="Choose a lane for the next step">${cards}</div>
        <footer class="lanes-footer">
          <span class="lane-legend"><i class="swatch swatch--pavement"></i>Pavement</span>
          <span class="lane-legend"><i class="swatch swatch--fringe"></i>Fringe Grass</span>
          <span class="lane-legend"><i class="swatch swatch--water"></i>Standwater</span>
          <span class="lane-terrain-note">${
            state.phase === "boss"
              ? "Boss encounter — no more steps."
              : state.step >= MAX_STEPS
                ? "Boss phase."
                : TERRAIN_COPY[state.terrain]
          }</span>
        </footer>
      </div>`;

    for (const card of this.el.querySelectorAll<HTMLButtonElement>(".lane-card")) {
      card.addEventListener("click", () => {
        if (this.busy) return;
        const lane = Number(card.dataset.lane) as Lane;
        this.onPick?.(lane);
      });
    }
  }

  /** Short landing flash on the chosen lane before the sheet opens. */
  animatePick(lane: Lane): Promise<void> {
    const card = this.el.querySelector<HTMLElement>(`.lane-card[data-lane="${lane}"]`);
    if (!card || prefersReducedMotion()) return Promise.resolve();
    card.classList.add("is-taken");
    return new Promise((resolve) => window.setTimeout(resolve, 320));
  }

  setBusy(value: boolean): void {
    this.busy = value;
    for (const card of this.el.querySelectorAll<HTMLButtonElement>(".lane-card")) {
      card.disabled = value;
    }
  }
}
