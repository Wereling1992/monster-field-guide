import { beforeEach, describe, expect, it } from "vitest";
import {
  AI_IMAGE_MODEL,
  AI_TEXT_MODEL,
  DEFAULT_RETRY_AFTER_MS,
  GEN_BASE_URL,
  IMAGE_CACHE_PREFIX,
  MAX_CACHED_IMAGE_CHARS,
  MAX_IMAGE_BYTES,
  MAX_RETRY_AFTER_MS,
} from "../src/config";
import {
  chatEndpoint,
  fetchGeneratedImage,
  fetchSkinText,
  imageCacheKey,
  imageEndpoint,
  parseRetryAfter,
  readCachedImage,
  writeCachedImage,
} from "../src/art/generate";

const PNG_BYTES = [137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4];
const PNG_BASE64 = "iVBORw0KGgoBAgME";

interface FakeResponseInit {
  status?: number;
  headers?: Record<string, string>;
  bytes?: readonly number[];
  json?: unknown;
  jsonThrows?: boolean;
}

class FakeResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: { get(name: string): string | null };
  arrayBufferCalls = 0;
  jsonCalls = 0;
  private readonly init: FakeResponseInit;
  private readonly headerMap: Map<string, string>;

  constructor(init: FakeResponseInit) {
    this.init = init;
    this.status = init.status ?? 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.headerMap = new Map(
      Object.entries(init.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
    );
    this.headers = {
      get: (name: string) => this.headerMap.get(name.toLowerCase()) ?? null,
    };
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    this.arrayBufferCalls++;
    const bytes = Uint8Array.from(this.init.bytes ?? []);
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  }

  async json(): Promise<unknown> {
    this.jsonCalls++;
    if (this.init.jsonThrows) throw new SyntaxError("Unexpected token in JSON");
    return this.init.json;
  }
}

function asResponse(fake: FakeResponse): Response {
  return fake as unknown as Response;
}

interface RecordedCall {
  url: string;
  init: RequestInit;
}

