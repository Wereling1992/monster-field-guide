/**
 * Battle sheet: specimen plate, locked stance, HP bar and the single action
 * button that drives the whole exchange (STRIKE -> CAST CAPTURE -> record
 * reveal). All values shown here come from engine events, never from AI.
 */
import { CAPTURE_DC, MONSTER_HP } from "../config";
import { ELEMENT_LABEL, monsterById, type MonsterDef } from "../data/monsters";
import type { CapturedRecord, GameState, StrikeEvent, CaptureEvent } from "../engine/state";
import type { DisplaySkin } from "../skin";
import { animateDice, elementIcon, prefersReducedMotion, wait } from "./dice";
import { escapeHtml, plateHtml, recordCardHtml } from "./record";
import type { SfxName } from "./audio";

export interface BattleCallbacks {
  /** The single primary button was pressed (strike or capture, depending on phase). */
  onPrimary(): void;
  /** Player dismissed a successful capture reveal. */
  onContinue(): void;
  /** Escape animation finished after a failed capture roll. */
  onSettled(): void;
}

export interface StrikeDisplayOptions {
  readonly diceCount: number;
  readonly capturedCount: number;
}

export interface CaptureDisplayOptions {
  readonly monster: MonsterDef;
  readonly display: DisplaySkin;
  /** Present on a successful capture. */
  readonly record: CapturedRecord | null;
}

export class BattleView {
  private readonly root: HTMLElement;
  private readonly backdrop: HTMLElement;
  private readonly sfx: (name: SfxName) => void;
  private cb: BattleCallbacks | null = null;
  private busy = false;
  private maxHp = MONSTER_HP;
  private monsterId: string | null = null;
  private revealRecord: CapturedRecord | null = null;

  private nameEl: HTMLElement | null = null;
  private blurbEl: HTMLElement | null = null;
  private roundEl: HTMLElement | null = null;
  private hpNumEl: HTMLElement | null = null;
  private hpBarEl: HTMLElement | null = null;
  private hpFillEl: HTMLElement | null = null;
  private hpBlockEl: HTMLElement | null = null;
  private damageEl: HTMLElement | null = null;
  private artWrapEl: HTMLElement | null = null;
  private tagEl: HTMLElement | null = null;
  private stampEl: HTMLElement | null = null;
  private diceEl: HTMLElement | null = null;
  private primaryEl: HTMLButtonElement | null = null;
  private hintEl: HTMLElement | null = null;
  private rollEl: HTMLElement | null = null;
  private revealEl: HTMLElement | null = null;

  constructor(root: HTMLElement, backdrop: HTMLElement, sfx: (name: SfxName) => void) {
    this.root = root;
    this.backdrop = backdrop;
    this.sfx = sfx;
    if (this.backdrop) this.backdrop.hidden = true;
  }

  get isOpen(): boolean {
    return this.monsterId !== null;
  }

