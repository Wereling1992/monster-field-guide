import "./styles/tokens.css";
import "./styles/app.css";
import { attachConnect, getActiveApiKey, type PolliConnectElement } from "./auth/connect";
import { MAX_STEPS, PARTNER_HP } from "./config";
import { STARTERS, monsterById } from "./data/monsters";
import { TERRAIN_LABEL } from "./engine/trail";
import {
  advance,
  attack,
  chooseLevelUp,
  flee,
  lanePreviews,
  newGameWithRng,
  type GameState,
  type Lane,
  type LevelChoice,
} from "./engine/state";
import { makeRng, randomSeed, type Rng } from "./rng";
import { SkinStore } from "./skin";
import { SoundKit } from "./ui/audio";
import { BattleView } from "./ui/battle";
import { EventView } from "./ui/event";
import { HudView } from "./ui/hud";
import { LanesView } from "./ui/lanes";
import { elementIcon as elementIconSvg } from "./ui/dice";
import { JournalView, escapeHtml, plateHtml } from "./ui/record";

// --- Static shell -------------------------------------------------------------

const stage = document.querySelector<HTMLElement>("#stage");
if (!stage) throw new Error("Missing #stage");
stage.innerHTML = `
  <section class="hud" id="hud" aria-label="Partner status"></section>
  <section class="lanes-panel-root" id="lanes-panel" aria-label="Lane choice"></section>
  <section class="action" id="action" aria-label="Field actions">
    <div class="explore-dock panel" id="explore-dock">
      <div class="dock-grip" aria-hidden="true"><span></span></div>
      <p class="dock-readout" id="roll-readout" aria-live="polite">Pick the Left, Centre or Right lane to take a step.</p>
      <p class="dock-tip">Thirty steps, then the Boss. <b>Fringe grass</b> stirs more encounters; <b>standwater</b> favours events.</p>
    </div>
  </section>
  <div class="battle-root" id="battle-root" hidden></div>
  <div class="battle-root" id="journal-root" hidden></div>
  <div class="battle-root" id="starter-root" hidden></div>
  <div class="battle-root" id="event-root" hidden></div>
  <div class="sheet-backdrop" id="sheet-backdrop" hidden></div>
  <div id="win-root"></div>
  <div class="sr-only" id="live" aria-live="polite" aria-atomic="true"></div>
`;

function must<T extends HTMLElement>(sel: string): T {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
}

const hudEl = must<HTMLElement>("#hud");
const lanesEl = must<HTMLElement>("#lanes-panel");
const exploreDock = must<HTMLElement>("#explore-dock");
const battleRoot = must<HTMLElement>("#battle-root");
const journalRoot = must<HTMLElement>("#journal-root");
const starterRoot = must<HTMLElement>("#starter-root");
const eventRoot = must<HTMLElement>("#event-root");
const backdrop = must<HTMLElement>("#sheet-backdrop");
const winRoot = must<HTMLElement>("#win-root");
const liveEl = must<HTMLElement>("#live");
const readoutEl = must<HTMLElement>("#roll-readout");
const connLine = must<HTMLElement>("#connline");
const connText = must<HTMLElement>("#conn-text");
const soundBtn = must<HTMLButtonElement>("#sound-toggle");

const hud = new HudView(hudEl);
const sfx = new SoundKit();
const battle = new BattleView(battleRoot, backdrop, (name) => sfx.play(name));
const events = new EventView(eventRoot, backdrop, (name) => sfx.play(name));
const journal = new JournalView(journalRoot, backdrop);
const lanes = new LanesView(lanesEl, (lane) => {
  void onLane(lane);
});

// --- Mutable game orchestration ------------------------------------------------

let game: GameState;
let rng: Rng;
let busy = false;
let runStartedAt = Date.now();

const skins = new SkinStore({
  getKey: () => getActiveApiKey(),
  onChange: () => onSkinChange(),
});
const lookup = (monsterId: string) => skins.display(monsterById(monsterId));

function announce(text: string): void {
  liveEl.textContent = "";
  window.setTimeout(() => {
    liveEl.textContent = text;
  }, 30);
}

function setInteractive(value: boolean): void {
  busy = value;
  for (const el of [hudEl, lanesEl, exploreDock]) el.classList.toggle("is-busy", value);
}

function updateScene(): void {
  hud.render(game);
  lanes.render(game, lanePreviews(game), { busy });
  updateCompass();
}

