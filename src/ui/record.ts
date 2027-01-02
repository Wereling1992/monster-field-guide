/**
 * Field journal: cyanotype cards for the creatures the partner has defeated.
 * Only defeated creatures appear — nothing is "collected", and no card is a
 * lesson or a quiz. The habitat note stays a passive line.
 */
import { silhouetteSvg } from "../art/silhouettes";
import { ELEMENT_LABEL, MONSTERS, monsterById, type Element } from "../data/monsters";
import { getFact } from "../data/facts";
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

/** The square artwork plate: silhouette underneath, optional AI portrait on top. */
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

export interface JournalCardOptions {
  readonly fresh?: boolean;
}

/** A single field-journal card for a defeated creature. */
export function journalCardHtml(
  monsterId: string,
  skin: DisplaySkin,
  opts: JournalCardOptions = {},
): string {
  const def = monsterById(monsterId);
  const fact = getFact(monsterId);
  const classes = ["record-card", `record-card--${def.element}`];
  if (opts.fresh) classes.push("is-fresh");
  const plateTag = skin.image
    ? `<span class="plate-tag plate-tag--ai">AI skin</span>`
    : `<span class="plate-tag">Field plate</span>`;

  return `<article class="${classes.join(" ")}" data-element="${def.element}" data-monster="${def.id}">
    <div class="record-art">
      ${plateHtml(def.id, skin.image, skin.name)}
      ${plateTag}
      <span class="record-art-element" aria-hidden="true">${elementIcon(def.element)}</span>
    </div>
    <div class="record-body">
      <div class="record-topline">
        <span class="record-el">${ELEMENT_LABEL[def.element]}</span>
        <span class="record-sight">DEFEATED</span>
      </div>
      <h3 class="record-name">${escapeHtml(skin.name)}</h3>
      <p class="record-blurb">“${escapeHtml(skin.blurb)}”</p>
      <p class="record-fact"><span class="fact-label">Habitat note</span><span class="fact-text">${escapeHtml(fact)}</span></p>
      <p class="record-meta">${skin.textSource === "ai" ? "AI NAME" : "FIELD NAME"}</p>
    </div>
  </article>`;
}

export type SkinLookup = (monsterId: string) => DisplaySkin;

/** The journal sheet opened from the HUD. */
export class JournalView {
  private readonly root: HTMLElement;
  private readonly backdrop: HTMLElement;
  private lastFresh: string | null = null;
  private openFlag = false;

  constructor(root: HTMLElement, backdrop: HTMLElement) {
    this.root = root;
    this.backdrop = backdrop;
  }

  get isOpen(): boolean {
    return this.openFlag;
  }

  render(defeatedIds: readonly string[], lookup: SkinLookup, freshMonsterId?: string | null): void {
    const fresh = freshMonsterId ?? this.lastFresh;
    this.lastFresh = null;
    const cards = defeatedIds.length
      ? defeatedIds
          .map((id, i) =>
            journalCardHtml(id, lookup(id), {
              fresh: fresh === id && i === defeatedIds.length - 1,
            }),
          )
          .join("")
      : `<div class="records-empty">
          <div class="empty-ghosts" aria-hidden="true">${MONSTERS.slice(0, 3)
            .map((m) => `<span class="ghost-slot ghost-slot--${m.element}">${elementIcon(m.element)}</span>`)
            .join("")}</div>
          <p class="empty-title">No creatures defeated yet</p>
          <p class="empty-copy">Win a wild encounter and its cyanotype page lands in this field journal.</p>
        </div>`;

    this.root.innerHTML = `
      <div class="battle-sheet journal-sheet" role="dialog" aria-modal="true" aria-labelledby="journal-title">
        <div class="sheet-grip" aria-hidden="true"><span></span></div>
        <header class="panel-head">
          <div>
            <h2 class="panel-title" id="journal-title">Field Journal</h2>
            <p class="panel-sub">Defeated creatures only · no collection pressure</p>
          </div>
          <button type="button" class="ghost-btn journal-close" id="journal-close">Close</button>
        </header>
        <p class="journal-count">${defeatedIds.length} of ${MONSTERS.length} creatures recorded</p>
        <div class="records-list">${cards}</div>
      </div>`;
    this.root.querySelector<HTMLButtonElement>("#journal-close")?.addEventListener("click", () => {
      this.close();
    });
  }

  open(defeatedIds: readonly string[], lookup: SkinLookup): void {
    this.render(defeatedIds, lookup);
    this.root.hidden = false;
    this.backdrop.hidden = false;
    this.openFlag = true;
    document.body.classList.add("has-sheet");
    requestAnimationFrame(() => this.root.classList.add("is-open"));
    this.root.querySelector<HTMLButtonElement>("#journal-close")?.focus({ preventScroll: true });
  }

  close(): void {
    this.root.classList.remove("is-open");
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.backdrop.hidden = true;
    this.openFlag = false;
    document.body.classList.remove("has-sheet");
  }
}