function recorder(
  handler: (call: RecordedCall, index: number) => FakeResponse | Promise<FakeResponse> | never,
): { fetchImpl: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = ((input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init: init ?? {} };
    calls.push(call);
    return Promise.resolve(handler(call, calls.length - 1)).then((reply) => asResponse(reply));
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function authHeader(init: RequestInit): string | undefined {
  return (init.headers as Record<string, string> | undefined)?.Authorization;
}

function header(init: RequestInit, name: string): string | undefined {
  const headers = init.headers as Record<string, string> | undefined;
  if (!headers) return undefined;
  return headers[name] ?? headers[name.toLowerCase()];
}

function jsonReply(content: unknown): FakeResponse {
  return new FakeResponse({
    status: 200,
    headers: { "content-type": "application/json" },
    json: { choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] },
  });
}

beforeEach(() => {
  localStorage.clear();
});

describe("endpoints and request shape", () => {
  it("targets gen.pollinations.ai with the locked models and never puts the key in a URL", () => {
    const imageUrl = imageEndpoint("A glow & mist", 1101);
    expect(imageUrl).toBe(
      "https://gen.pollinations.ai/image/A%20glow%20%26%20mist?model=tongyi-mai/z-image-turbo&seed=1101",
    );
    expect(imageUrl.startsWith(`${GEN_BASE_URL}/image/`)).toBe(true);
    expect(chatEndpoint()).toBe("https://gen.pollinations.ai/v1/chat/completions");
    expect(AI_IMAGE_MODEL).toBe("tongyi-mai/z-image-turbo");
    expect(AI_TEXT_MODEL).toBe("openai/gpt-5.4-nano");
  });

  it("renders a valid PNG response to a data URL and sends the key only as a bearer header", async () => {
    const key = "test-key-not-a-real-credential";
    const { fetchImpl, calls } = recorder(() =>
      new FakeResponse({ headers: { "content-type": "image/png" }, bytes: PNG_BYTES }),
    );
    const result = await fetchGeneratedImage({
      prompt: "A damp glow",
      seed: 3613,
      apiKey: key,
      fetchImpl,
      now: () => 1_000_000,
    });
    expect(result).toEqual({ status: "ok", dataUrl: `data:image/png;base64,${PNG_BASE64}` });
    expect(calls).toHaveLength(1);
    expect(calls[0].url.startsWith("https://gen.pollinations.ai/image/")).toBe(true);
    expect(calls[0].url).toContain("model=tongyi-mai/z-image-turbo");
    expect(calls[0].url).toContain("seed=3613");
    expect(calls[0].url).not.toContain(key);
    expect(calls[0].init.method).toBe("GET");
    expect(authHeader(calls[0].init)).toBe(`Bearer ${key}`);
    expect(header(calls[0].init, "Accept")).toBe("image/*");
    expect(calls[0].init.body).toBeUndefined();
  });

  it("refuses to make an image request without a key", async () => {
    const { fetchImpl, calls } = recorder(() => new FakeResponse({}));
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "", fetchImpl });
    expect(result).toEqual({ status: "unauthorized" });
    expect(calls).toHaveLength(0);
  });

  it("sends the text request to chat/completions with the key only in the Authorization header", async () => {
    const key = "test-key-not-a-real-credential";
    const { fetchImpl, calls } = recorder(() => jsonReply('{"name":"Gutter Lantern","blurb":"A damp glow."}'));
    const result = await fetchSkinText({ prompt: "Name this creature.", apiKey: key, fetchImpl });
    expect(result).toEqual({
      status: "ok",
      content: '{"name":"Gutter Lantern","blurb":"A damp glow."}',
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://gen.pollinations.ai/v1/chat/completions");
    expect(calls[0].url).not.toContain(key);
    expect(calls[0].init.method).toBe("POST");
    expect(authHeader(calls[0].init)).toBe(`Bearer ${key}`);
    expect(header(calls[0].init, "Content-Type")).toBe("application/json");
    const bodyText = String(calls[0].init.body);
    expect(bodyText).not.toContain(key);
    const body = JSON.parse(bodyText) as {
      model: string;
      messages: { role: string; content: string }[];
      response_format: { type: string };
    };
    expect(body.model).toBe("openai/gpt-5.4-nano");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages).toEqual([{ role: "user", content: "Name this creature." }]);
  });

  it("refuses to make a text request without a key", async () => {
    const { fetchImpl, calls } = recorder(() => jsonReply("{}"));
    const result = await fetchSkinText({ prompt: "x", apiKey: "", fetchImpl });
    expect(result).toEqual({ status: "unauthorized" });
    expect(calls).toHaveLength(0);
  });
});

describe("Retry-After parsing", () => {
  it("parses delta-seconds, HTTP-dates, clamp limits and junk", () => {
    const now = 1_700_000_000_000;
    expect(parseRetryAfter("45", now)).toBe(45_000);
    expect(parseRetryAfter(" 0 ", now)).toBe(0);
    expect(parseRetryAfter("12.5", now)).toBe(12_500);
    expect(parseRetryAfter("9999999", now)).toBe(MAX_RETRY_AFTER_MS);
    expect(parseRetryAfter(new Date(now + 20_000).toUTCString(), now)).toBe(20_000);
    expect(parseRetryAfter(new Date(now - 20_000).toUTCString(), now)).toBe(0);
    expect(parseRetryAfter(null, now)).toBe(DEFAULT_RETRY_AFTER_MS);
    expect(parseRetryAfter("", now)).toBe(DEFAULT_RETRY_AFTER_MS);
    expect(parseRetryAfter("not a date", now)).toBe(DEFAULT_RETRY_AFTER_MS);
    expect(parseRetryAfter("-5", now)).toBe(DEFAULT_RETRY_AFTER_MS);
    expect(parseRetryAfter(undefined, now)).toBe(DEFAULT_RETRY_AFTER_MS);
  });
});

