/**
 * Tiny synthesised sound kit (no assets, no network, no persistence).
 * Audio is created lazily on the first user gesture and fails silently when
 * Web Audio is unavailable.
 */

export type SfxName =
  | "press"
  | "dice"
  | "hit"
  | "weak"
  | "encounter"
  | "capture"
  | "escape"
  | "stamp"
  | "win";

type Wave = OscillatorType;

export class SoundKit {
  enabled = true;
  private ctx: AudioContext | null = null;

  private context(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** Call from a click/keydown handler so later sounds are allowed. */
  unlock(): void {
    this.context();
  }

  private tone(
    freq: number,
    duration: number,
    opts: { at?: number; type?: Wave; gain?: number; slideTo?: number } = {},
  ): void {
    const ctx = this.context();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + (opts.at ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opts.type ?? "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (opts.slideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + duration);
      }
      const peak = opts.gain ?? 0.05;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {
      /* audio is a garnish — never let it break a turn */
    }
  }

  play(name: SfxName): void {
    if (!this.enabled) return;
    switch (name) {
      case "press":
        this.tone(190, 0.05, { type: "triangle", gain: 0.035, slideTo: 130 });
        break;
      case "dice":
        this.tone(620, 0.035, { type: "square", gain: 0.022, at: 0 });
        this.tone(470, 0.035, { type: "square", gain: 0.02, at: 0.06 });
        this.tone(560, 0.04, { type: "square", gain: 0.022, at: 0.12 });
        break;
      case "hit":
        this.tone(170, 0.16, { type: "triangle", gain: 0.075, slideTo: 78 });
        this.tone(88, 0.18, { type: "sine", gain: 0.06, at: 0.02 });
        break;
      case "weak":
        this.tone(880, 0.09, { type: "sine", gain: 0.045 });
        this.tone(1320, 0.14, { type: "sine", gain: 0.04, at: 0.06 });
        break;
      case "encounter":
        this.tone(262, 0.12, { type: "sine", gain: 0.05, slideTo: 392 });
        this.tone(392, 0.16, { type: "sine", gain: 0.045, at: 0.1, slideTo: 523 });
        break;
      case "capture":
        this.tone(523, 0.16, { type: "sine", gain: 0.06, at: 0 });
        this.tone(659, 0.16, { type: "sine", gain: 0.055, at: 0.08 });
        this.tone(784, 0.28, { type: "sine", gain: 0.055, at: 0.16 });
        break;
      case "escape":
        this.tone(340, 0.26, { type: "triangle", gain: 0.06, slideTo: 140 });
        break;
      case "stamp":
        this.tone(96, 0.14, { type: "sine", gain: 0.09, slideTo: 58 });
        break;
      case "win":
        [523, 659, 784, 1047].forEach((f, i) =>
          this.tone(f, 0.32, { type: "sine", gain: 0.055, at: i * 0.11 }),
        );
        this.tone(1568, 0.5, { type: "sine", gain: 0.03, at: 0.46 });
        break;
    }
  }
}