  /** Build the sheet for a fresh encounter and slide it in. */
  open(state: GameState, display: DisplaySkin, callbacks: BattleCallbacks): void {
    const enc = state.encounter;
    if (!enc) throw new Error("BattleView.open requires an active encounter");
    const monster = monsterById(enc.monsterId);
    this.cb = callbacks;
    this.busy = false;
    this.monsterId = monster.id;
    this.revealRecord = null;
    this.maxHp = enc.maxHp;
    const diceCount = Math.min(4, state.captured.length + 2);
    const weak = enc.weak;
    const weakCopy = weak
      ? `<b class="weak-flag">WEAK POINT <span>×2</span></b>`
      : `<span class="neutral-flag">neutral <span>×1</span></span>`;

    this.root.innerHTML = `
      <div class="battle-sheet" role="dialog" aria-modal="true" aria-labelledby="b-name">
        <div class="sheet-grip" aria-hidden="true"><span></span></div>
        <header class="battle-head">
          <span class="eyebrow"><i class="pulse-dot" aria-hidden="true"></i>SPECIMEN ENCOUNTER</span>
          <span class="round-label" id="b-round">ROUND 1</span>
        </header>
        <div class="battle-grid">
          <div class="battle-art-wrap" id="b-art">
            ${plateHtml(monster.id, display.image, display.name)}
            <span class="plate-tag${display.image ? " plate-tag--ai" : ""}" id="b-tag">${display.image ? "AI skin" : "Field plate"}</span>
            <div class="stamp" id="b-stamp" hidden></div>
          </div>
          <div class="battle-info">
            <div class="battle-title-row">
              <h2 class="battle-name" id="b-name">${escapeHtml(display.name)}</h2>
              <span class="el-chip el-chip--${enc.element}" id="b-el">${elementIcon(enc.element)}${ELEMENT_LABEL[enc.element]}</span>
            </div>
            <p class="battle-blurb" id="b-blurb">“${escapeHtml(display.blurb)}”</p>
            <div class="stance-row${weak ? " is-weak" : ""}">
              <span class="stance-label">LOCKED STANCE</span>
              <span class="stance-value"><i class="stance-glyph stance-glyph--${enc.stance}" aria-hidden="true">${elementIcon(enc.stance)}</i><b>${ELEMENT_LABEL[enc.stance]}</b><span class="stance-arrow" aria-hidden="true">→</span>${weakCopy}</span>
            </div>
            <div class="hp-block" id="b-hp">
              <div class="hp-top">
                <span class="hp-label">HP</span>
                <span class="hp-nums"><b id="b-hp-num">${enc.hp}</b><span class="hp-max"> / ${enc.maxHp}</span></span>
              </div>
              <div class="hp-bar" id="b-hp-bar" role="progressbar" aria-label="Specimen HP" aria-valuemin="0" aria-valuemax="${enc.maxHp}" aria-valuenow="${enc.hp}">
                <i class="hp-fill" id="b-hp-fill" style="width:${(enc.hp / enc.maxHp) * 100}%"></i>
                <span class="hp-ticks" aria-hidden="true"></span>
              </div>
              <span class="damage-float" id="b-damage" aria-hidden="true"></span>
            </div>
          </div>
        </div>
        <div class="battle-roll" id="b-roll">
          <div class="dice-tray" id="b-dice" aria-live="polite">${Array.from(
            { length: diceCount },
            () => `<span class="die die--d6 die--ghost" aria-hidden="true"></span>`,
          ).join("")}</div>
          <button class="primary-btn" id="b-primary" type="button">
            <span class="primary-btn__main">STRIKE</span>
            <span class="primary-btn__sub">roll ${diceCount}d6</span>
          </button>
          <p class="battle-hint" id="b-hint">The specimen never strikes back. Roll to wear it down.</p>
        </div>
        <div class="reveal" id="b-reveal" hidden></div>
      </div>`;

    this.nameEl = this.q("#b-name");
    this.blurbEl = this.q("#b-blurb");
    this.roundEl = this.q("#b-round");
    this.hpNumEl = this.q("#b-hp-num");
    this.hpBarEl = this.q("#b-hp-bar");
    this.hpFillEl = this.q("#b-hp-fill");
    this.hpBlockEl = this.q("#b-hp");
    this.damageEl = this.q("#b-damage");
    this.artWrapEl = this.q("#b-art");
    this.tagEl = this.q("#b-tag");
    this.stampEl = this.q("#b-stamp");
    this.diceEl = this.q("#b-dice");
    this.primaryEl = this.q("#b-primary") as HTMLButtonElement | null;
    this.hintEl = this.q("#b-hint");
    this.rollEl = this.q("#b-roll");
    this.revealEl = this.q("#b-reveal");

    this.primaryEl?.addEventListener("click", () => {
      if (this.busy || !this.primaryEl || this.primaryEl.disabled) return;
      this.cb?.onPrimary();
    });

    this.backdrop.hidden = false;
    this.root.hidden = false;
    document.body.classList.add("has-sheet");
    // Next frame so the entrance transition runs.
    requestAnimationFrame(() => this.root.classList.add("is-open"));
    if (!prefersReducedMotion()) {
      window.setTimeout(() => this.primaryEl?.focus({ preventScroll: true }), 60);
    } else {
      this.primaryEl?.focus({ preventScroll: true });
    }
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T | null {
    return this.root.querySelector<T>(sel);
  }

  private setPrimary(main: string, sub: string, enabled: boolean): void {
    if (!this.primaryEl) return;
    this.primaryEl.innerHTML = `<span class="primary-btn__main">${main}</span><span class="primary-btn__sub">${sub}</span>`;
    this.primaryEl.disabled = !enabled;
    if (enabled) this.primaryEl.focus({ preventScroll: true });
  }

  /** Update name/blurb/art in place when an AI skin resolves mid-encounter. */
  refreshDisplay(display: DisplaySkin): void {
    if (!this.monsterId) return;
    if (this.nameEl) this.nameEl.textContent = display.name;
    if (this.blurbEl) this.blurbEl.textContent = `“${display.blurb}”`;
    // If the record reveal is already open, upgrade its card too.
    if (this.revealRecord && this.revealEl && !this.revealEl.hidden) {
      const slot = this.revealEl.querySelector<HTMLElement>(".reveal-card-slot");
      if (slot) slot.innerHTML = recordCardHtml(this.revealRecord, display, { reveal: true });
    }
    if (display.image) {
      const plate = this.artWrapEl?.querySelector<HTMLElement>(".plate");
      if (!plate) return;
      let img = plate.querySelector<HTMLImageElement>(".plate-photo");
      if (!img) {
        img = document.createElement("img");
        img.className = "plate-photo is-fading";
        img.alt = `${display.name} portrait painted by Pollinations`;
        img.decoding = "async";
        img.draggable = false;
        img.addEventListener("load", () => img?.classList.add("is-loaded"), { once: true });
        img.src = display.image;
        plate.appendChild(img);
      } else if (img.getAttribute("src") !== display.image) {
        img.src = display.image;
      }
      if (this.tagEl) {
        this.tagEl.textContent = "AI skin";
        this.tagEl.classList.add("plate-tag--ai");
      }
    }
  }

  /** Play the strike: dice flicker, damage float, HP drain, button flip. */
  async playStrike(event: StrikeEvent, opts: StrikeDisplayOptions): Promise<void> {
    this.busy = true;
    this.setPrimary("STRIKING", "rolling…", false);
    if (this.diceEl) await animateDice(this.diceEl, event.dice, "d6", 210);
    if (this.roundEl) this.roundEl.textContent = `ROUND ${event.round}`;

    if (event.weak) this.sfx("weak");
    this.sfx("hit");

    if (this.artWrapEl && !prefersReducedMotion()) {
      this.artWrapEl.classList.remove("is-hit");
      void this.artWrapEl.offsetWidth;
      this.artWrapEl.classList.add("is-hit");
    }
    this.floatDamage(event);
    this.animateHp(event.hpBefore, event.hpAfter);
    if (this.hintEl) {
      this.hintEl.textContent = event.weak
        ? `Weak point struck — ${event.raw} × 2 = ${event.damage} damage.`
        : `Strike landed for ${event.damage} damage.`;
    }

    if (event.defeated) {
      this.artWrapEl?.classList.add("is-broken");
      await wait(prefersReducedMotion() ? 40 : 380);
      if (this.hintEl) this.hintEl.textContent = "HP depleted. One capture roll decides it — a miss and it flees.";
      this.setPrimary("CAST CAPTURE", `d20 + ${opts.capturedCount} vs ${CAPTURE_DC}`, true);
    } else {
      await wait(prefersReducedMotion() ? 0 : 260);
      this.setPrimary("STRIKE", `roll ${opts.diceCount}d6`, true);
    }
    this.busy = false;
  }

  private floatDamage(event: StrikeEvent): void {
    const el = this.damageEl;
    if (!el) return;
    el.className = `damage-float${event.weak ? " is-weak" : ""}`;
    el.innerHTML = `-${event.damage}${event.weak ? "<small>×2</small>" : ""}`;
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

  private animateHp(from: number, to: number): void {
    const fill = this.hpFillEl;
    const num = this.hpNumEl;
    if (fill) fill.style.width = `${(to / this.maxHp) * 100}%`;
    if (this.hpBarEl) this.hpBarEl.setAttribute("aria-valuenow", String(to));
    if (this.hpBlockEl) {
      this.hpBlockEl.classList.toggle("is-low", to > 0 && to <= this.maxHp * 0.25);
      this.hpBlockEl.classList.toggle("is-empty", to === 0);
    }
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

  private showStamp(success: boolean): void {
    const el = this.stampEl;
    if (!el) return;
    el.hidden = false;
    el.className = `stamp ${success ? "stamp--captured" : "stamp--escaped"}`;
    el.innerHTML = success
      ? `<span class="stamp-inner"><b>CAPTURED</b><small>CREVICE MONSTER NIGHTS · FILED</small></span>`
      : `<span class="stamp-inner"><b>ESCAPED</b><small>NO SECOND ROLL</small></span>`;
    if (!prefersReducedMotion() && typeof el.animate === "function") {
      el.animate(
        [
          { transform: "rotate(-9deg) scale(2.4)", opacity: 0 },
          { transform: "rotate(-9deg) scale(.92)", opacity: 1, offset: 0.72 },
          { transform: "rotate(-9deg) scale(1)", opacity: 1 },
        ],
        { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
  }

  /** Play the capture roll and, on success, reveal the record card. */
  async playCapture(event: CaptureEvent, opts: CaptureDisplayOptions): Promise<void> {
    this.busy = true;
    this.setPrimary("CASTING", "one roll only", false);
    if (this.diceEl) await animateDice(this.diceEl, [event.die], "d20", 240);
    const bonusText = event.bonus > 0 ? ` + ${event.bonus}` : "";
    if (this.roundEl) this.roundEl.textContent = `CAPTURE · d20 ${event.die}${bonusText} = ${event.total}`;

    this.sfx(event.success ? "capture" : "escape");
    this.showStamp(event.success);
    this.sfx("stamp");

    if (event.success) {
      this.artWrapEl?.classList.add("is-captured");
      if (this.hintEl) {
        this.hintEl.textContent = event.won
          ? "All three elements on record — survey complete."
          : "Record filed. Its habitat note is printed below.";
      }
      if (this.rollEl) this.rollEl.hidden = true;
      const reveal = this.revealEl;
      this.revealRecord = opts.record;
      if (reveal && opts.record) {
        reveal.hidden = false;
        reveal.innerHTML = `
          <p class="reveal-kicker"><span>CYANOTYPE RECORD · FILED</span><span class="reveal-roll">d20 ${event.die}${bonusText} = ${event.total} ≥ ${event.dc}</span></p>
          <div class="reveal-card-slot">${recordCardHtml(opts.record, opts.display, { reveal: true, fresh: true })}</div>
          <button class="primary-btn primary-btn--continue" id="b-continue" type="button">
            <span class="primary-btn__main">${event.won ? "Complete the survey" : "File & continue"}</span>
            <span class="primary-btn__sub">${event.won ? "see your records" : "back to the grid"}</span>
          </button>`;
        const btn = reveal.querySelector<HTMLButtonElement>("#b-continue");
        btn?.addEventListener("click", () => {
          if (this.busy) return;
          this.cb?.onContinue();
        });
        requestAnimationFrame(() => reveal.classList.add("is-visible"));
        window.setTimeout(
          () => btn?.focus({ preventScroll: true }),
          prefersReducedMotion() ? 0 : 420,
        );
        if (!prefersReducedMotion()) {
          window.setTimeout(() => reveal.scrollIntoView({ block: "nearest", behavior: "smooth" }), 120);
        }
      }
      this.busy = false;
      return;
    }

    this.artWrapEl?.classList.add("is-escaped");
    if (this.hintEl) this.hintEl.textContent = "It slips into the drain. No second roll — it can be met again.";
    await wait(prefersReducedMotion() ? 250 : 1150);
    this.busy = false;
    this.cb?.onSettled();
  }

  /** Tear the sheet down and hand focus back to the page. */
  close(): void {
    this.root.classList.remove("is-open");
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.backdrop.hidden = true;
    document.body.classList.remove("has-sheet");
    this.monsterId = null;
    this.cb = null;
    this.busy = false;
    this.revealRecord = null;
    this.nameEl = null;
    this.blurbEl = null;
    this.roundEl = null;
    this.hpNumEl = null;
    this.hpBarEl = null;
    this.hpFillEl = null;
    this.hpBlockEl = null;
    this.damageEl = null;
    this.artWrapEl = null;
    this.tagEl = null;
    this.stampEl = null;
    this.diceEl = null;
    this.primaryEl = null;
    this.hintEl = null;
    this.rollEl = null;
    this.revealEl = null;
  }
}