function updateCompass(): void {
  // The lane picker carries the exploration controls; keep the HUD honest.
  const previews = lanePreviews(game);
  const copy =
    game.phase === "explore"
      ? previews
        ? "Pick the Left, Centre or Right lane to take a step."
        : "The corridor is done. The Boss is waiting."
      : game.phase === "boss"
        ? "Boss encounter."
        : game.phase === "levelup"
          ? "Choose a level-up."
          : "The run has ended.";
  readoutEl.textContent = copy;
  const journalBtn = hudEl.querySelector<HTMLButtonElement>("#journal-link");
  journalBtn?.addEventListener("click", () => {
    if (journal.isOpen) return;
    journal.open(game.defeatedIds, lookup);
    sfx.unlock();
    sfx.play("press");
  });
}

function startStarterSelection(seed: string): void {
  rng = makeRng(seed);
  game = newGameWithRng(seed, rng, STARTERS[0].monsterId);
  busy = false;
  setInteractive(false);
  lanesEl.innerHTML = "";
  hudEl.innerHTML = "";
  battleRoot.hidden = true;
  backdrop.hidden = true;
  exploreDock.hidden = true;
  if (journal.isOpen) journal.close();
  const cards = STARTERS.map((starter) => {
    const monster = monsterById(starter.monsterId);
    return `<button type="button" class="starter-card starter-card--${starter.element}" data-starter="${starter.monsterId}">
      <div class="starter-art">${plateHtml(monster.id, null, monster.name)}</div>
      <span class="starter-el">${elementIconSvg(starter.element)}${starter.element}</span>
      <span class="starter-name">${escapeHtml(monster.name)}</span>
      <span class="starter-blurb">“${escapeHtml(monster.blurb)}”</span>
      <span class="starter-stats">HP ${PARTNER_HP} · 2d6 · Lv 1</span>
      <span class="starter-cta">Choose partner</span>
    </button>`;
  }).join("");
  starterRoot.hidden = false;
  starterRoot.innerHTML = `
    <div class="battle-sheet starter-sheet" role="dialog" aria-modal="true" aria-labelledby="starter-title">
      <div class="sheet-grip" aria-hidden="true"><span></span></div>
      <p class="event-kicker">CREVICE MONSTER NIGHTS · RUN START</p>
      <h2 class="panel-title" id="starter-title">Choose your partner</h2>
      <p class="panel-sub">One creature per element. The Boss is a random element each run — check the wheel when you meet it.</p>
      <div class="starter-grid">${cards}</div>
    </div>`;
  for (const card of starterRoot.querySelectorAll<HTMLButtonElement>(".starter-card")) {
    card.addEventListener("click", () => {
      const id = card.dataset.starter;
      if (!id) return;
      sfx.unlock();
      sfx.play("press");
      starterRoot.hidden = true;
      starterRoot.innerHTML = "";
      beginRun(seed, id);
    });
  }
  starterRoot.querySelector<HTMLButtonElement>(".starter-card")?.focus({ preventScroll: true });
}

function beginRun(seed: string, starterId: string): void {
  rng = makeRng(seed);
  game = newGameWithRng(seed, rng, starterId);
  busy = false;
  runStartedAt = Date.now();
  battleRoot.hidden = true;
  backdrop.hidden = true;
  starterRoot.hidden = true;
  exploreDock.hidden = false;
  if (journal.isOpen) journal.close();
  if (events.isOpen) events.close();
  winRoot.innerHTML = "";
  document.body.classList.remove("has-overlay", "has-sheet");
  setInteractive(false);
  updateScene();
  announce("Run started. Pick a lane.");
}

// --- Connection status line ----------------------------------------------------

function updateConnline(): void {
  const key = getActiveApiKey();
  let state = "offline";
  let text =
    "Offline-ready · hard-coded field plates. Connect Pollinations to let AI paint names and portraits.";
  if (key) {
    const cooldown = skins.cooldownRemaining();
    if (skins.isLoading()) {
      state = "loading";
      text = "Pollinations connected · developing a specimen portrait in the background. The lanes never wait.";
    } else if (skins.isAuthBlocked(key)) {
      state = "error";
      text = "Portrait session expired · reconnect Pollinations to resume AI skins. Field plates keep working.";
    } else if (cooldown > 0) {
      const total = Math.ceil(cooldown / 1000);
      const mm = Math.floor(total / 60);
      const ss = String(total % 60).padStart(2, "0");
      state = "cooldown";
      text = `Portrait queue cooling down · next portrait slot in ${mm}:${ss}. Keep playing on field plates.`;
    } else if (skins.hasError()) {
      state = "error";
      text = "Portrait unavailable right now · using the field silhouette. The next encounter will try again.";
    } else {
      state = "connected";
      text = "Pollinations connected · AI paints names, blurbs and portraits. Every rule stays hard-coded.";
    }
  }
  connLine.dataset.state = state;
  connText.textContent = text;
}