describe("402 / rate limits: cooldown, never auto-retry", () => {
  it("returns rate-limited with Retry-After seconds and does not retry", async () => {
    const { fetchImpl, calls } = recorder(
      () => new FakeResponse({ status: 402, headers: { "retry-after": "17" } }),
    );
    const result = await fetchGeneratedImage({
      prompt: "x",
      seed: 1,
      apiKey: "test-token",
      fetchImpl,
      now: () => 5_000,
    });
    expect(result).toEqual({ status: "rate-limited", retryAfterMs: 17_000 });
    expect(calls).toHaveLength(1);
  });

  it("treats 429 as a rate limit with an HTTP-date Retry-After", async () => {
    const now = 1_700_000_000_000;
    const when = new Date(now + 30_000).toUTCString();
    const { fetchImpl, calls } = recorder(
      () => new FakeResponse({ status: 429, headers: { "retry-after": when } }),
    );
    const image = await fetchGeneratedImage({
      prompt: "x",
      seed: 1,
      apiKey: "test-token",
      fetchImpl,
      now: () => now,
    });
    expect(image).toEqual({ status: "rate-limited", retryAfterMs: 30_000 });
    expect(calls).toHaveLength(1);

    const text = await fetchSkinText({
      prompt: "x",
      apiKey: "test-token",
      fetchImpl: recorder(() =>
        new FakeResponse({ status: 402, headers: { "retry-after": "9" } }),
      ).fetchImpl,
      now: () => 0,
    });
    expect(text).toEqual({ status: "rate-limited", retryAfterMs: 9_000 });
  });

  it("defaults to the 45s cooldown when Retry-After is missing", async () => {
    const { fetchImpl, calls } = recorder(() => new FakeResponse({ status: 402 }));
    const result = await fetchGeneratedImage({
      prompt: "x",
      seed: 1,
      apiKey: "test-token",
      fetchImpl,
      now: () => 1_000,
    });
    expect(result).toEqual({ status: "rate-limited", retryAfterMs: DEFAULT_RETRY_AFTER_MS });
    expect(calls).toHaveLength(1);
  });
});

