/**
 * Battle sheet for the turn-based loop: monster plate, both HP bars and the
 * Attack action (plus Flee for wild encounters only). Every value shown here
 * comes from engine events, never from AI.
 */
import { ELEMENT_LABEL, monsterById } from "../data/monsters";
import type { AttackEvent, GameState } from "../engine/state";
import { partnerMaxHp } from "../engine/state";
import type { DisplaySkin } from "../skin";
import { animateDice, elementIcon, prefersReducedMotion, wait } from "./dice";
import { escapeHtml, plateHtml } from "./record";
import type { SfxName } from "./audio";

export interface BattleCallbacks {
  onAttack(): void;
  onFlee(): void;
  /** Dismiss the victory / knockout result. */
  onContinue(): void;
}

export class BattleView {
  private readonly root: HTMLElement;
  private readonly backdrop: HTMLElement;
  private readonly sfx: (name: SfxName) => void;
  private cb: BattleCallbacks | null = null;
  private busy = false;
  private boss = false;
  private maxHp = 1;
  private monsterId: string | null = null;
  private partnerMax = 1;

  private roundEl: HTMLElement | null = null;
  private hpNumEl: HTMLElement | null = null;
  private hpBarEl: HTMLElement | null = null;
  private hpFillEl: HTMLElement | null = null;
  private partnerNumEl: HTMLElement | null = null;
  private partnerFillEl: HTMLElement | null = null;
  private partnerBlockEl: HTMLElement | null = null;
  private diceEl: HTMLElement | null = null;
  private attackEl: HTMLButtonElement | null = null;
  private fleeEl: HTMLButtonElement | null = null;
  private hintEl: HTMLElement | null = null;
  private artWrapEl: HTMLElement | null = null;
  private fpEl: HTMLElement | null = null;
  private resultEl: HTMLElement | null = null;
  private actionsEl: HTMLElement | null = null;

  constructor(root: HTMLElement, backdrop: HTMLElement, sfx: (name: SfxName) => void) {
    this.root = root;
    this.backdrop = backdrop;
    this.sfx = sfx;
  }

  get isOpen(): boolean {
    return this.monsterId !== null;
  }

