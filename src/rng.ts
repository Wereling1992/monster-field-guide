import seedrandom from "seedrandom";

/** A seeded random source returning floats in [0, 1). */
export type Rng = () => number;

/** Build a reproducible RNG from any string seed (seedrandom / alea). */
export function makeRng(seed: string): Rng {
  const r = seedrandom(seed);
  return () => r();
}

/** A fresh unpredictable seed for a new survey. */
export function randomSeed(): string {
  const g = globalThis.crypto;
  if (g && typeof g.getRandomValues === "function") {
    const buf = new Uint32Array(2);
    g.getRandomValues(buf);
    return `np-${buf[0].toString(36)}${buf[1].toString(36)}`;
  }
  return `np-${Date.now().toString(36)}${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
}

/** Uniform integer in [0, n) from an RNG (clamped so a rogue 1.0 never overflows). */
export function randInt(rng: Rng, n: number): number {
  const raw = Math.floor(rng() * n);
  return raw < 0 ? 0 : raw >= n ? n - 1 : raw;
}
