/**
 * Cyanotype specimen records: the collectible card shown after a capture,
 * the record shelf under the map, and the plate used in battle. Each card
 * carries the specimen's hard-coded habitat note as a single passive line.
 */
import { silhouetteSvg } from "../art/silhouettes";
import { ELEMENTS, ELEMENT_LABEL, monsterById, type Element } from "../data/monsters";
import { getFact } from "../data/facts";
import type { CapturedRecord } from "../engine/state";
import type { DisplaySkin } from "../skin";
import { elementIcon } from "./dice";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * The square artwork plate: bespoke SVG silhouette underneath, optional
 * AI portrait layered on top (fades in once decoded).
 */
export function plateHtml(monsterId: string, image: string | null, alt: string): string {
  const safeAlt = escapeHtml(alt);
  const photo = image
    ? `<img class="plate-photo" src="${image}" alt="${safeAlt} portrait painted by Pollinations" decoding="async" draggable="false">`
    : "";
  return `<div class="plate" data-monster="${monsterId}">
    <div class="plate-art">${silhouetteSvg(monsterId)}</div>
    ${photo}
    <span class="plate-frame" aria-hidden="true"></span>
  </div>`;
}

export function elementChip(element: Element, extraClass = ""): string {
  return `<span class="el-chip el-chip--${element} ${extraClass}">${elementIcon(element)}${ELEMENT_LABEL[element]}</span>`;
}

export interface RecordCardOptions {
  readonly fresh?: boolean;
  readonly reveal?: boolean;
}

/** A single specimen record card. */
export function recordCardHtml(
  record: CapturedRecord,
  skin: DisplaySkin,
  opts: RecordCardOptions = {},
): string {
  const def = monsterById(record.monsterId);
  const fact = getFact(record.monsterId);
  const classes = ["record-card", `record-card--${record.element}`];
  if (opts.fresh) classes.push("is-fresh");
  if (opts.reveal) classes.push("record-card--reveal");
  const plateTag = skin.image
    ? `<span class="plate-tag plate-tag--ai">AI skin</span>`
    : `<span class="plate-tag">Field plate</span>`;

  return `<article class="${classes.join(" ")}" data-element="${record.element}" data-monster="${def.id}">
    <div class="record-art">
      ${plateHtml(def.id, skin.image, skin.name)}
      ${plateTag}
      <span class="record-art-element" aria-hidden="true">${elementIcon(record.element)}</span>
    </div>
    <div class="record-body">
      <div class="record-topline">
        <span class="record-el">${ELEMENT_LABEL[record.element]}</span>
        <span class="record-sight">SIGHT ${escapeHtml(record.sight)}</span>
      </div>
      <h3 class="record-name">${escapeHtml(skin.name)}</h3>
      <p class="record-blurb">“${escapeHtml(skin.blurb)}”</p>
      <p class="record-fact"><span class="fact-label">Habitat note</span><span class="fact-text">${escapeHtml(fact)}</span></p>
      <p class="record-meta">FILED TURN ${record.atTurn} · ROUND ${record.atRound} · ${
        skin.textSource === "ai" ? "AI NAME" : "FIELD NAME"
      }</p>
    </div>
  </article>`;
}

export type SkinLookup = (monsterId: string) => DisplaySkin;

/** The record shelf under the map. */
export class RecordsView {
  private readonly el: HTMLElement;
  private lastFresh: string | null = null;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  render(captured: readonly CapturedRecord[], lookup: SkinLookup, freshMonsterId?: string | null): void {
    // Only keep the "fresh" highlight for the render that introduced the card.
    const fresh = freshMonsterId ?? this.lastFresh;
    this.lastFresh = null;
    const cards = captured.length
      ? captured
          .map((record, i) =>
            recordCardHtml(record, lookup(record.monsterId), {
              fresh: fresh === record.monsterId && i === captured.length - 1,
            }),
          )
          .join("")
      : `<div class="records-empty">
          <div class="empty-ghosts" aria-hidden="true">${ELEMENTS.map(
            (el) => `<span class="ghost-slot ghost-slot--${el}">${elementIcon(el)}</span>`,
          ).join("")}</div>
          <p class="empty-title">No records filed yet</p>
          <p class="empty-copy">Out-roll a creature in the fringe grass, then win the single capture roll. Its cyanotype record and habitat note land here.</p>
        </div>`;

    this.el.innerHTML = `
      <div class="panel records-panel">
        <header class="panel-head">
          <div>
            <h2 class="panel-title">Specimen Records</h2>
            <p class="panel-sub">Three different elements complete a survey</p>
          </div>
          <span class="record-count">${captured.length} FILED</span>
        </header>
        <div class="records-list" id="records-list">${cards}</div>
      </div>`;
  }
}
