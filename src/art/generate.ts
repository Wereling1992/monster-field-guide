/**
 * The only module allowed to talk to gen.pollinations.ai.
 *
 * Hard rules baked in here:
 *  - the visitor key travels in the Authorization header only, never a URL;
 *  - requests are only made when a key is supplied by the caller (connected);
 *  - a 60s overall budget per request, one retry on 5xx/network within budget;
 *  - 402/429 surfaces Retry-After as a cooldown, never an automatic retry;
 *  - non-image responses (JSON errors, HTML, etc.) are rejected before decode;
 *  - only bytes that pass the content-type guard can reach the image cache;
 *  - nothing is ever logged to the browser devtools console
 */
import {
  AI_IMAGE_MODEL,
  AI_TEXT_MODEL,
  DEFAULT_RETRY_AFTER_MS,
  GEN_BASE_URL,
  GENERATION_TIMEOUT_MS,
  IMAGE_CACHE_PREFIX,
  MAX_CACHED_IMAGE_CHARS,
  MAX_IMAGE_BYTES,
  MAX_RETRY_AFTER_MS,
} from "../config";

export type FetchLike = typeof fetch;

export type ImageResult =
  | { readonly status: "ok"; readonly dataUrl: string }
  | { readonly status: "rate-limited"; readonly retryAfterMs: number }
  | { readonly status: "unauthorized" }
  | { readonly status: "error"; readonly reason: "http" | "network" | "timeout" | "content-type" | "too-large" };

export type TextResult =
  | { readonly status: "ok"; readonly content: string }
  | { readonly status: "rate-limited"; readonly retryAfterMs: number }
  | { readonly status: "unauthorized" }
  | { readonly status: "error"; readonly reason: "http" | "network" | "timeout" | "bad-response" };

const clampMs = (ms: number): number =>
  Math.min(MAX_RETRY_AFTER_MS, Math.max(0, Math.round(Number.isFinite(ms) ? ms : DEFAULT_RETRY_AFTER_MS)));

/** Parse a Retry-After header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(header: string | null | undefined, now: number = Date.now()): number {
  if (!header) return DEFAULT_RETRY_AFTER_MS;
  const trimmed = header.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return clampMs(seconds * 1000);
  }
  // Only HTTP-dates contain letters; this stops Date.parse from treating
  // things like "-5" or "0" as years/dates and producing a bogus cooldown.
  if (!/[A-Za-z]/.test(trimmed)) return DEFAULT_RETRY_AFTER_MS;
  const when = Date.parse(trimmed);
  if (!Number.isNaN(when)) return clampMs(when - now);
  return DEFAULT_RETRY_AFTER_MS;
}

// --- Image cache (localStorage holds image data only) -------------------------

/** Raster formats only: generated art is never SVG/XML in an image slot. */
const RASTER_MIME = /^image\/(?:png|jpe?g|webp|gif|avif)$/;
const DATA_URL_PATTERN = /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$/i;

/** True only for a base64 raster image data URL (never JSON, HTML or SVG). */
export function isImageDataUrl(value: string): boolean {
  return DATA_URL_PATTERN.test(value);
}

export function imageCacheKey(monsterId: string): string {
  return `${IMAGE_CACHE_PREFIX}${monsterId}`;
}

export function readCachedImage(monsterId: string): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const value = localStorage.getItem(imageCacheKey(monsterId));
    if (!value) return null;
    // Only decoded raster image data URIs are accepted, never error payloads.
    return isImageDataUrl(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeCachedImage(monsterId: string, dataUrl: string): boolean {
  if (!isImageDataUrl(dataUrl)) return false;
  if (dataUrl.length > MAX_CACHED_IMAGE_CHARS) return false;
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(imageCacheKey(monsterId), dataUrl);
    return true;
  } catch {
    return false;
  }
}

// --- Shared request helper ----------------------------------------------------

class TimeoutError extends Error {}

type AttemptResult =
  | { readonly kind: "response"; readonly response: Response }
  | { readonly kind: "network" }
  | { readonly kind: "timeout" };

