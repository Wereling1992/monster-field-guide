import { beforeEach, describe, expect, it } from "vitest";
import { imagePrompt, textPrompt } from "../src/ai/prompt";
import type { ImageRequestOptions, ImageResult, TextRequestOptions, TextResult } from "../src/art/generate";
import { imageCacheKey } from "../src/art/generate";
import { MONSTERS, monsterById } from "../src/data/monsters";
import { SkinStore } from "../src/skin";

const IMG = "data:image/png;base64,iVBORw0KGgo=";
const IMG2 = "data:image/png;base64,AAAA";
const TEXT_OK: TextResult = {
  status: "ok",
  content: JSON.stringify({
    name: "Gutter Lantern",
    blurb: "A damp glow that gathers beneath the quiet night buses.",
  }),
};

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

interface Harness {
  store: SkinStore;
  key: { value: string | null };
  clock: { now: number };
  imageCalls: ImageRequestOptions[];
  textCalls: TextRequestOptions[];
  changes: () => number;
}

function harness(options: {
  image?: (opts: ImageRequestOptions, call: number) => Promise<ImageResult>;
  text?: (opts: TextRequestOptions, call: number) => Promise<TextResult>;
  key?: string | null;
} = {}): Harness {
  const key = { value: options.key === undefined ? "session-token" : options.key };
  const clock = { now: 1_000 };
  let changes = 0;
  const imageCalls: ImageRequestOptions[] = [];
  const textCalls: TextRequestOptions[] = [];
  const store = new SkinStore({
    getKey: () => key.value,
    onChange: () => {
      changes++;
    },
    now: () => clock.now,
    fetchImage: (opts) => {
      imageCalls.push(opts);
      return (options.image ?? (async () => ({ status: "ok", dataUrl: IMG }) as ImageResult))(
        opts,
        imageCalls.length,
      );
    },
    fetchText: (opts) => {
      textCalls.push(opts);
      return (options.text ?? (async () => TEXT_OK as TextResult))(opts, textCalls.length);
    },
  });
  return { store, key, clock, imageCalls, textCalls, changes: () => changes };
}

const wisp = monsterById("puddle-wisp");
const koi = monsterById("drain-koi");
const cap = monsterById("fog-cap");

beforeEach(() => {
  localStorage.clear();
});

