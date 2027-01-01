import type { Element } from "../data/monsters";

/** True when the user asked the OS to reduce motion. */
export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;
  } catch {
    return false;
  }
}

// --- Element glyphs -----------------------------------------------------------

const ELEMENT_ICON: Record<Element, string> = {
  tide: `<svg class="el-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 9.5 C5.5 5.5 8.5 5.5 11.5 9.5 C14.5 13.5 17.5 13.5 21.5 9.5 M2.5 15 C5.5 11 8.5 11 11.5 15 C14.5 19 17.5 19 21.5 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="4" r="1.6" fill="currentColor"/></svg>`,
  strata: `<svg class="el-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3 L21 8 L12 13 L3 8 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 12.5 L12 17.5 L21 12.5 M3 16.5 L12 21.5 L21 16.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".75"/></svg>`,
  sporelume: `<svg class="el-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.6 V6 M12 18 V21.4 M2.6 12 H6 M18 12 H21.4 M5.2 5.2 L7.6 7.6 M16.4 16.4 L18.8 18.8 M18.8 5.2 L16.4 7.6 M7.6 16.4 L5.2 18.8"/></g><circle cx="19" cy="5" r="1.3" fill="currentColor" opacity=".8"/><circle cx="5" cy="19" r="1.1" fill="currentColor" opacity=".6"/></svg>`,
};

export function elementIcon(element: Element): string {
  return ELEMENT_ICON[element];
}

// --- d6 faces -----------------------------------------------------------------

const D6_PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function pipCells(value: number): string {
  const on = new Set(D6_PIPS[value] ?? D6_PIPS[1]);
  let cells = "";
  for (let i = 0; i < 9; i++) cells += `<i class="pip${on.has(i) ? " on" : ""}"></i>`;
  return cells;
}

/** A CSS-drawn d6 face. */
export function d6Html(value: number, extraClass = ""): string {
  const v = Math.min(6, Math.max(1, Math.round(value)));
  return `<span class="die die--d6 ${extraClass}" data-value="${v}" role="img" aria-label="d6 showing ${v}"><span class="die-face">${pipCells(v)}</span></span>`;
}

/** A d20 readout (hexagonal badge with the number). */
export function d20Html(value: number, extraClass = ""): string {
  const v = Math.min(20, Math.max(1, Math.round(value)));
  return `<span class="die die--d20 ${extraClass}" data-value="${v}" role="img" aria-label="d20 showing ${v}"><span class="die-face">${v}</span></span>`;
}

let animToken = 0;
const activeTokens = new WeakMap<HTMLElement, number>();

/**
 * Fill `container` with dice and run a short flicker (<= 240ms by default)
 * that settles on the final values. Reduced motion shows the result instantly.
 */
export function animateDice(
  container: HTMLElement,
  finalValues: readonly number[],
  kind: "d6" | "d20",
  durationMs = 220,
): Promise<void> {
  const token = ++animToken;
  activeTokens.set(container, token);
  const render = (values: readonly number[]): void => {
    container.innerHTML = values
      .map((v) => (kind === "d6" ? d6Html(v) : d20Html(v)))
      .join("");
  };
  if (prefersReducedMotion() || durationMs <= 0 || finalValues.length === 0) {
    render(finalValues);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = performance.now();
    render(finalValues.map(() => 1 + Math.floor(Math.random() * (kind === "d6" ? 6 : 20))));
    const timer = window.setInterval(() => {
      if (activeTokens.get(container) !== token) {
        window.clearInterval(timer);
        resolve();
        return;
      }
      if (performance.now() - start >= durationMs) {
        window.clearInterval(timer);
        render(finalValues);
        resolve();
        return;
      }
      render(finalValues.map(() => 1 + Math.floor(Math.random() * (kind === "d6" ? 6 : 20))));
    }, 42);
  });
}

/** Small helper for delayed reveals that honour reduced motion. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