function onSkinChange(): void {
  updateConnline();
  if (battle.isOpen && game.encounter) {
    // Names/blurbs are baked into the sheet at open; the next encounter uses them.
  }
  if (journal.isOpen) journal.render(game.defeatedIds, lookup);
}

attachConnect(document.querySelector<PolliConnectElement>("polli-connect"), () => {
  updateConnline();
});

window.setInterval(() => {
  if (skins.cooldownRemaining() > 0) updateConnline();
  skins.refreshCooldown();
}, 500);

// --- Lane exploration ----------------------------------------------------------

async function onLane(lane: Lane): Promise<void> {
  if (busy || game.phase !== "explore") return;
  if (game.step >= MAX_STEPS) return;
  setInteractive(true);
  lanes.setBusy(true);
  sfx.unlock();
  sfx.play("press");
  await lanes.animatePick(lane);

  const { state, event } = advance(game, lane);
  game = state;
  updateScene();

  const terrainLabel = TERRAIN_LABEL[event.terrain];
  if (event.content === "monster" && event.monsterId) {
    const monster = monsterById(event.monsterId);
    announce(`Step ${event.step}. ${monster.name} stirs on the ${terrainLabel}.`);
    openBattle();
    return;
  }
  if (event.content === "event" && event.eventDef) {
    announce(`Step ${event.step}. ${event.eventDef.name}: ${event.eventDef.effect}`);
    events.openEvent(event.eventDef, {
      onContinue: () => {
        if (!events.isOpen) return;
        events.close();
        afterSheet();
      },
      onLevelChoice: () => undefined,
    });
    return;
  }
  announce(`Step ${event.step}. ${terrainLabel}. Nothing stirs.`);
  if (game.phase === "levelup") {
    showLevelUp();
    return;
  }
  finishStep();
}

/** After an event sheet closes: level-up first, then the Boss or the lanes. */
function afterSheet(): void {
  if (game.phase === "levelup") {
    showLevelUp();
    return;
  }
  finishStep();
}

function showLevelUp(): void {
  events.openLevelUp(
    {
      level: game.partner.level,
      attackBonus: game.partner.attackBonus,
      hpBonus: game.partner.hpBonus,
      pending: game.pendingLevelUps,
    },
    {
      onContinue: () => undefined,
      onLevelChoice: (choice: LevelChoice) => {
        if (!game || game.phase !== "levelup") return;
        const { state } = chooseLevelUp(game, choice);
        game = state;
        events.close();
        sfx.play("stamp");
        updateScene();
        if (game.phase === "levelup") {
          showLevelUp();
          return;
        }
        if (battle.isOpen) battle.syncPartner(game);
        finishStep();
      },
    },
  );
}

/** Resume after a content step: open Boss, end the run, or hand back to lanes. */
function finishStep(): void {
  setInteractive(false);
  lanes.setBusy(false);
  hud.render(game);
  if (game.phase === "boss") {
    openBattle();
    return;
  }
  if (game.phase === "won" || game.phase === "lost") {
    showEndOverlay();
    return;
  }
  updateScene();
}

// --- Battle flow ----------------------------------------------------------------

function openBattle(): void {
  const enc = game.encounter;
  if (!enc) return;
  const monster = monsterById(enc.monsterId);
  exploreDock.hidden = true;
  // The sheet owns input now: clear the lane-step busy flag so ATTACK is not
  // swallowed by onAttack's `busy` guard (it is re-armed after each strike).
  setInteractive(false);
  battle.open(game, skins.display(monster), {
    onAttack: () => {
      void onAttack();
    },
    onFlee: () => {
      void onFlee();
    },
    onContinue: () => {
      onBattleContinue();
    },
  });
  sfx.unlock();
  skins.ensure(monster);
  updateConnline();
}

async function onAttack(): Promise<void> {
  if (busy || !battle.isOpen) return;
  if (game.phase !== "battle" && game.phase !== "boss") return;
  setInteractive(true);
  sfx.unlock();
  const { state, event } = attack(game, rng);
  game = state;
  hud.render(game);
  const enc = game.encounter;
  if (enc) {
    announce(
      `Struck for ${event.damage}. ${event.counter > 0 ? `The monster answers for ${event.counter}.` : ""} Partner HP ${game.partner.hp}.`,
    );
  }
  await battle.playAttack(event);
  if (event.phaseAfter === "battle" || event.phaseAfter === "boss") {
    setInteractive(false);
    lanes.setBusy(false);
    hud.render(game);
    return;
  }
  // Victory, knockout or Boss win: the result panel owns the continue button.
}

