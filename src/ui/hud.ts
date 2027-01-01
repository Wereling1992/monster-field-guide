import { ELEMENTS, ELEMENT_LABEL, type Element } from "../data/monsters";
import { diceCountFor } from "../engine/battle";
import type { GameState } from "../engine/state";
import { elementIcon } from "./dice";

/** Slim status strip: element slots on record, dice pool, specimens, turn. */
export class HudView {
  private readonly el: HTMLElement;
  private filled = new Set<Element>();
  private initialised = false;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  render(state: GameState): void {
    const nowFilled = new Set(state.captured.map((c) => c.element));
    const newlyFilled = new Set<Element>();
    if (this.initialised) {
      for (const el of nowFilled) if (!this.filled.has(el)) newlyFilled.add(el);
    }
    this.filled = nowFilled;
    this.initialised = true;

    const slots = ELEMENTS.map((el) => {
      const have = nowFilled.has(el);
      return `<div class="slot slot--${el}${have ? " is-filled" : ""}${newlyFilled.has(el) ? " is-new" : ""}" data-element="${el}">
        <span class="slot-icon" aria-hidden="true">${elementIcon(el)}</span>
        <span class="slot-text"><b>${ELEMENT_LABEL[el]}</b><small>${have ? "on record" : "not yet filed"}</small></span>
        <span class="slot-mark" aria-hidden="true">${have ? `<svg viewBox="0 0 16 16"><path d="M3 8.6 L6.4 12 L13 4.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ""}</span>
      </div>`;
    }).join("");

    const dice = diceCountFor(state.captured.length);
    this.el.innerHTML = `
      <div class="hud-inner">
        <div class="hud-slots" role="group" aria-label="Elements on record: ${nowFilled.size} of 3">${slots}</div>
        <div class="hud-meters">
          <div class="meter"><span class="meter-label">DICE POOL</span><span class="meter-value" id="hud-dice">${dice}d6</span></div>
          <div class="meter"><span class="meter-label">SPECIMENS</span><span class="meter-value" id="hud-specimens">${state.captured.length}</span></div>
          <div class="meter"><span class="meter-label">TURN</span><span class="meter-value" id="hud-turn">${state.turn}</span></div>
        </div>
      </div>`;
  }
}
