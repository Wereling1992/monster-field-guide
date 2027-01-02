import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AI_IMAGE_MODEL,
  AI_TEXT_MODEL,
  GEN_BASE_URL,
  IMAGE_CACHE_PREFIX,
  POLLINATIONS_BADGE_URL,
  POLLINATIONS_HOME_URL,
} from "../src/config";

// Vitest runs from the project root (see package.json scripts).
const ROOT = resolve(process.cwd());
const TEXT_EXTENSIONS = new Set([
  ".ts",
  ".css",
  ".html",
  ".json",
  ".md",
  ".yml",
  ".yaml",
  ".svg",
  ".txt",
]);

function walk(dir: string): string[] {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  const out: string[] = [];
  for (const name of readdirSync(abs)) {
    const full = join(abs, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(join(dir, name)));
    else if (TEXT_EXTENSIONS.has(extname(name))) out.push(join(dir, name));
  }
  return out;
}

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

const SRC_FILES = walk("src");
const INDEX = read("index.html");
const ALL_SOURCE = [...SRC_FILES.map((f) => ({ file: f, text: read(f) })), { file: "index.html", text: INDEX }];

describe("visitor key guard (sk_ never lives in the app's code)", () => {
  it("contains no key-prefix literal anywhere in src/ or index.html", () => {
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/sk_/);
    }
  });

  it("never logs, alerts, prompts, or uses inline handlers", () => {
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/\bconsole\s*\./);
      expect(text, file).not.toMatch(/\bdebugger\b/);
      expect(text, file).not.toMatch(/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/);
      expect(text, file).not.toMatch(/<[^>]+\son[a-z]+\s*=/i);
    }
  });

  it("has no key input box or any input/form control at all", () => {
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/<(?:input|textarea|form)\b/i);
      expect(text, file).not.toMatch(/type\s*=\s*["']password["']/i);
      expect(text, file).not.toMatch(/contenteditable\s*=\s*["']?true/i);
      expect(text, file).not.toMatch(/createElement\(\s*["'](?:input|textarea|form)["']\s*\)/);
      expect(text, file).not.toMatch(/\bwindow\.prompt\s*\(/);
    }
  });

  it("never touches cookies, fragments, or URL query strings with secrets", () => {
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/document\.cookie/);
      expect(text, file).not.toMatch(/location\.hash/);
      expect(text, file).not.toMatch(/history\.(?:push|replace)State/);
      expect(text, file).not.toMatch(/new URL\([^)]*\)\.searchParams/);
      // Only main.ts reads a query parameter at all (the optional, non-secret ?seed=).
      if (file !== "src/main.ts") expect(text, file).not.toMatch(/URLSearchParams/);
    }
    const main = read("src/main.ts");
    expect(main.match(/URLSearchParams/g)).toHaveLength(1);
    expect(main).toContain("new URLSearchParams(window.location.search)");
    expect(main.match(/params\.get\(/g)).toHaveLength(1);
    expect(main).toContain('params.get("seed")');
    expect(main).not.toMatch(/params\.get\(["'](?:key|token|apiKey|sk)["']\)/);
    // The seed that is read is constrained to a safe, non-secret alphabet.
    expect(main).toMatch(/\^\[A-Za-z0-9_\.-\]\{1,48\}\$/);
  });
});

describe("localStorage holds image cache only", () => {
  it("is referenced by exactly one module: the image client", () => {
    const users = ALL_SOURCE.filter(({ text }) => /\blocalStorage\b/.test(text)).map(({ file }) => file);
    expect(users).toEqual(["src/art/generate.ts"]);
  });

  it("uses only versioned image-cache keys and writes image bytes only", () => {
    const gen = read("src/art/generate.ts");
    // getItem/setItem each appear exactly once and always go through imageCacheKey(monsterId).
    expect(gen.match(/localStorage\.getItem\(/g)).toHaveLength(1);
    expect(gen.match(/localStorage\.setItem\(/g)).toHaveLength(1);
    expect(gen).toMatch(/localStorage\.getItem\(imageCacheKey\(monsterId\)\)/);
    expect(gen).toMatch(/localStorage\.setItem\(imageCacheKey\(monsterId\), dataUrl\)/);
    expect(gen).not.toMatch(/localStorage\.(?:clear|removeItem|key)\s*\(/);
    // No JSON serialisation is involved in cache writes.
    expect(gen).not.toMatch(/localStorage\.setItem\([^)]*JSON\.stringify/);
    expect(IMAGE_CACHE_PREFIX).toBe("crevice-monster-nights.img.v1.");
    expect(gen).toContain("IMAGE_CACHE_PREFIX");
  });

  it("keeps sessionStorage entirely inside the official connect element", () => {
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/sessionStorage\.(?:setItem|getItem|removeItem|clear)\s*\(/);
    }
    // The bridge only mirrors element.apiKey in memory.
    const connect = read("src/auth/connect.ts");
    expect(connect).toMatch(/let activeKey: string \| null = null;/);
    expect(connect).not.toMatch(/localStorage/);
  });
});

describe("key travels only in the Authorization header", () => {
  const GEN = read("src/art/generate.ts");

  it("interpolates apiKey exactly twice, both in Authorization: Bearer headers", () => {
    const lines = GEN.split("\n").filter((line) => line.includes("${apiKey}"));
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toContain("Authorization: `Bearer ${apiKey}`");
      expect(line.toLowerCase()).not.toContain("url");
    }
  });

  it("keeps apiKey out of URL builders and out of every other source file", () => {
    const endpointBodies = [
      /export function imageEndpoint\([^)]*\): string \{[\s\S]*?\n\}/,
      /export function chatEndpoint\([^)]*\): string \{[\s\S]*?\n\}/,
    ];
    for (const pattern of endpointBodies) {
      const match = GEN.match(pattern);
      expect(match).not.toBeNull();
      expect(match?.[0]).not.toContain("apiKey");
      expect(match?.[0]).not.toContain("Bearer");
    }
    const otherKeyUsers = ALL_SOURCE.filter(
      ({ file, text }) => file !== "src/art/generate.ts" && /\bapiKey\b/.test(text),
    ).map(({ file }) => file);
    // Other modules may only receive/pass apiKey as an opaque option; they never build a URL with it.
    expect(otherKeyUsers.sort()).toEqual(["src/art/generate.ts", "src/auth/connect.ts", "src/skin.ts"].filter((f) => f !== "src/art/generate.ts").sort());
    for (const file of otherKeyUsers) {
      const text = read(file);
      expect(text, file).not.toMatch(/https?:\/\/[^\s"'`]*apiKey/);
      expect(text, file).not.toMatch(/\$\{apiKey\}/);
    }
  });

  it("talks to gen.pollinations.ai only from the image client and with the locked models", () => {
    const codeUsers = SRC_FILES.filter((f) => /\.(?:ts|css)$/.test(f)).map((f) => ({
      file: f,
      text: read(f),
    }));
    const hostUsers = codeUsers
      .filter(({ text }) => /gen\.pollinations\.ai|GEN_BASE_URL/.test(text))
      .map(({ file }) => file);
    expect(hostUsers.sort()).toEqual(["src/art/generate.ts", "src/config.ts"]);
    const gen = read("src/art/generate.ts");
    expect(gen).toContain("GEN_BASE_URL");
    expect(gen).not.toMatch(/image\.pollinations\.ai/);
    expect(AI_IMAGE_MODEL).toBe("tongyi-mai/z-image-turbo");
    expect(AI_TEXT_MODEL).toBe("openai/gpt-5.4-nano");
    expect(GEN_BASE_URL).toBe("https://gen.pollinations.ai");
  });

  it("does not open any other network primitive", () => {
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/\bXMLHttpRequest\b/);
      expect(text, file).not.toMatch(/\bnew\s+WebSocket\b/);
      expect(text, file).not.toMatch(/\bnew\s+EventSource\b/);
      expect(text, file).not.toMatch(/\bsendBeacon\s*\(/);
      expect(text, file).not.toMatch(/\bimportScripts\s*\(/);
    }
    // No module calls global fetch directly; the image client defaults to it via fetchImpl.
    const directFetchCalls = ALL_SOURCE.filter(({ text }) => /(?:^|[^A-Za-z0-9_$])fetch\s*\(/.test(text)).map(
      ({ file }) => file,
    );
    expect(directFetchCalls).toEqual([]);
    expect(read("src/art/generate.ts")).toContain("options.fetchImpl ?? fetch");
    // No other module even names the global fetch.
    const fetchMentions = ALL_SOURCE.filter(({ text }) => /\bfetch\b/.test(text)).map(({ file }) => file);
    expect(fetchMentions).toEqual(["src/art/generate.ts"]);
  });
});

describe("official <polli-connect> integration", () => {
  it("mounts exactly one element with the locked attributes and no app-key", () => {
    const opens = INDEX.match(/<polli-connect\b[^>]*>/g) ?? [];
    expect(opens).toHaveLength(1);
    const tag = opens[0];
    expect(tag).toContain('budget="5"');
    expect(tag).toContain('expiry="7"');
    expect(tag).toContain('models="image,text"');
    expect(tag).toContain('permissions="usage"');
    expect(tag).not.toMatch(/app-key/i);
    expect(INDEX).not.toMatch(/pk_/);
    expect(INDEX.match(/<\/polli-connect>/g)).toHaveLength(1);
    expect(INDEX).not.toMatch(/<polli-connect\b[^>]*\bapp-key/);
  });

  it("loads the pinned connect.js bundle once with defer", () => {
    const src = "https://cdn.jsdelivr.net/npm/@pollinations/ui@0.1.0-alpha.20/dist/connect.js";
    const scripts = INDEX.match(/<script\b[^>]*>/g) ?? [];
    const connectTags = scripts.filter((s) => s.includes(src) || s.includes("connect.js"));
    expect(connectTags).toHaveLength(1);
    expect(connectTags[0]).toMatch(/\bdefer\b/);
    expect(INDEX.split(src).length - 1).toBe(1);
    // No hand-rolled OAuth endpoints or token storage.
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/oauth\/authorize|oauth\/token|auth\.pollinations/i);
    }
  });
});

describe("official Pollinations badge", () => {
  it("uses the canonical badge asset and links it to pollinations.ai", () => {
    expect(POLLINATIONS_BADGE_URL).toBe(
      "https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg",
    );
    expect(POLLINATIONS_HOME_URL.startsWith("https://pollinations.ai/")).toBe(true);
    expect(INDEX).toContain(POLLINATIONS_BADGE_URL);
    expect(INDEX).toMatch(/<a[^>]+href="https:\/\/pollinations\.ai\/\?ref=badge"[^>]*>[\s\S]*?<img[\s\S]*?badge-made-with\.svg/);
    // Visible in the page footer, not hidden in a comment.
    expect(INDEX).toContain('class="footer"');
    expect(existsSync(join(ROOT, "public/badge-made-with.svg"))).toBe(true);
  });

  it("shows a linked, un-fenced badge image in the README", () => {
    const readme = read("README.md");
    const badge = `[![Made with Pollinations](${POLLINATIONS_BADGE_URL})](https://pollinations.ai/)`;
    expect(readme).toContain(badge);
    const beforeBadge = readme.slice(0, readme.indexOf(badge));
    const fenceCount = (beforeBadge.match(/```/g) ?? []).length;
    expect(fenceCount % 2).toBe(0); // outside any code block
    expect(readme).toMatch(/!\[[^\]]*\]\((?:\.\/)?public\/og-image\.png\)/);
  });
});

describe("AI zero numeric authority", () => {
  it("keeps the rules engine free of AI, art, auth and skin imports", () => {
    for (const file of SRC_FILES.filter((f) => f.startsWith("src/engine/"))) {
      const text = read(file);
      expect(text, file).not.toMatch(/from\s+["'](?:\.\.\/)+(?:ai|art|auth)\//);
      expect(text, file).not.toMatch(/from\s+["'](?:\.\.\/)+skin["']/);
      expect(text, file).not.toMatch(/\bfetch\s*\(/);
      expect(text, file).not.toMatch(/localStorage|sessionStorage/);
    }
  });

  it("keeps AI-facing modules free of engine imports and rule mutations", () => {
    for (const file of SRC_FILES.filter(
      (f) => f.startsWith("src/ai/") || f.startsWith("src/art/") || f.startsWith("src/auth/") || f === "src/skin.ts",
    )) {
      const text = read(file);
      expect(text, file).not.toMatch(/from\s+["'](?:\.\.\/|\.\/)+(?:engine)\//);
      expect(text, file).not.toMatch(/from\s+["'](?:\.\.\/|\.\/)+(?:ui|main)["']/);
    }
    // Only config's AI/transport constants are used by the image client — an
    // explicit allow-list, so any newly added rule knob is denied by default.
    const gen = read("src/art/generate.ts");
    const configImport = gen.match(/import \{([\s\S]*?)\} from "\.\.\/config";/)?.[1] ?? "";
    const imported = configImport
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean)
      .sort();
    expect(imported).toEqual(
      [
        "AI_IMAGE_MODEL",
        "AI_TEXT_MODEL",
        "DEFAULT_RETRY_AFTER_MS",
        "GEN_BASE_URL",
        "GENERATION_TIMEOUT_MS",
        "IMAGE_CACHE_PREFIX",
        "MAX_CACHED_IMAGE_CHARS",
        "MAX_IMAGE_BYTES",
        "MAX_RETRY_AFTER_MS",
      ].sort(),
    );
    expect(gen).not.toMatch(/Math\.random/);
  });

  it("never lets a model response reach the rules state", () => {
    const state = read("src/engine/state.ts");
    expect(state).not.toMatch(/validateSkin|resolveSkin|fetchSkinText|fetchGeneratedImage|SkinStore/);
    // The engine's only data inputs are the hard-coded monsters/facts and the RNG.
    const imports = state.match(/from\s+["'][^"']+["']/g) ?? [];
    expect(imports.some((i) => i.includes("ai/") || i.includes("art/") || i.includes("skin"))).toBe(false);
  });

  it("keeps AI prompts and fallbacks numeric-rule-free and English-only", () => {
    const prompt = read("src/ai/prompt.ts");
    expect(prompt).not.toMatch(
      /MONSTER_HP|CAPTURE_DC|ENCOUNTER_CHANCE|WILD_HP|PARTNER_HP|BOSS_HP|XP_|ATTACK_PER_LEVEL|HP_PER_LEVEL|STEP_MONSTER_RATE|MONSTER_RATE|EVENT_RATE|HEAL_SPRING|GLIMMER_FIND|\b36\b|\b15\b|\b24\b|\b26\b|\b30\b/,
    );
    expect(prompt).toContain("no numbers");
    expect(prompt).toContain("no digits, no dates, no place names");
    expect(prompt).toContain("cyanotype blue-and-white field-mark aesthetic");
    expect(prompt).toContain("no text, no watermark, no logo");
  });
});

describe("shipping contract (English-only, offline-first, deployable)", () => {
  const shipped = [
    "index.html",
    "src",
    "public",
    "README.md",
    "LICENSE",
    "package.json",
    "vite.config.ts",
    ".github",
  ].flatMap((entry) => {
    const abs = join(ROOT, entry);
    if (!existsSync(abs)) return [];
    return statSync(abs).isDirectory() ? walk(entry) : [entry];
  });
  const SHIPPED_TEXT = [...new Set(shipped)].map((file) => ({ file, text: read(file) }));

  it("ships zero Chinese, Japanese or Korean characters", () => {
    const cjk = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/;
    for (const { file, text } of SHIPPED_TEXT) {
      expect(cjk.test(text), file).toBe(false);
    }
  });

  it("never ships a real-looking key or server-side secret", () => {
    for (const { file, text } of [...SHIPPED_TEXT, { file: "tests", text: walk("tests").map(read).join("\n") }]) {
      expect(text, file).not.toMatch(/sk_[A-Za-z0-9]{6,}/);
      expect(text, file).not.toMatch(/pk_[A-Za-z0-9]{6,}/);
    }
  });

  it("has the required six-section README, MIT license, OG image, and Pages workflow", () => {
    const readme = read("README.md");
    for (let n = 1; n <= 6; n++) expect(readme, `section ${n}`).toMatch(new RegExp(`^## ${n}\\. `, "m"));
    expect(readme).toMatch(/Crevice Monster Nights/);
    expect(readme).toMatch(/MIT/);
    expect(readme).toMatch(/Pollen/i);
    expect(readme).toMatch(/sessionStorage/);
    expect(readme).toMatch(/<polli-connect>/);

    const license = read("LICENSE");
    expect(license).toContain("MIT License");
    expect(license).toMatch(/Permission is hereby granted, free of charge/);

    expect(existsSync(join(ROOT, "public/og-image.png"))).toBe(true);
    const png = readFileSync(join(ROOT, "public/og-image.png"));
    // PNG signature + IHDR dimensions: at least 1280x720 and a 16:9 frame.
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    expect(width).toBeGreaterThanOrEqual(1280);
    expect(height).toBeGreaterThanOrEqual(720);
    expect(Math.abs(width / height - 16 / 9)).toBeLessThan(0.01);

    const workflow = read(".github/workflows/deploy.yml");
    expect(workflow).toContain("actions/deploy-pages");
    expect(workflow).toContain("actions/configure-pages");
    expect(workflow).toContain("actions/upload-pages-artifact");
    expect(workflow).toContain("npm ci");
    expect(workflow).toContain("npm test");
    expect(workflow).toContain("npm run build");
    expect(workflow).toContain("pages: write");
    expect(workflow).toContain("id-token: write");
    expect(read("vite.config.ts")).toContain('base: "/crevice-monster-nights/"');
  });

  it("has a favicon and does not reference the legacy anonymous image endpoint", () => {
    expect(existsSync(join(ROOT, "public/favicon.svg"))).toBe(true);
    for (const { file, text } of ALL_SOURCE) {
      expect(text, file).not.toMatch(/image\.pollinations\.ai/);
    }
  });
});