describe("offline-first and lazy generation", () => {
  it("never calls the network without a connected key", async () => {
    const h = harness({ key: null });
    h.store.ensure(wisp);
    h.store.ensure(koi);
    await flush();
    expect(h.imageCalls).toHaveLength(0);
    expect(h.textCalls).toHaveLength(0);
    const d = h.store.display(wisp);
    expect(d).toEqual({
      name: wisp.name,
      blurb: wisp.blurb,
      image: null,
      textSource: "fallback",
      imageStatus: "idle",
    });
    expect(h.store.hasError()).toBe(false);
    expect(h.store.isLoading()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it("only starts requests when an encounter calls ensure (nothing at construction)", async () => {
    const h = harness();
    await flush();
    expect(h.imageCalls).toHaveLength(0);
    expect(h.textCalls).toHaveLength(0);
    h.store.ensure(wisp);
    expect(h.imageCalls).toHaveLength(1);
    expect(h.textCalls).toHaveLength(1);
  });

  it("sends the shared prompts, specimen seed and key to each client", async () => {
    const h = harness();
    h.store.ensure(wisp);
    await flush();
    expect(h.textCalls[0]).toEqual({ prompt: textPrompt(wisp), apiKey: "session-token" });
    expect(h.imageCalls[0]).toEqual({
      prompt: imagePrompt(wisp),
      seed: wisp.seed,
      apiKey: "session-token",
    });
  });
});

describe("one text and one portrait request per specimen", () => {
  it("requests once even when the same encounter calls ensure repeatedly", async () => {
    let resolveImage!: (r: ImageResult) => void;
    const h = harness({
      image: () =>
        new Promise<ImageResult>((resolve) => {
          resolveImage = resolve;
        }),
    });
    h.store.ensure(wisp);
    h.store.ensure(wisp);
    h.store.ensure(wisp);
    expect(h.imageCalls).toHaveLength(1);
    expect(h.textCalls).toHaveLength(1);
    expect(h.store.isLoading()).toBe(true);
    expect(h.store.display(wisp).imageStatus).toBe("loading");
    resolveImage({ status: "ok", dataUrl: IMG });
    await flush();
    expect(h.store.isLoading()).toBe(false);
    expect(h.store.display(wisp).imageStatus).toBe("ready");
  });

  it("applies a valid AI name/blurb and portrait, and caches only the image", async () => {
    const h = harness();
    h.store.ensure(wisp);
    await flush();
    const d = h.store.display(wisp);
    expect(d).toEqual({
      name: "Gutter Lantern",
      blurb: "A damp glow that gathers beneath the quiet night buses.",
      image: IMG,
      textSource: "ai",
      imageStatus: "ready",
    });
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem(imageCacheKey(wisp.id))).toBe(IMG);
    const stored = localStorage.getItem(imageCacheKey(wisp.id)) ?? "";
    expect(stored.startsWith("data:image/png;base64,")).toBe(true);
    expect(stored).not.toContain("Gutter");
    expect(stored).not.toContain("session-token");

    // A second encounter with the same specimen reuses memory/cache.
    h.store.ensure(wisp);
    await flush();
    expect(h.imageCalls).toHaveLength(1);
    expect(h.textCalls).toHaveLength(1);
    expect(h.changes()).toBeGreaterThan(0);
  });

  it("keeps the hard-coded fallback when AI text fails schema validation, and does not ask again", async () => {
    for (const content of [
      JSON.stringify({ name: "Puddle Wisp 2", blurb: "A damp little drift." }),
      JSON.stringify({ name: "Gutter Lantern", blurb: "A creature with 4 glowing eyes." }),
      JSON.stringify({ name: "Tokyo Lantern", blurb: "A damp glow." }),
      JSON.stringify({ name: "Pokedex Wisp", blurb: "A damp glow." }),
      "{not json",
      JSON.stringify({ name: "Gutter Lantern", blurb: "x".repeat(61) }),
    ]) {
      localStorage.clear();
      const h = harness({ text: async () => ({ status: "ok", content }) });
      h.store.ensure(wisp);
      await flush();
      const d = h.store.display(wisp);
      expect(d.name).toBe(wisp.name);
      expect(d.blurb).toBe(wisp.blurb);
      expect(d.textSource).toBe("fallback");
      // The portrait is independent and still lands.
      expect(d.imageStatus).toBe("ready");
      h.store.ensure(wisp);
      await flush();
      expect(h.textCalls).toHaveLength(1);
    }
  });

  it("rejects a generated name that duplicates another specimen and falls back", async () => {
    const h = harness({
      text: async () => ({
        status: "ok",
        content: JSON.stringify({ name: "Drain Koi", blurb: "A damp glow beneath the buses." }),
      }),
    });
    h.store.ensure(cap);
    await flush();
    const d = h.store.display(cap);
    expect(d.name).toBe(cap.name);
    expect(d.blurb).toBe(cap.blurb);
    expect(d.textSource).toBe("fallback");
  });

  it("accepts a unique generated name even after another specimen has an AI name", async () => {
    const names = ["Gutter Lantern", "Drain Koi"];
    let call = 0;
    const h = harness({
      text: async () => ({
        status: "ok",
        content: JSON.stringify({
          name: names[call++] ?? "Gutter Lantern",
          blurb: "A damp glow beneath the quiet buses.",
        }),
      }),
    });
    h.store.ensure(wisp);
    await flush();
    h.store.ensure(cap);
    await flush();
    expect(h.store.display(wisp).name).toBe("Gutter Lantern");
    // Collides with the hard-coded name of the Tide specimen, not with the AI name.
    expect(h.store.display(cap).name).toBe(cap.name);
    expect(h.store.display(cap).textSource).toBe("fallback");
  });
});

describe("402 cooldown is shared, explicit and never auto-retried", () => {
  it("starts a cooldown from Retry-After and blocks other portraits until it expires", async () => {
    const h = harness({
      image: async () => ({ status: "rate-limited", retryAfterMs: 60_000 }),
    });
    h.store.ensure(wisp);
    await flush();
    expect(h.imageCalls).toHaveLength(1);
    let d = h.store.display(wisp);
    expect(d.imageStatus).toBe("cooldown");
    expect(h.store.entry(wisp).retryAt).toBe(61_000);
    expect(h.store.cooldownRemaining()).toBe(60_000);

    // No automatic retry while time passes but the cooldown is still active.
    h.clock.now = 30_000;
    await flush();
    expect(h.store.cooldownRemaining()).toBe(31_000);
    expect(h.imageCalls).toHaveLength(1);

    // Another specimen enters: text is still allowed, portrait waits for the same cooldown.
    h.store.ensure(koi);
    await flush();
    expect(h.textCalls.map((c) => c.prompt)).toEqual([textPrompt(wisp), textPrompt(koi)]);
    expect(h.imageCalls).toHaveLength(1);
    d = h.store.display(koi);
    expect(d.imageStatus).toBe("cooldown");
    expect(h.store.entry(koi).retryAt).toBe(61_000);

    // Before expiry, refreshCooldown leaves things parked.
    h.clock.now = 60_999;
    h.store.refreshCooldown();
    expect(h.store.display(koi).imageStatus).toBe("cooldown");

    // At expiry the parked entries become eligible again; the next ensure tries.
    h.clock.now = 61_000;
    h.store.refreshCooldown();
    h.store.refreshCooldown();
    expect(h.store.display(wisp).imageStatus).toBe("idle");
    expect(h.store.display(koi).imageStatus).toBe("idle");
    expect(h.store.cooldownRemaining()).toBe(0);
    expect(h.imageCalls).toHaveLength(1); // refresh alone never fires a request
  });

  it("treats a 402 on the text call as the same shared cooldown", async () => {
    const h = harness({
      text: async () => ({ status: "rate-limited", retryAfterMs: 20_000 }),
      image: async () => ({ status: "ok", dataUrl: IMG }),
    });
    h.store.ensure(wisp);
    // Text and image are kicked off together; whichever resolves first sets the cooldown.
    await flush();
    expect(h.textCalls).toHaveLength(1);
    expect(h.store.cooldownRemaining()).toBeGreaterThan(0);
    expect(h.imageCalls.length).toBeLessThanOrEqual(1);
  });

  it("does not write error payloads or rate-limit state into the image cache", async () => {
    const h = harness({
      image: async () => ({ status: "rate-limited", retryAfterMs: 45_000 }),
    });
    h.store.ensure(wisp);
    await flush();
    expect(localStorage.length).toBe(0);
    expect(h.store.display(wisp).image).toBeNull();
  });
});

describe("failures, auth expiry and cache hydration", () => {
  it("shows an error without caching, then retries the portrait on the next encounter", async () => {
    let attempt = 0;
    const h = harness({
      image: async (): Promise<ImageResult> => {
        attempt++;
        if (attempt === 1) return { status: "error", reason: "network" };
        if (attempt === 2) return { status: "error", reason: "content-type" };
        return { status: "ok", dataUrl: IMG2 };
      },
    });
    h.store.ensure(wisp);
    await flush();
    expect(h.store.display(wisp).imageStatus).toBe("error");
    expect(h.store.hasError()).toBe(true);
    expect(localStorage.length).toBe(0);

    h.store.ensure(wisp);
    await flush();
    expect(h.imageCalls).toHaveLength(2);
    expect(h.store.display(wisp).imageStatus).toBe("error");
    expect(localStorage.length).toBe(0);

    h.store.ensure(wisp);
    await flush();
    expect(h.imageCalls).toHaveLength(3);
    expect(h.store.display(wisp).imageStatus).toBe("ready");
    expect(h.store.display(wisp).image).toBe(IMG2);
    expect(h.store.hasError()).toBe(false);
    expect(localStorage.getItem(imageCacheKey(wisp.id))).toBe(IMG2);
    // Text was never retried.
    expect(h.textCalls).toHaveLength(1);
  });

  it("rejects an image result whose data URL is not a raster data URL", async () => {
    const h = harness({
      image: async () => ({ status: "ok", dataUrl: 'data:application/json;base64,eyJvayI6dHJ1ZX0=' }),
    });
    h.store.ensure(wisp);
    await flush();
    expect(h.store.display(wisp).image).toBeNull();
    expect(h.store.display(wisp).imageStatus).toBe("error");
    expect(localStorage.length).toBe(0);
  });

  it("blocks requests for an unauthorized key until the connected key changes", async () => {
    const h = harness({
      image: async (_opts, call) =>
        call === 1 ? { status: "unauthorized" } : { status: "ok", dataUrl: IMG },
    });
    h.store.ensure(wisp);
    await flush();
    expect(h.store.display(wisp).imageStatus).toBe("unauthorized");
    expect(h.store.isAuthBlocked("session-token")).toBe(true);
    expect(h.imageCalls).toHaveLength(1);

    h.store.ensure(koi);
    await flush();
    expect(h.imageCalls).toHaveLength(1);
    expect(h.textCalls).toHaveLength(1);
    expect(h.store.display(koi).imageStatus).toBe("idle");

    // A fresh key (after reconnecting) clears the block and allows a new attempt.
    h.key.value = "fresh-session-token";
    h.store.ensure(wisp);
    await flush();
    expect(h.imageCalls).toHaveLength(2);
    expect(h.imageCalls[1].apiKey).toBe("fresh-session-token");
    expect(h.store.isAuthBlocked("fresh-session-token")).toBe(false);
    expect(h.store.display(wisp).imageStatus).toBe("ready");
    expect(localStorage.getItem(imageCacheKey(wisp.id))).toBe(IMG);
  });

  it("survives a rejected fetch promise", async () => {
    const h = harness({
      image: () => Promise.reject(new Error("boom")),
      text: () => Promise.reject(new Error("boom")),
    });
    h.store.ensure(wisp);
    await flush();
    expect(h.store.display(wisp)).toMatchObject({
      name: wisp.name,
      blurb: wisp.blurb,
      textSource: "fallback",
      imageStatus: "error",
    });
    expect(h.store.hasError()).toBe(true);
  });

  it("hydrates a cached portrait without a request and only asks AI for the name", async () => {
    localStorage.setItem(imageCacheKey(wisp.id), IMG2);
    const h = harness();
    const e = h.store.entry(wisp);
    expect(e.image).toBe(IMG2);
    expect(e.imageStatus).toBe("ready");
    h.store.ensure(wisp);
    await flush();
    expect(h.imageCalls).toHaveLength(0);
    expect(h.textCalls).toHaveLength(1);
    expect(h.store.display(wisp)).toMatchObject({
      image: IMG2,
      imageStatus: "ready",
      name: "Gutter Lantern",
      textSource: "ai",
    });
    expect(localStorage.getItem(imageCacheKey(wisp.id))).toBe(IMG2);
  });

  it("ignores an invalid cached value and leaves it for a fresh portrait", async () => {
    localStorage.setItem(imageCacheKey(cap.id), '{"error":"FREE_LIMIT"}');
    const h = harness();
    expect(h.store.entry(cap).image).toBeNull();
    expect(h.store.entry(cap).imageStatus).toBe("idle");
  });
});

describe("every specimen is playable with fallback data", () => {
  it("has a fallback name, blurb, prompt and portrait path for all six", async () => {
    const h = harness({ key: null });
    for (const monster of MONSTERS) {
      const d = h.store.display(monster);
      expect(d.name).toBe(monster.name);
      expect(d.blurb).toBe(monster.blurb);
      expect(d.image).toBeNull();
      expect(imagePrompt(monster)).toContain("cyanotype blue-and-white field-mark aesthetic");
      expect(textPrompt(monster)).toContain("Return JSON only");
    }
  });
});