  open(state: GameState, display: DisplaySkin, callbacks: BattleCallbacks): void {
    const enc = state.encounter;
    if (!enc) throw new Error("BattleView.open requires an encounter");
    const monster = monsterById(enc.monsterId);
    this.cb = callbacks;
    this.busy = false;
    this.boss = enc.kind === "boss";
    this.monsterId = monster.id;
    this.maxHp = enc.maxHp;
    this.partnerMax = partnerMaxHp(state.partner);
    const weak = enc.weak
      ? `<b class="weak-flag">WEAK POINT <span>×2</span></b>`
      : `<span class="neutral-flag">neutral <span>×1</span></span>`;
    const partner = state.partner;

    this.root.classList.toggle("is-boss", this.boss);
    this.root.innerHTML = `
      <div class="battle-sheet${this.boss ? " battle-sheet--boss" : ""}" role="dialog" aria-modal="true" aria-labelledby="b-name">
        <div class="sheet-grip" aria-hidden="true"><span></span></div>
        <header class="battle-head">
          <span class="eyebrow"><i class="pulse-dot" aria-hidden="true"></i>${
            this.boss ? "BOSS ENCOUNTER · THE FINALE" : "WILD ENCOUNTER"
          }</span>
          <span class="round-label" id="b-round">ROUND 1</span>
        </header>
        <div class="battle-grid">
          <div class="battle-art-wrap" id="b-art">
            ${plateHtml(monster.id, display.image, display.name)}
            <span class="plate-tag${display.image ? " plate-tag--ai" : ""}" id="b-tag">${
              display.image ? "AI skin" : "Field plate"
            }</span>
            <div class="battle-hp" id="b-hp">
              <div class="hp-top">
                <span class="hp-label">HP</span>
                <span class="hp-nums"><b id="b-hp-num">${enc.hp}</b><span class="hp-max"> / ${enc.maxHp}</span></span>
              </div>
              <div class="hp-bar" id="b-hp-bar" role="progressbar" aria-label="Monster HP" aria-valuemin="0" aria-valuemax="${enc.maxHp}" aria-valuenow="${enc.hp}">
                <i class="hp-fill" id="b-hp-fill" style="width:${(enc.hp / enc.maxHp) * 100}%"></i>
                <span class="hp-ticks" aria-hidden="true"></span>
              </div>
              <span class="damage-float" id="b-damage" aria-hidden="true"></span>
            </div>
          </div>
          <div class="battle-info">
            <div class="battle-title-row">
              <h2 class="battle-name" id="b-name">${escapeHtml(display.name)}</h2>
              <span class="el-chip el-chip--${enc.element}" id="b-el">${elementIcon(enc.element)}${ELEMENT_LABEL[enc.element]}</span>
            </div>
            <p class="battle-blurb" id="b-blurb">“${escapeHtml(display.blurb)}”</p>
            <div class="stance-row${weak.includes("weak-flag") ? " is-weak" : ""}">
              <span class="stance-label">PARTNER ELEMENT</span>
              <span class="stance-value"><i class="stance-glyph stance-glyph--${partner.element}" aria-hidden="true">${elementIcon(partner.element)}</i><b>${ELEMENT_LABEL[partner.element]}</b><span class="stance-arrow" aria-hidden="true">→</span>${weak}</span>
            </div>
            <div class="partner-block${this.boss ? " is-boss" : ""}" id="b-partner">
              <div class="hp-top">
                <span class="hp-label">${escapeHtml(partner.monsterId.replace(/-/g, " "))} · LV ${partner.level}</span>
                <span class="hp-nums"><b id="b-partner-num">${partner.hp}</b><span class="hp-max"> / ${this.partnerMax}</span></span>
              </div>
              <div class="hp-bar hp-bar--partner" role="progressbar" aria-label="Partner HP" aria-valuemin="0" aria-valuemax="${this.partnerMax}" aria-valuenow="${partner.hp}">
                <i class="hp-fill" id="b-partner-fill" style="width:${(partner.hp / this.partnerMax) * 100}%"></i>
              </div>
            </div>
            <p class="battle-meta" id="b-fp">ATK +${partner.attackBonus} · ${state.partner.xp} XP${
              state.flags.adrenalineArmed ? " · <b>×2 NEXT HIT</b>" : ""
            }</p>
          </div>
        </div>
        <div class="battle-roll" id="b-roll">
          <div class="dice-tray" id="b-dice" aria-live="polite">${Array.from(
            { length: 2 },
            () => `<span class="die die--d6 die--ghost" aria-hidden="true"></span>`,
          ).join("")}</div>
          <div class="battle-actions" id="b-actions">
            <button class="primary-btn" id="b-attack" type="button">
              <span class="primary-btn__main">ATTACK</span>
              <span class="primary-btn__sub">2d6 · the monster answers</span>
            </button>
            ${
              this.boss
                ? ""
                : `<button class="ghost-btn" id="b-flee" type="button">
                    <span class="primary-btn__main">FLEE</span>
                    <span class="primary-btn__sub">escape · +2 XP</span>
                  </button>`
            }
          </div>
          <p class="battle-hint" id="b-hint">${
            this.boss ? "No retreat from the finale. Wear it down." : "Both sides strike each round."
          }</p>
        </div>
        <div class="battle-result" id="b-result" hidden></div>
      </div>`;

    this.roundEl = this.q("#b-round");
    this.hpNumEl = this.q("#b-hp-num");
    this.hpBarEl = this.q("#b-hp-bar");
    this.hpFillEl = this.q("#b-hp-fill");
    this.partnerNumEl = this.q("#b-partner-num");
    this.partnerFillEl = this.q("#b-partner-fill");
    this.partnerBlockEl = this.q("#b-partner");
    this.diceEl = this.q("#b-dice");
    this.attackEl = this.q("#b-attack") as HTMLButtonElement | null;
    this.fleeEl = this.q("#b-flee") as HTMLButtonElement | null;
    this.hintEl = this.q("#b-hint");
    this.artWrapEl = this.q("#b-art");
    this.fpEl = this.q("#b-fp");
    this.resultEl = this.q("#b-result");
    this.actionsEl = this.q("#b-actions");

    this.attackEl?.addEventListener("click", () => {
      if (this.busy) return;
      this.cb?.onAttack();
    });
    this.fleeEl?.addEventListener("click", () => {
      if (this.busy) return;
      this.cb?.onFlee();
    });

    this.backdrop.hidden = false;
    this.root.hidden = false;
    this.root.classList.remove("is-open");
    document.body.classList.add("has-sheet");
    requestAnimationFrame(() => this.root.classList.add("is-open"));
    window.setTimeout(
      () => this.attackEl?.focus({ preventScroll: true }),
      prefersReducedMotion() ? 0 : 60,
    );
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T | null {
    return this.root.querySelector<T>(sel);
  }

  private setActionsDisabled(value: boolean): void {
    this.busy = value;
    if (this.attackEl) this.attackEl.disabled = value;
    if (this.fleeEl) this.fleeEl.disabled = value;
  }

  /** Update the partner strip after a level-up or heal happens mid-battle. */
  syncPartner(state: GameState): void {
    this.partnerMax = partnerMaxHp(state.partner);
    if (this.partnerNumEl) this.partnerNumEl.textContent = String(state.partner.hp);
    if (this.partnerFillEl) {
      this.partnerFillEl.style.width = `${(state.partner.hp / this.partnerMax) * 100}%`;
    }
    if (this.fpEl) {
      this.fpEl.innerHTML = `ATK +${state.partner.attackBonus} · ${state.partner.xp} XP${
        state.flags.adrenalineArmed ? " · <b>×2 NEXT HIT</b>" : ""
      }`;
    }
  }

  async playAttack(event: AttackEvent): Promise<void> {
    this.setActionsDisabled(true);
    if (this.diceEl) await animateDice(this.diceEl, event.dice, 210);
    if (this.roundEl) this.roundEl.textContent = `ROUND ${event.round}`;
    if (event.weak) this.sfx("weak");
    this.sfx("hit");

    if (this.artWrapEl && !prefersReducedMotion()) {
      this.artWrapEl.classList.remove("is-hit");
      void this.artWrapEl.offsetWidth;
      this.artWrapEl.classList.add("is-hit");
    }
    this.floatDamage(event.damage, event.weak, event.adrenaline);
    this.animateMonsterHp(event.hpBefore, event.hpAfter);

    if (this.hintEl) {
      const bonus = event.attackBonus > 0 ? ` + ${event.attackBonus} ATK` : "";
      const adr = event.adrenaline ? " × 2 adrenaline" : "";
      this.hintEl.textContent = `Struck for ${event.damage}${event.weak ? " (weak point ×2)" : ""}${adr}.${
        event.counter > 0 ? ` The monster answers for ${event.counter}.` : ""
      }${bonus}`;
    }
    if (event.counter > 0) {
      this.animatePartnerHp(event.partnerHpAfter);
      this.flashPartner();
    }

    await wait(prefersReducedMotion() ? 40 : 420);

    if (event.defeated) {
      this.artWrapEl?.classList.add("is-broken");
      this.showResult(event);
      return;
    }
    if (event.phaseAfter === "lost") {
      this.showResult(event);
      return;
    }
    this.setActionsDisabled(false);
  }

  private floatDamage(damage: number, weak: boolean, adrenaline: boolean): void {
    const el = this.q("#b-damage");
    if (!el) return;
    el.className = `damage-float${weak ? " is-weak" : ""}`;
    const tags = `${weak ? "<small>×2</small>" : ""}${adrenaline ? "<small>×2</small>" : ""}`;
    el.innerHTML = `-${damage}${tags}`;
    if (prefersReducedMotion() || typeof el.animate !== "function") {
      window.setTimeout(() => el.classList.add("is-gone"), 500);
      return;
    }
    el.classList.remove("is-gone");
    el.animate(
      [
        { transform: "translate(-50%, 6px) scale(.7)", opacity: 0 },
        { transform: "translate(-50%, -10px) scale(1.12)", opacity: 1, offset: 0.25 },
        { transform: "translate(-50%, -40px) scale(1)", opacity: 0 },
      ],
      { duration: 850, easing: "cubic-bezier(.2,.7,.3,1)" },
    );
  }

  private animateMonsterHp(from: number, to: number): void {
    const fill = this.hpFillEl;
    const num = this.hpNumEl;
    if (fill) fill.style.width = `${(to / this.maxHp) * 100}%`;
    if (this.hpBarEl) this.hpBarEl.setAttribute("aria-valuenow", String(to));
    if (!num) return;
    if (prefersReducedMotion()) {
      num.textContent = String(to);
      return;
    }
    const start = performance.now();
    const duration = 240;
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / duration);
      const value = Math.round(from + (to - from) * (1 - (1 - t) * (1 - t)));
      num.textContent = String(value);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private animatePartnerHp(to: number): void {
    if (this.partnerNumEl) this.partnerNumEl.textContent = String(to);
    if (this.partnerFillEl) this.partnerFillEl.style.width = `${(to / this.partnerMax) * 100}%`;
    if (this.partnerBlockEl) {
      this.partnerBlockEl.classList.toggle("is-low", to > 0 && to <= this.partnerMax * 0.25);
      this.partnerBlockEl.classList.toggle("is-empty", to === 0);
    }
  }

  private flashPartner(): void {
    if (!this.partnerBlockEl || prefersReducedMotion()) return;
    this.partnerBlockEl.classList.remove("is-hit");
    void this.partnerBlockEl.offsetWidth;
    this.partnerBlockEl.classList.add("is-hit");
  }

  private showResult(event: AttackEvent): void {
    const result = this.resultEl;
    this.setActionsDisabled(true);
    if (this.actionsEl) this.actionsEl.hidden = true;
    if (!result) return;
    let kicker: string;
    let title: string;
    let copy: string;
    let button: string;
    if (event.phaseAfter === "won") {
      kicker = "THE FINALE · CLEARED";
      title = "The Boss goes down";
      copy = "The corridor exhales. Every step was worth it.";
      button = "See the ending";
      this.sfx("win");
    } else if (event.phaseAfter === "lost") {
      kicker = "PARTNER DOWN";
      title = "The night closes in";
      copy = "Your partner cannot go on. The crevice keeps its secret tonight.";
      button = "See the ending";
      this.sfx("escape");
    } else {
      kicker = this.boss ? "BOSS WOUNDED" : "SPECIMEN DEFEATED";
      title = this.boss ? "Still standing" : "It falls still";
      copy = `+${event.xpGained} XP${event.healed > 0 ? ` · partner recovers ${event.healed} HP` : ""}.`;
      button = event.bossStarted ? "Face the Boss" : "Continue";
      this.sfx("stamp");
    }
    result.hidden = false;
    result.innerHTML = `
      <p class="reveal-kicker"><span>${kicker}</span><span class="reveal-roll">+${event.xpGained} XP</span></p>
      <h3 class="battle-result-title">${title}</h3>
      <p class="battle-result-copy">${escapeHtml(copy)}</p>
      <button class="primary-btn primary-btn--continue" id="b-continue" type="button">
        <span class="primary-btn__main">${button}</span>
        <span class="primary-btn__sub">${
          event.phaseAfter === "battle" ? "next encounter" : "settle the run"
        }</span>
      </button>`;
    const btn = result.querySelector<HTMLButtonElement>("#b-continue");
    btn?.addEventListener("click", () => {
      if (!this.busy) return;
      this.cb?.onContinue();
    });
    result.classList.add("is-visible");
    window.setTimeout(
      () => btn?.focus({ preventScroll: true }),
      prefersReducedMotion() ? 0 : 220,
    );
  }

  close(): void {
    this.root.classList.remove("is-open", "is-boss");
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.backdrop.hidden = true;
    document.body.classList.remove("has-sheet");
    this.monsterId = null;
    this.cb = null;
    this.busy = false;
    this.boss = false;
    this.roundEl = null;
    this.hpNumEl = null;
    this.hpBarEl = null;
    this.hpFillEl = null;
    this.partnerNumEl = null;
    this.partnerFillEl = null;
    this.partnerBlockEl = null;
    this.diceEl = null;
    this.attackEl = null;
    this.fleeEl = null;
    this.hintEl = null;
    this.artWrapEl = null;
    this.fpEl = null;
    this.resultEl = null;
    this.actionsEl = null;
  }
}
