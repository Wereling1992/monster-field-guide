import { describe, expect, it, vi } from "vitest";
import type { DisplaySkin } from "../src/skin";
import { BattleView } from "../src/ui/battle";
import { EventView } from "../src/ui/event";
import { HudView } from "../src/ui/hud";
import { LanesView } from "../src/ui/lanes";
import { JournalView } from "../src/ui/record";
import { lanePreviews, newGame } from "../src/engine/state";
import { EVENTS } from "../src/data/events";
import { STARTERS, monsterById } from "../src/data/monsters";
import { battleState, bossEncounter, wildEncounter } from "./helpers/fixtures";

const skin = (id: string): DisplaySkin => {
  const def = monsterById(id);
  return { name: def.name, blurb: def.blurb, image: null, textSource: "fallback", imageStatus: "idle" };
};

function mount(): { root: HTMLElement; backdrop: HTMLElement } {
  document.body.innerHTML = `<div id="root" hidden></div><div id="backdrop" hidden></div>`;
  return {
    root: document.querySelector<HTMLElement>("#root")!,
    backdrop: document.querySelector<HTMLElement>("#backdrop")!,
  };
}

describe("sheets render what the rules allow", () => {
  it("a wild encounter offers Attack and Flee", () => {
    const { root, backdrop } = mount();
    const view = new BattleView(root, backdrop, () => undefined);
    const state = battleState({ encounter: wildEncounter() });
    view.open(state, skin(state.encounter!.monsterId), {
      onAttack: () => undefined,
      onFlee: () => undefined,
      onContinue: () => undefined,
    });
    expect(root.querySelector("#b-attack")).not.toBeNull();
    expect(root.querySelector("#b-flee")).not.toBeNull();
    expect(root.textContent).toContain("WILD ENCOUNTER");
    view.close();
  });

  it("the Boss sheet has no Flee button at all", () => {
    const { root, backdrop } = mount();
    const view = new BattleView(root, backdrop, () => undefined);
    const state = battleState({ encounter: bossEncounter(), phase: "boss" });
    view.open(state, skin(state.encounter!.monsterId), {
      onAttack: () => undefined,
      onFlee: () => undefined,
      onContinue: () => undefined,
    });
    expect(root.querySelector("#b-attack")).not.toBeNull();
    expect(root.querySelector("#b-flee")).toBeNull();
    expect(root.textContent).toContain("BOSS ENCOUNTER");
    expect(root.textContent).toContain("No retreat");
    view.close();
  });

  it("shows the five event sheets and the two level-up choices", () => {
    const { root, backdrop } = mount();
    const view = new EventView(root, backdrop, () => undefined);
    for (const def of EVENTS) {
      view.openEvent(def, { onContinue: () => undefined, onLevelChoice: () => undefined });
      expect(root.textContent).toContain(def.name);
      expect(root.textContent).toContain(def.effect);
    }
    view.openLevelUp(
      { level: 3, attackBonus: 4, hpBonus: 0, pending: 1 },
      { onContinue: () => undefined, onLevelChoice: () => undefined },
    );
    expect(root.querySelector("#lv-attack")).not.toBeNull();
    expect(root.querySelector("#lv-hp")).not.toBeNull();
    expect(root.textContent).toContain("+2 ATK");
    expect(root.textContent).toContain("+4 HP");
    view.close();
  });

  it("the HUD shows HP, level, XP, steps and the journal count", () => {
    const el = document.createElement("div");
    const hud = new HudView(el);
    const state = newGame("hud", STARTERS[0].monsterId);
    hud.render(state);
    expect(el.textContent).toContain("LV 1");
    expect(el.textContent).toContain("0 / 30");
    expect(el.textContent).toContain("0 / 6");
    expect(el.querySelector("#journal-link")).not.toBeNull();
  });

  it("the lane picker renders three cards and disables them while busy", () => {
    const el = document.createElement("div");
    const picks: number[] = [];
    const view = new LanesView(el, (lane) => picks.push(lane));
    const state = newGame("lanes-ui", STARTERS[1].monsterId);
    view.render(state, lanePreviews(state), { busy: false });
    const cards = el.querySelectorAll<HTMLButtonElement>(".lane-card");
    expect(cards).toHaveLength(3);
    cards[2].click();
    expect(picks).toEqual([2]);

    view.setBusy(true);
    cards[0].click();
    expect(picks).toEqual([2]);
  });

  it("the journal shows only defeated creatures", () => {
    const { root, backdrop } = mount();
    const view = new JournalView(root, backdrop);
    view.render([], skin);
    expect(root.textContent).toContain("No creatures defeated yet");
    view.render(["puddle-wisp"], skin);
    expect(root.querySelectorAll(".record-card")).toHaveLength(1);
  });
});

function shell(): void {
  document.body.innerHTML = `
    <div id="stage"></div>
    <p id="connline" data-state="offline"><span id="conn-text"></span></p>
    <button id="sound-toggle"></button>
    <span id="app-version"></span>
    <polli-connect budget="5" expiry="7" models="image,text" permissions="usage"></polli-connect>`;
}

describe("boot smoke", () => {
  it("renders the starter picker and steps into a lane", async () => {
    vi.resetModules();
    shell();
    window.history.replaceState({}, "", "/?seed=shot-0");
    await import("../src/main");
    const cards = document.querySelectorAll<HTMLButtonElement>(".starter-card");
    expect(cards.length).toBe(3);
    cards[0].click();
    await new Promise((r) => setTimeout(r, 20));
    const lanes = document.querySelectorAll<HTMLButtonElement>(".lane-card");
    expect(lanes.length).toBe(3);
    expect(document.querySelector(".partner-name")?.textContent).toContain("puddle");
    lanes[1].click();
    await new Promise((r) => setTimeout(r, 500));
    const hud = document.querySelector(".hud")?.textContent ?? "";
    expect(hud).toContain("STEP");
    expect(document.documentElement.dataset.ready).toBe("true");
  });

  it("lands the first ATTACK tap of a wild battle (busy flag cleared when the sheet takes over)", async () => {
    vi.resetModules();
    shell();
    // seed shot-0 with the Tide starter: lane 1 on step 0 is a wild encounter.
    window.history.replaceState({}, "", "/?seed=shot-0");
    await import("../src/main");
    document.querySelector<HTMLButtonElement>('.starter-card[data-starter="puddle-wisp"]')!.click();
    await new Promise((r) => setTimeout(r, 30));
    document.querySelector<HTMLButtonElement>('.lane-card[data-lane="1"]')!.click();
    // 320 ms lane landing flash, then the battle sheet opens.
    await new Promise((r) => setTimeout(r, 500));
    const attack = document.querySelector<HTMLButtonElement>("#b-attack");
    expect(attack).not.toBeNull();
    expect(attack!.disabled).toBe(false);
    attack!.click();
    // dice animation (~210 ms) + strike beat (~420 ms) in fixed timers.
    await new Promise((r) => setTimeout(r, 1000));
    expect(document.querySelector("#b-hint")?.textContent ?? "").toMatch(/Struck for \d+/);
    window.history.replaceState({}, "", "/");
  });
});
