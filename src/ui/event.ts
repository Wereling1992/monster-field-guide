/**
 * Event sheet: the five hard-coded random events plus the level-up choice.
 * Pure presentation; the engine has already applied every numeric effect.
 */
import type { LevelChoice } from "../engine/state";
import type { EventDef } from "../data/events";
import { prefersReducedMotion } from "./dice";
import type { SfxName } from "./audio";

export interface EventCallbacks {
  onContinue(): void;
  onLevelChoice(choice: LevelChoice): void;
}

export class EventView {
  private readonly root: HTMLElement;
  private readonly backdrop: HTMLElement;
  private readonly sfx: (name: SfxName) => void;
  private cb: EventCallbacks | null = null;
  private openFlag = false;

  constructor(root: HTMLElement, backdrop: HTMLElement, sfx: (name: SfxName) => void) {
    this.root = root;
    this.backdrop = backdrop;
    this.sfx = sfx;
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  private show(html: string): void {
    this.root.innerHTML = `<div class="event-sheet" role="dialog" aria-modal="true">${html}</div>`;
    this.root.hidden = false;
    this.backdrop.hidden = false;
    this.openFlag = true;
    document.body.classList.add("has-sheet");
    requestAnimationFrame(() => this.root.classList.add("is-open"));
  }

  openEvent(def: EventDef, callbacks: EventCallbacks): void {
    this.cb = callbacks;
    this.show(`
      <div class="sheet-grip" aria-hidden="true"><span></span></div>
      <p class="event-kicker">RANDOM EVENT</p>
      <h2 class="event-name">${def.name}</h2>
      <p class="event-copy">${def.description}</p>
      <p class="event-effect">${def.effect}</p>
      <button class="primary-btn" id="ev-continue" type="button">
        <span class="primary-btn__main">Continue</span>
        <span class="primary-btn__sub">back to the lanes</span>
      </button>`);
    this.sfx("encounter");
    this.bindContinue();
  }

  openLevelUp(
    opts: { readonly level: number; readonly attackBonus: number; readonly hpBonus: number; readonly pending: number },
    callbacks: EventCallbacks,
  ): void {
    this.cb = callbacks;
    this.show(`
      <div class="sheet-grip" aria-hidden="true"><span></span></div>
      <p class="event-kicker">LEVEL ${opts.level} · CHOOSE ONE</p>
      <h2 class="event-name">Your partner grows</h2>
      <p class="event-copy">${
        opts.pending > 1 ? `${opts.pending} upgrades are waiting.` : "Pick one upgrade for the road ahead."
      }</p>
      <div class="level-choices">
        <button class="level-choice" id="lv-attack" type="button">
          <span class="level-choice-name">Sharper strike</span>
          <span class="level-choice-value">+2 ATK</span>
          <span class="level-choice-note">current +${opts.attackBonus}</span>
        </button>
        <button class="level-choice" id="lv-hp" type="button">
          <span class="level-choice-name">Thicker shell</span>
          <span class="level-choice-value">+4 HP</span>
          <span class="level-choice-note">current +${opts.hpBonus}</span>
        </button>
      </div>`);
    this.sfx("encounter");
    const attack = this.root.querySelector<HTMLButtonElement>("#lv-attack");
    const hp = this.root.querySelector<HTMLButtonElement>("#lv-hp");
    attack?.addEventListener("click", () => {
      if (!this.openFlag) return;
      this.cb?.onLevelChoice("attack");
    });
    hp?.addEventListener("click", () => {
      if (!this.openFlag) return;
      this.cb?.onLevelChoice("hp");
    });
    window.setTimeout(
      () => attack?.focus({ preventScroll: true }),
      prefersReducedMotion() ? 0 : 80,
    );
  }

  private bindContinue(): void {
    const btn = this.root.querySelector<HTMLButtonElement>("#ev-continue");
    btn?.addEventListener("click", () => {
      if (!this.openFlag) return;
      this.cb?.onContinue();
    });
    window.setTimeout(
      () => btn?.focus({ preventScroll: true }),
      prefersReducedMotion() ? 0 : 80,
    );
  }

  close(): void {
    this.root.classList.remove("is-open");
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.backdrop.hidden = true;
    this.openFlag = false;
    this.cb = null;
    document.body.classList.remove("has-sheet");
  }
}
