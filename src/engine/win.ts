import { WIN_DISTINCT_ELEMENTS } from "../config";
import { ELEMENTS, type Element } from "../data/monsters";

export interface ElementCarrier {
  readonly element: Element;
}

/** The distinct elements filed so far, in canonical wheel order. */
export function distinctElements(captured: readonly ElementCarrier[]): Element[] {
  const have = new Set(captured.map((c) => c.element));
  return ELEMENTS.filter((e) => have.has(e));
}

/** A survey is complete once three distinct elements are on record. */
export function hasWon(captured: readonly ElementCarrier[]): boolean {
  return distinctElements(captured).length >= WIN_DISTINCT_ELEMENTS;
}