function onFlee(): void {
  if (!battle.isOpen || game.phase !== "battle") return;
  const { state } = flee(game);
  game = state;
  battle.close();
  exploreDock.hidden = false;
  setInteractive(false);
  if (game.phase === "levelup") {
    updateScene();
    showLevelUp();
    return;
  }
  sfx.play("escape");
  announce(`Fled the wild encounter. +2 XP.`);
  finishStep();
}

function onBattleContinue(): void {
  if (!battle.isOpen) return;
  const phase = game.phase;
  battle.close();
  exploreDock.hidden = false;
  setInteractive(false);
  if (phase === "won" || phase === "lost") {
    showEndOverlay();
    return;
  }
  if (phase === "levelup") {
    updateScene();
    showLevelUp();
    return;
  }
  if (phase === "boss") {
    openBattle();
    return;
  }
  // Defeated a wild creature: journal grows, then the lanes.
  finishStep();
}

// --- End overlay ---------------------------------------------------------------

function statRow(label: string, value: string | number): string {
  return `<div><span>${label}</span><b>${value}</b></div>`;
}

function showEndOverlay(): void {
  const elapsed = Math.max(0, Math.round((Date.now() - runStartedAt) / 1000));
  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, "0");
  const won = game.phase === "won";
  const cards = game.defeatedIds
    .map((id) => {
      const def = monsterById(id);
      const skin = skins.display(def);
      return `<div class="end-record">${plateHtml(def.id, skin.image, skin.name)}<span>${escapeHtml(skin.name)}</span></div>`;
    })
    .join("");
  const spores = Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join("");
  winRoot.innerHTML = `
    <div class="win-overlay${won ? "" : " win-overlay--lost"}" role="dialog" aria-modal="true" aria-labelledby="win-title">
      <div class="win-spores" aria-hidden="true">${spores}</div>
      <div class="win-card">
        <p class="win-kicker">${won ? "THE CREVICE YIELDS" : "THE CREVICE KEEPS ITS SECRET"} · LV ${game.partner.level}</p>
        <h2 class="win-title" id="win-title">${won ? "The Boss goes down" : "Bumped the wall"}</h2>
        <p class="win-sub">${
          won
            ? `${game.defeatedIds.length} of ${6} creatures recorded. The night air finally goes quiet.`
            : "The crevice kept its secret tonight. Regroup and walk it again."
        }</p>
        <p class="win-wordmark">CREVICE MONSTER NIGHTS</p>
        ${cards ? `<div class="win-records">${cards}</div>` : ""}
        <div class="win-stats">
          ${statRow("STEPS", `${game.step} / ${MAX_STEPS}`)}
          ${statRow("ENCOUNTERS", game.stats.battles)}
          ${statRow("ROUNDS", game.stats.rounds)}
          ${statRow("XP", game.partner.xp)}
          ${statRow("TIME", `${mm}:${ss}`)}
        </div>
        <button class="primary-btn win-again" id="win-again" type="button">
          <span class="primary-btn__main">Begin a new run</span>
          <span class="primary-btn__sub">choose a partner · fresh corridor</span>
        </button>
      </div>
    </div>`;
  document.body.classList.add("has-overlay");
  if (won) sfx.play("win");
  else sfx.play("escape");
  announce(won ? "Run clear. The Boss is down." : "Run over. The crevice keeps its secret tonight.");
  const again = winRoot.querySelector<HTMLButtonElement>("#win-again");
  again?.addEventListener("click", () => {
    sfx.play("press");
    winRoot.innerHTML = "";
    document.body.classList.remove("has-overlay");
    startStarterSelection(randomSeed());
  });
  again?.focus({ preventScroll: true });
}

// --- Chrome --------------------------------------------------------------------

soundBtn.addEventListener("click", () => {
  sfx.enabled = !sfx.enabled;
  soundBtn.setAttribute("aria-pressed", String(sfx.enabled));
  soundBtn.setAttribute("aria-label", sfx.enabled ? "Sound on" : "Sound off");
  if (sfx.enabled) {
    sfx.unlock();
    sfx.play("press");
  }
});

const versionEl = document.querySelector<HTMLElement>("#app-version");
if (versionEl) versionEl.textContent = `v${__APP_VERSION__}`;

// --- Boot ----------------------------------------------------------------------

function boot(): void {
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("seed");
  const seed = requested && /^[A-Za-z0-9_.-]{1,48}$/.test(requested) ? requested : randomSeed();
  startStarterSelection(seed);
  document.documentElement.dataset.ready = "true";
}

boot();
