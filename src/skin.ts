/**
 * Skin orchestration: decides when to ask Pollinations for a specimen's name,
 * blurb and portrait, keeps the fallback one tap away, and tracks the shared
 * 402 cooldown. This layer never touches the rules engine — it only produces
 * display strings and an image data URL.
 */
import { resolveSkin } from "./ai/fallback";
import { imagePrompt, textPrompt } from "./ai/prompt";
import {
  fetchGeneratedImage,
  fetchSkinText,
  isImageDataUrl,
  readCachedImage,
  writeCachedImage,
  type ImageResult,
  type TextResult,
} from "./art/generate";
import { MONSTERS, type MonsterDef } from "./data/monsters";

export type ImageStatus = "idle" | "loading" | "ready" | "cooldown" | "unauthorized" | "error";

export interface SkinEntry {
  name: string;
  blurb: string;
  textSource: "ai" | "fallback";
  image: string | null;
  imageStatus: ImageStatus;
  retryAt: number | null;
}

export interface DisplaySkin {
  readonly name: string;
  readonly blurb: string;
  readonly image: string | null;
  readonly textSource: "ai" | "fallback";
  readonly imageStatus: ImageStatus;
}

export interface SkinStoreOptions {
  readonly getKey: () => string | null;
  readonly onChange: () => void;
  readonly fetchImage?: typeof fetchGeneratedImage;
  readonly fetchText?: typeof fetchSkinText;
  readonly now?: () => number;
}

export class SkinStore {
  private readonly entries = new Map<string, SkinEntry>();
  private readonly textAttempted = new Set<string>();
  private cooldownUntil = 0;
  private authBlockedKey: string | null = null;
  private errorSeen = false;
  private readonly fetchImage: typeof fetchGeneratedImage;
  private readonly fetchText: typeof fetchSkinText;
  private readonly now: () => number;

  constructor(private readonly options: SkinStoreOptions) {
    this.fetchImage = options.fetchImage ?? fetchGeneratedImage;
    this.fetchText = options.fetchText ?? fetchSkinText;
    this.now = options.now ?? Date.now;
  }

  /** Entry for a specimen, hydrated from the image cache when present. */
  entry(monster: MonsterDef): SkinEntry {
    let e = this.entries.get(monster.id);
    if (!e) {
      const cached = readCachedImage(monster.id);
      e = {
        name: monster.name,
        blurb: monster.blurb,
        textSource: "fallback",
        image: cached,
        imageStatus: cached ? "ready" : "idle",
        retryAt: null,
      };
      this.entries.set(monster.id, e);
    }
    return e;
  }

  /** Names already taken by every other specimen (hard-coded or resolved). */
  private otherNamesFor(monsterId: string): string[] {
    const names: string[] = [];
    for (const def of MONSTERS) {
      if (def.id === monsterId) continue;
      names.push(def.name, this.entries.get(def.id)?.name ?? "");
    }
    return names;
  }

  display(monster: MonsterDef): DisplaySkin {
    const e = this.entry(monster);
    return {
      name: e.name,
      blurb: e.blurb,
      image: e.image,
      textSource: e.textSource,
      imageStatus: e.imageStatus,
    };
  }

  cooldownRemaining(): number {
    return Math.max(0, this.cooldownUntil - this.now());
  }

  isLoading(): boolean {
    for (const e of this.entries.values()) if (e.imageStatus === "loading") return true;
    return false;
  }

  isAuthBlocked(key: string | null): boolean {
    return key !== null && this.authBlockedKey === key;
  }

  hasError(): boolean {
    return this.errorSeen;
  }

  /** Mark a transient failure as seen until the next request succeeds. */
  private noteError(): void {
    this.errorSeen = true;
    this.options.onChange();
  }

  private handleLimited(result: { retryAfterMs: number }): void {
    // 402/429: never auto-retry; the caller waits for the cooldown to elapse.
    this.cooldownUntil = Math.max(this.cooldownUntil, this.now() + result.retryAfterMs);
  }

  /**
   * Called when an encounter begins (never at page load, never during
   * explore). Fires at most one text request and one image request per
   * specimen, only while connected and outside a cooldown.
   */
  ensure(monster: MonsterDef): void {
    const key = this.options.getKey();
    const e = this.entry(monster);
    if (!key) return;

    // A fresh key clears a previous auth block.
    if (this.authBlockedKey && this.authBlockedKey !== key) {
      this.authBlockedKey = null;
      for (const entry of this.entries.values()) {
        if (entry.imageStatus === "unauthorized") {
          entry.imageStatus = "idle";
          entry.retryAt = null;
        }
      }
    }
    if (this.authBlockedKey === key) return;

    // --- Name + blurb: tried once per specimen per session -------------------
    if (!this.textAttempted.has(monster.id)) {
      this.textAttempted.add(monster.id);
      void this.fetchText({ prompt: textPrompt(monster), apiKey: key })
        .catch((): TextResult => ({ status: "error", reason: "network" }))
        .then((result) => {
          if (result.status === "ok") {
            const resolved = resolveSkin(monster, result.content, {
              otherNames: this.otherNamesFor(monster.id),
            });
            if (resolved.source === "ai") {
              e.name = resolved.text.name;
              e.blurb = resolved.text.blurb;
              e.textSource = "ai";
              this.errorSeen = false;
              this.options.onChange();
            }
          } else if (result.status === "rate-limited") {
            this.handleLimited(result);
            this.options.onChange();
          } else if (result.status === "unauthorized") {
            this.authBlockedKey = key;
            this.options.onChange();
          }
        });
    }

    // --- Portrait: one per specimen, cached as image data only ---------------
    if (!e.image && e.imageStatus !== "loading") {
      if (this.now() < this.cooldownUntil) {
        e.imageStatus = "cooldown";
        e.retryAt = this.cooldownUntil;
        this.options.onChange();
        return;
      }
      e.imageStatus = "loading";
      e.retryAt = null;
      this.options.onChange();
      void this.fetchImage({
        prompt: imagePrompt(monster),
        seed: monster.seed,
        apiKey: key,
      })
        .catch((): ImageResult => ({ status: "error", reason: "network" }))
        .then((result) => {
          if (result.status === "ok" && isImageDataUrl(result.dataUrl)) {
            e.image = result.dataUrl;
            e.imageStatus = "ready";
            e.retryAt = null;
            this.errorSeen = false;
            // Image bytes only — never names, blurbs or any key material.
            writeCachedImage(monster.id, result.dataUrl);
            this.options.onChange();
          } else if (result.status === "rate-limited") {
            this.handleLimited(result);
            e.imageStatus = "cooldown";
            e.retryAt = this.cooldownUntil;
            this.options.onChange();
          } else if (result.status === "unauthorized") {
            this.authBlockedKey = key;
            e.imageStatus = "unauthorized";
            this.options.onChange();
          } else {
            e.imageStatus = "error";
            this.noteError();
          }
        });
    }
  }

  /** Clear a finished cooldown so the next encounter may try again. */
  refreshCooldown(): void {
    if (this.cooldownUntil === 0 || this.now() < this.cooldownUntil) return;
    this.cooldownUntil = 0;
    let changed = false;
    for (const e of this.entries.values()) {
      if (e.imageStatus === "cooldown") {
        e.imageStatus = "idle";
        e.retryAt = null;
        changed = true;
      }
    }
    if (changed) this.options.onChange();
  }
}