async function attemptFetch(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<AttemptResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await new Promise<Response>((resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new TimeoutError("timeout"));
      }, timeoutMs);
      fetchImpl(url, { ...init, signal: controller.signal }).then(resolve, (err: unknown) => {
        reject(err);
      });
    });
    return { kind: "response", response };
  } catch (err) {
    return err instanceof TimeoutError ? { kind: "timeout" } : { kind: "network" };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Perform a request with a 60s overall budget and one retry on 5xx/network/
 * timeout. Returns either a final Response (any status) or a failure kind.
 */
async function fetchWithBudget(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  now: () => number,
): Promise<{ kind: "response"; response: Response } | { kind: "network" | "timeout" }> {
  const deadline = now() + timeoutMs;
  let lastFailure: "network" | "timeout" = "network";
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - now();
    if (remaining <= 0) return { kind: "timeout" };
    const result = await attemptFetch(fetchImpl, url, init, remaining);
    if (result.kind === "network" || result.kind === "timeout") {
      lastFailure = result.kind;
      continue; // retry once while budget remains
    }
    const { response } = result;
    if (response.status >= 500 && attempt === 0 && deadline - now() > 0) {
      continue; // one retry on server errors
    }
    return result;
  }
  return { kind: lastFailure };
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// --- Image generation ---------------------------------------------------------

export interface ImageRequestOptions {
  readonly prompt: string;
  readonly seed: number;
  readonly apiKey: string;
  readonly fetchImpl?: FetchLike;
  readonly timeoutMs?: number;
  readonly now?: () => number;
}

export function imageEndpoint(prompt: string, seed: number): string {
  return `${GEN_BASE_URL}/image/${encodeURIComponent(prompt)}?model=${AI_IMAGE_MODEL}&seed=${seed}`;
}

/**
 * Fetch one generated portrait. The caller only invokes this while connected,
 * so a missing key is a programming error guard rather than a retry path.
 */
export async function fetchGeneratedImage(options: ImageRequestOptions): Promise<ImageResult> {
  const { prompt, seed, apiKey } = options;
  if (!apiKey) return { status: "unauthorized" };
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? GENERATION_TIMEOUT_MS;
  const now = options.now ?? Date.now;

  const result = await fetchWithBudget(
    fetchImpl,
    imageEndpoint(prompt, seed),
    { method: "GET", headers: { Authorization: `Bearer ${apiKey}`, Accept: "image/*" } },
    timeoutMs,
    now,
  );

  if (result.kind !== "response") {
    return { status: "error", reason: result.kind };
  }
  const res = result.response;

  if (res.status === 401 || res.status === 403) return { status: "unauthorized" };
  if (res.status === 402 || res.status === 429) {
    return { status: "rate-limited", retryAfterMs: parseRetryAfter(res.headers.get("retry-after"), now()) };
  }
  if (!res.ok) return { status: "error", reason: "http" };

  // Content-type guard: an error payload served with HTTP 200 must never be
  // decoded as an image or written to the cache.
  const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!RASTER_MIME.test(contentType)) {
    return { status: "error", reason: "content-type" };
  }
  const declaredLength = Number(res.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
    return { status: "error", reason: "too-large" };
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await res.arrayBuffer());
  } catch {
    return { status: "error", reason: "network" };
  }
  if (bytes.byteLength === 0) return { status: "error", reason: "http" };
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { status: "error", reason: "too-large" };

  let base64: string;
  try {
    base64 = toBase64(bytes);
  } catch {
    return { status: "error", reason: "http" };
  }
  return { status: "ok", dataUrl: `data:${contentType};base64,${base64}` };
}

// --- Text generation (name + blurb) -------------------------------------------

export interface TextRequestOptions {
  readonly prompt: string;
  readonly apiKey: string;
  readonly fetchImpl?: FetchLike;
  readonly timeoutMs?: number;
  readonly now?: () => number;
}

export function chatEndpoint(): string {
  return `${GEN_BASE_URL}/v1/chat/completions`;
}

/** Ask the text model for a name + blurb. Returns the raw message content. */
export async function fetchSkinText(options: TextRequestOptions): Promise<TextResult> {
  const { prompt, apiKey } = options;
  if (!apiKey) return { status: "unauthorized" };
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? GENERATION_TIMEOUT_MS;
  const now = options.now ?? Date.now;

  const result = await fetchWithBudget(
    fetchImpl,
    chatEndpoint(),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: AI_TEXT_MODEL,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.8,
        max_tokens: 160,
      }),
    },
    timeoutMs,
    now,
  );

  if (result.kind !== "response") return { status: "error", reason: result.kind };
  const res = result.response;

  if (res.status === 401 || res.status === 403) return { status: "unauthorized" };
  if (res.status === 402 || res.status === 429) {
    return { status: "rate-limited", retryAfterMs: parseRetryAfter(res.headers.get("retry-after"), now()) };
  }
  if (!res.ok) return { status: "error", reason: "http" };

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    return { status: "error", reason: "bad-response" };
  }
  const content = (payload as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message
    ?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    return { status: "error", reason: "bad-response" };
  }
  return { status: "ok", content };
}
