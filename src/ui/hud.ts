/**
 * Slim status strip: partner HP / level / XP, step counter, journal entry.
 * All values come from the engine state, never from AI.
 */
import { MAX_STEPS } from "../config";
import { ELEMENT_LABEL } from "../data/monsters";
import { partnerMaxHp, type GameState } from "../engine/state";
import { elementIcon } from "./dice";

export class HudView {
  private readonly el: HTMLElement;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  render(state: GameState): void {
    const partner = state.partner;
    const maxHp = partnerMaxHp(partner);
    const xpInto = state.pendingLevelUps > 0 ? 100 : (partner.xp % 10) * 10;
    const recorded = state.defeatedIds.length;
    this.el.innerHTML = `
      <div class="hud-inner">
        <div class="partner-strip">
          <span class="partner-icon partner-icon--${partner.element}" aria-hidden="true">${elementIcon(partner.element)}</span>
          <span class="partner-text">
            <b class="partner-name">${partner.monsterId.replace(/-/g, " ")}</b>
            <span class="partner-sub">${ELEMENT_LABEL[partner.element]} · LV ${partner.level} · ATK +${partner.attackBonus}</span>
          </span>
          <span class="partner-hp">
            <span class="partner-hp-nums"><b>${partner.hp}</b> / ${maxHp}</span>
            <span class="partner-hp-bar" role="progressbar" aria-label="Partner HP" aria-valuemin="0" aria-valuemax="${maxHp}" aria-valuenow="${partner.hp}">
              <i style="width:${(partner.hp / maxHp) * 100}%"></i>
            </span>
          </span>
        </div>
        <div class="hud-meters">
          <div class="meter"><span class="meter-label">STEP</span><span class="meter-value">${state.step} / ${MAX_STEPS}</span></div>
          <div class="meter"><span class="meter-label">XP</span><span class="meter-value">${partner.xp}</span></div>
          <div class="meter"><span class="meter-label">JOURNAL</span><span class="meter-value">${recorded} / 6</span></div>
          <button type="button" class="journal-link" id="journal-link">Field journal</button>
        </div>
      </div>
      <div class="xp-track" aria-hidden="true"><i style="width:${xpInto}%"></i></div>`;
  }
}
