/**
 * Validation gate for anything the text model returns. Structured fields
 * (name, blurb) only — no numbers, dates, place names or banned terms ever
 * reach the UI, and nothing here can touch a rule value.
 */

export interface SkinText {
  readonly name: string;
  readonly blurb: string;
}

export const MAX_NAME_LENGTH = 28;
export const MAX_NAME_WORDS = 3;
export const MIN_NAME_LENGTH = 2;

const DIGIT_PATTERN = /[0-9]/;
const DATE_PATTERN = /\d{1,4}\s*[-/.]\s*\d{1,2}/;
const NAME_SHAPE = /^[A-Za-z][A-Za-z' -]*$/;
const NON_ENGLISH = /[\u3000-\u9fff\uac00-\ud7af\u0400-\u04ff]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const BANNED_TERMS = [
  "pokedex",
  "pokédex",
  "poke dex",
  "pokémon",
  "pokemon",
  "pokeball",
  "pokéball",
  "poke ball",
  "poké ball",
  "collection case",
  "field notes",
  "wildmark",
  "wilds",
  "glow trap",
  "monster journey",
  "snapmonster",
  "ash",
];

const PLACE_NAMES = [
  "hong kong",
  "kowloon",
  "new territories",
  "lantau",
  "mong kok",
  "causeway bay",
  "victoria harbour",
  "victoria harbor",
  "central district",
  "wan chai",
  "tsing yi",
  "sha tin",
  "tai po",
  "yuen long",
  "tokyo",
  "kyoto",
  "osaka",
  "seoul",
  "beijing",
  "shanghai",
  "shenzhen",
  "guangzhou",
  "taipei",
  "kaohsiung",
  "singapore",
  "bangkok",
  "hanoi",
  "saigon",
  "ho chi minh",
  "manila",
  "jakarta",
  "kuala lumpur",
  "mumbai",
  "delhi",
  "dubai",
  "london",
  "manchester",
  "paris",
  "marseille",
  "berlin",
  "munich",
  "rome",
  "milan",
  "madrid",
  "barcelona",
  "lisbon",
  "amsterdam",
  "brussels",
  "vienna",
  "prague",
  "warsaw",
  "stockholm",
  "oslo",
  "copenhagen",
  "helsinki",
  "dublin",
  "edinburgh",
  "new york",
  "los angeles",
  "san francisco",
  "chicago",
  "boston",
  "seattle",
  "toronto",
  "vancouver",
  "mexico city",
  "sao paulo",
  "rio de janeiro",
  "buenos aires",
  "sydney",
  "melbourne",
  "auckland",
  "cairo",
  "lagos",
  "nairobi",
  "cape town",
  "moscow",
  "istanbul",
  "athens",
  "zurich",
  "geneva",
];

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const BANNED_PATTERN = new RegExp(
  `\\b(?:${BANNED_TERMS.map((t) => escapeRegExp(t).replace(/\s+/g, "\\s+")).join("|")})\\b`,
  "i",
);

const PLACE_PATTERN = new RegExp(
  `\\b(?:${PLACE_NAMES.map((p) => escapeRegExp(p).replace(/\s+/g, "\\s+")).join("|")})\\b`,
  "i",
);

const PLACE_SUFFIX_PATTERN =
  /\b[A-Z][a-z]+\s+(?:Street|Road|Avenue|Lane|Station|Bridge|Park|Harbour|Harbor|Bay|River|Square|Market|Tunnel|District|Island|Mountain)\b/;

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function violatesContentRules(text: string): boolean {
  return (
    DIGIT_PATTERN.test(text) ||
    DATE_PATTERN.test(text) ||
    BANNED_PATTERN.test(text) ||
    PLACE_PATTERN.test(text) ||
    PLACE_SUFFIX_PATTERN.test(text) ||
    NON_ENGLISH.test(text) ||
    CONTROL_CHARS.test(text)
  );
}

/** Returns the cleaned name, or null if the candidate is not acceptable. */
export function validateName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = normalizeWhitespace(value);
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) return null;
  if (!NAME_SHAPE.test(name)) return null;
  const words = name.split(" ").filter(Boolean);
  if (words.length < 1 || words.length > MAX_NAME_WORDS) return null;
  if (words.some((w) => w.length < 1 || w.length > 18)) return null;
  if (violatesContentRules(name)) return null;
  return name;
}

/** Returns the cleaned blurb (<= 60 chars), or null if it breaks a rule. */
export function validateBlurb(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // Reject newlines outright before collapsing, so multi-line output cannot slip through.
  if (CONTROL_CHARS.test(value.replace(/\n/g, "").replace(/\t/g, ""))) return null;
  const blurb = normalizeWhitespace(value);
  if (blurb.length === 0 || blurb.length > 60) return null;
  if (!/[A-Za-z]/.test(blurb)) return null;
  if (violatesContentRules(blurb)) return null;
  return blurb;
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fence ? fence[1] : trimmed;
}

/**
 * Validate a model response (JSON string or parsed object) into a clean
 * { name, blurb }, or null when any rule fails.
 */
export function validateSkin(raw: unknown): SkinText | null {
  let candidate: unknown = raw;
  if (typeof raw === "string") {
    try {
      candidate = JSON.parse(stripCodeFence(raw));
    } catch {
      return null;
    }
  }
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
    return null;
  }
  const obj = candidate as Record<string, unknown>;
  const name = validateName(obj.name);
  const blurb = validateBlurb(obj.blurb);
  if (name === null || blurb === null) return null;
  return { name, blurb };
}