describe("auth failures and HTTP errors", () => {
  it("maps 401 and 403 to unauthorized without retrying", async () => {
    for (const status of [401, 403]) {
      const { fetchImpl, calls } = recorder(() => new FakeResponse({ status }));
      const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
      expect(result).toEqual({ status: "unauthorized" });
      expect(calls).toHaveLength(1);
    }
    const textCalls = recorder(() => new FakeResponse({ status: 401 }));
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: textCalls.fetchImpl })).toEqual({
      status: "unauthorized",
    });
    expect(textCalls.calls).toHaveLength(1);
  });

  it("maps other 4xx responses to an http error without retrying", async () => {
    const { fetchImpl, calls } = recorder(() => new FakeResponse({ status: 400 }));
    expect(await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl })).toEqual({
      status: "error",
      reason: "http",
    });
    expect(calls).toHaveLength(1);
  });

  it("retries a 5xx exactly once, then succeeds if the second attempt is healthy", async () => {
    const { fetchImpl, calls } = recorder((_call, index) =>
      index === 0
        ? new FakeResponse({ status: 503 })
        : new FakeResponse({ headers: { "content-type": "image/png" }, bytes: PNG_BYTES }),
    );
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
    expect(result).toEqual({ status: "ok", dataUrl: `data:image/png;base64,${PNG_BASE64}` });
    expect(calls).toHaveLength(2);
  });

  it("gives up after the single 5xx retry", async () => {
    const { fetchImpl, calls } = recorder(() => new FakeResponse({ status: 500 }));
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
    expect(result).toEqual({ status: "error", reason: "http" });
    expect(calls).toHaveLength(2);
  });

  it("retries one network failure, then succeeds", async () => {
    const { fetchImpl, calls } = recorder((_call, index) => {
      if (index === 0) throw new TypeError("network down");
      return new FakeResponse({ headers: { "content-type": "image/png" }, bytes: PNG_BYTES });
    });
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
    expect(result.status).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  it("gives up after a second network failure", async () => {
    const { fetchImpl, calls } = recorder(() => {
      throw new TypeError("network down");
    });
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
    expect(result).toEqual({ status: "error", reason: "network" });
    expect(calls).toHaveLength(2);
  });

  it("maps text model 5xx/network/bad responses cleanly", async () => {
    const flaky = recorder((_call, index) =>
      index === 0 ? new FakeResponse({ status: 502 }) : jsonReply('{"name":"Fog Cap","blurb":"A damp cap."}'),
    );
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: flaky.fetchImpl })).toMatchObject({
      status: "ok",
    });
    expect(flaky.calls).toHaveLength(2);

    const down = recorder(() => new FakeResponse({ status: 500 }));
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: down.fetchImpl })).toEqual({
      status: "error",
      reason: "http",
    });
    expect(down.calls).toHaveLength(2);

    const network = recorder(() => {
      throw new TypeError("offline");
    });
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: network.fetchImpl })).toEqual({
      status: "error",
      reason: "network",
    });

    const badJson = recorder(
      () => new FakeResponse({ headers: { "content-type": "application/json" }, jsonThrows: true }),
    );
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: badJson.fetchImpl })).toEqual({
      status: "error",
      reason: "bad-response",
    });

    const empty = recorder(() => new FakeResponse({ json: { choices: [] } }));
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: empty.fetchImpl })).toEqual({
      status: "error",
      reason: "bad-response",
    });

    const blank = recorder(() => jsonReply("   "));
    expect(await fetchSkinText({ prompt: "x", apiKey: "k", fetchImpl: blank.fetchImpl })).toEqual({
      status: "error",
      reason: "bad-response",
    });
  });
});

describe("content-type guard, size limits and timeout", () => {
  it("rejects a JSON error served with HTTP 200 and never reads it as an image", async () => {
    const fake = new FakeResponse({
      headers: { "content-type": "application/json; charset=utf-8" },
      bytes: Array.from(new TextEncoder().encode('{"error":"FREE_LIMIT"}')),
    });
    const { fetchImpl, calls } = recorder(() => fake);
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
    expect(result).toEqual({ status: "error", reason: "content-type" });
    expect(calls).toHaveLength(1);
    expect(fake.arrayBufferCalls).toBe(0);
  });

  it("rejects HTML, missing and non-image content types", async () => {
    for (const contentType of [
      "text/html",
      "application/octet-stream",
      "image/svg+xml",
      "image/svg+xml; charset=utf-8",
      "",
    ]) {
      const fake = new FakeResponse({
        headers: contentType ? { "content-type": contentType } : {},
        bytes: PNG_BYTES,
      });
      const { fetchImpl } = recorder(() => fake);
      const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
      expect(result, contentType).toEqual({ status: "error", reason: "content-type" });
      expect(fake.arrayBufferCalls).toBe(0);
    }
  });

  it("accepts an image content type with parameters and rejects an empty body", async () => {
    const ok = recorder(
      () => new FakeResponse({ headers: { "content-type": "image/webp; charset=binary" }, bytes: PNG_BYTES }),
    );
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl: ok.fetchImpl });
    expect(result).toEqual({ status: "ok", dataUrl: `data:image/webp;base64,${PNG_BASE64}` });

    const empty = recorder(() => new FakeResponse({ headers: { "content-type": "image/png" }, bytes: [] }));
    expect(
      await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl: empty.fetchImpl }),
    ).toEqual({ status: "error", reason: "http" });
  });

  it("rejects an oversized declared image before reading the body", async () => {
    const fake = new FakeResponse({
      headers: { "content-type": "image/png", "content-length": String(MAX_IMAGE_BYTES + 1) },
      bytes: PNG_BYTES,
    });
    const { fetchImpl } = recorder(() => fake);
    const result = await fetchGeneratedImage({ prompt: "x", seed: 1, apiKey: "k", fetchImpl });
    expect(result).toEqual({ status: "error", reason: "too-large" });
    expect(fake.arrayBufferCalls).toBe(0);
  });

  it("returns a timeout error within the 60s budget and does not loop forever", async () => {
    let calls = 0;
    const fetchImpl = ((_input: RequestInfo | URL, _init?: RequestInit) => {
      calls++;
      return new Promise<Response>(() => {});
    }) as typeof fetch;
    const started = Date.now();
    const result = await fetchGeneratedImage({
      prompt: "x",
      seed: 1,
      apiKey: "k",
      fetchImpl,
      timeoutMs: 35,
      now: Date.now,
    });
    expect(result).toEqual({ status: "error", reason: "timeout" });
    expect(calls).toBe(1);
    expect(Date.now() - started).toBeLessThan(600);
  });
});

describe("image cache: localStorage holds image bytes only", () => {
  const DATA_URL = "data:image/png;base64,iVBORw0KGgo=";

  it("uses the versioned crevice-monster-nights.img key prefix", () => {
    expect(IMAGE_CACHE_PREFIX).toBe("crevice-monster-nights.img.v1.");
    expect(imageCacheKey("fog-cap")).toBe("crevice-monster-nights.img.v1.fog-cap");
  });

  it("writes a valid image data URL and reads it back", () => {
    expect(writeCachedImage("fog-cap", DATA_URL)).toBe(true);
    expect(localStorage.length).toBe(1);
    expect(localStorage.key(0)).toBe("crevice-monster-nights.img.v1.fog-cap");
    expect(localStorage.getItem("crevice-monster-nights.img.v1.fog-cap")).toBe(DATA_URL);
    expect(readCachedImage("fog-cap")).toBe(DATA_URL);
    expect(readCachedImage("puddle-wisp")).toBeNull();
  });

  it("never caches JSON, error payloads, plain URLs or non-image data URLs", () => {
    const rejected = [
      '{"error":"FREE_LIMIT"}',
      "data:application/json;base64,eyJvayI6dHJ1ZX0=",
      "data:text/html;base64,PGgxPk5vPC9oMT4=",
      "https://example.invalid/image.png",
      "data:image/svg+xml;base64,PHN2Zy8+",
      "data:image/png;base64,not base64!",
      "",
    ];
    for (const value of rejected) {
      expect(writeCachedImage("fog-cap", value), value).toBe(false);
      expect(readCachedImage("fog-cap"), value).toBeNull();
    }
    // Image/svg+xml is not in the accepted base64 image set.
    expect(writeCachedImage("fog-cap", "data:image/gif;base64,R0lGODlhAQAB")).toBe(true);
    expect(localStorage.length).toBe(1);
  });

  it("ignores a JSON payload that somehow landed under a cache key", () => {
    localStorage.setItem("crevice-monster-nights.img.v1.fog-cap", '{"error":"payment required"}');
    expect(readCachedImage("fog-cap")).toBeNull();

    localStorage.setItem("crevice-monster-nights.img.v1.fog-cap", "data:application/json;base64,e30=");
    expect(readCachedImage("fog-cap")).toBeNull();

    localStorage.setItem("crevice-monster-nights.img.v1.fog-cap", "data:image/png;base64,AAAA");
    expect(readCachedImage("fog-cap")).toBe("data:image/png;base64,AAAA");
  });

  it("refuses to cache an image larger than the size cap", () => {
    const huge = `data:image/png;base64,${"A".repeat(MAX_CACHED_IMAGE_CHARS)}`;
    expect(huge.length).toBeGreaterThan(MAX_CACHED_IMAGE_CHARS);
    expect(writeCachedImage("fog-cap", huge)).toBe(false);
    expect(localStorage.length).toBe(0);
  });
});
