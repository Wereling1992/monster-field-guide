import "./styles/tokens.css";
import "./styles/app.css";
import { attachConnect, getActiveApiKey, type PolliConnectElement } from "./auth/connect";
import { MONSTER_HP } from "./config";
import { ELEMENT_LABEL, monsterById } from "./data/monsters";
import { TERRAIN_LABEL, tileSight, type Heading } from "./engine/map";
import {
  attemptCapture,
  movePlayer,
  newGameWithRng,
  strikeMonster,
  type CapturedRecord,
  type GameState,
} from "./engine/state";
import { makeRng, randomSeed, type Rng } from "./rng";
import { SkinStore } from "./skin";
import { SoundKit } from "./ui/audio";
import { BattleView } from "./ui/battle";
import { animateDice, d6Html } from "./ui/dice";
import { HudView } from "./ui/hud";
import { MapView } from "./ui/map";
import { RecordsView, recordCardHtml } from "./ui/record";

// --- Static shell -------------------------------------------------------------

const stage = document.querySelector<HTMLElement>("#stage");
if (!stage) throw new Error("Missing #stage");
stage.innerHTML = `
  <section class="hud" id="hud" aria-label="Survey status"></section>
  <section class="map-panel" id="map-panel" aria-label="Survey grid"></section>
  <section class="action" id="action" aria-label="Survey actions">
    <div class="explore-dock panel" id="explore-dock">
      <div class="dock-grip" aria-hidden="true"><span></span></div>
      <p class="dock-readout" id="roll-readout" aria-live="polite">Choose a heading, then roll the d6.</p>
      <div class="compass" role="group" aria-label="Choose a heading">
        <button type="button" class="compass-btn" data-heading="n" aria-pressed="false" aria-label="Head north"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2 L13 12.4 L8 10.2 L3 12.4 Z" fill="currentColor"/></svg><span>N</span></button>
        <button type="button" class="compass-btn" data-heading="e" aria-pressed="false" aria-label="Head east"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2 L13 12.4 L8 10.2 L3 12.4 Z" fill="currentColor"/></svg><span>E</span></button>
        <button type="button" class="compass-btn" data-heading="s" aria-pressed="false" aria-label="Head south"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2 L13 12.4 L8 10.2 L3 12.4 Z" fill="currentColor"/></svg><span>S</span></button>
        <button type="button" class="compass-btn" data-heading="w" aria-pressed="false" aria-label="Head west"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2 L13 12.4 L8 10.2 L3 12.4 Z" fill="currentColor"/></svg><span>W</span></button>
      </div>
      <button type="button" class="primary-btn roll-btn" id="roll-btn">
        <span class="roll-die" id="roll-die" aria-hidden="true">${d6Html(6)}</span>
        <span class="roll-text">
          <span class="primary-btn__main">ROLL</span>
          <span class="primary-btn__sub" id="roll-sub">d6 · move &amp; survey</span>
        </span>
      </button>
      <p class="dock-tip">Land on <b>fringe grass</b> to trigger an encounter check.</p>
    </div>
  </section>
  <section class="records" id="records" aria-label="Specimen records"></section>
  <div class="battle-root" id="battle-root" hidden></div>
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
const mapEl = must<HTMLElement>("#map-panel");
const recordsEl = must<HTMLElement>("#records");
const exploreDock = must<HTMLElement>("#explore-dock");
const battleRoot = must<HTMLElement>("#battle-root");
const backdrop = must<HTMLElement>("#sheet-backdrop");
const winRoot = must<HTMLElement>("#win-root");
const liveEl = must<HTMLElement>("#live");
const readoutEl = must<HTMLElement>("#roll-readout");
const rollBtn = must<HTMLButtonElement>("#roll-btn");
const rollDieEl = must<HTMLElement>("#roll-die");
const compassBtns = Array.from(document.querySelectorAll<HTMLButtonElement>(".compass-btn"));
const connLine = must<HTMLElement>("#connline");
const connText = must<HTMLElement>("#conn-text");
const soundBtn = must<HTMLButtonElement>("#sound-toggle");

hudEl.className = "hud";
const hud = new HudView(hudEl);
const mapView = new MapView(mapEl);
const recordsView = new RecordsView(recordsEl);
const sfx = new SoundKit();
const battle = new BattleView(battleRoot, backdrop, (name) => sfx.play(name));

// --- Mutable game orchestration ------------------------------------------------

let game: GameState;
let rng: Rng;
let heading: Heading = "e";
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

function setDockBusy(value: boolean): void {
  exploreDock.classList.toggle("is-busy", value);
  rollBtn.setAttribute("aria-busy", value ? "true" : "false");
}

function updateCompass(): void {
  for (const btn of compassBtns) {
    btn.setAttribute("aria-pressed", btn.dataset.heading === heading ? "true" : "false");
    btn.disabled = busy || game?.phase !== "explore";
  }
}

function startRun(seed: string): void {
  if (battle.isOpen) battle.close();
  winRoot.innerHTML = "";
  document.body.classList.remove("has-overlay", "has-sheet");
  rng = makeRng(seed);
  game = newGameWithRng(seed, rng);
  heading = game.player.heading;
  busy = false;
  runStartedAt = Date.now();
  battleRoot.hidden = true;
  backdrop.hidden = true;
  exploreDock.hidden = false;
  setDockBusy(false);
  mapView.render(game, { interactive: true });
  hud.render(game);
  recordsView.render(game.captured, lookup);
  readoutEl.textContent = "Choose a heading, then roll the d6.";
  rollDieEl.innerHTML = d6Html(6);
  updateCompass();
  updateConnline();
}

// --- Connection status line ----------------------------------------------------

function updateConnline(): void {
  const key = getActiveApiKey();
  let state = "offline";
  let text =
    "Offline-ready · playing with hard-coded field silhouettes. Connect Pollinations to let AI paint names and portraits.";
  if (key) {
    const cooldown = skins.cooldownRemaining();
    if (skins.isLoading()) {
      state = "loading";
      text = "Pollinations connected · developing a specimen portrait in the background. The dice never wait.";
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
    battle.refreshDisplay(skins.display(monsterById(game.encounter.monsterId)));
  }
  if (!battle.isOpen && winRoot.querySelector(".win-overlay")) {
    renderWinOverlay();
  }
  if (game.captured.length > 0) {
    recordsView.render(game.captured, lookup);
  }
}

attachConnect(document.querySelector<PolliConnectElement>("polli-connect"), () => {
  updateConnline();
});

// Keep the cooldown readout ticking and clear finished cooldowns.
window.setInterval(() => {
  if (skins.cooldownRemaining() > 0) updateConnline();
  skins.refreshCooldown();
}, 500);

// --- Explore controls ----------------------------------------------------------

function chooseHeading(next: Heading): void {
  if (busy || game.phase !== "explore") return;
  heading = next;
  game = { ...game, player: { ...game.player, heading: next } };
  updateCompass();
  mapView.update(game);
  sfx.unlock();
  sfx.play("press");
}

for (const btn of compassBtns) {
  btn.addEventListener("click", () => {
    const h = btn.dataset.heading as Heading | undefined;
    if (h) chooseHeading(h);
  });
}

async function onRoll(): Promise<void> {
  if (busy || game.phase !== "explore") return;
  busy = true;
  setDockBusy(true);
  updateCompass();
  sfx.unlock();
  sfx.play("press");

  const { state, event } = movePlayer(game, heading, rng);
  game = state;

  sfx.play("dice");
  const mapAnim = mapView.animateMove(
    event.from,
    event.path,
    event.heading,
    event.encounter ? "encounter" : "quiet",
  );
  const dieAnim = animateDice(rollDieEl, [event.die], "d6", 220);
  await Promise.all([mapAnim, dieAnim]);

  mapView.update(game);
  hud.render(game);

  const terrainLabel = TERRAIN_LABEL[event.terrain];
  let readout = `d6 → ${event.die} · landed on ${terrainLabel}`;
  let spoken = `Rolled ${event.die}. Moved to grid ${tileSight(event.to.x, event.to.y)}, ${terrainLabel}.`;
  if (event.check) {
    const edge = event.check.edgeDie !== null ? `, edge d10 → ${event.check.edgeDie}` : "";
    const def = event.encounter ? monsterById(event.encounter.monsterId) : null;
    readout = `d6 → ${event.die} · ${terrainLabel} · check d6 → ${event.check.die}${edge} · ${
      def ? `${def.name} stirs!` : "nothing stirs"
    }`;
    spoken += ` Fringe check rolled ${event.check.die}${edge}. ${
      def ? `A ${ELEMENT_LABEL[def.element]} specimen stirs!` : "Nothing stirs."
    }`;
  }

  if (event.encounter && game.encounter) {
    readoutEl.textContent = readout;
    announce(spoken);
    busy = false;
    setDockBusy(false);
    openBattle();
    return;
  }

  readoutEl.textContent = readout;
  announce(spoken);
  busy = false;
  setDockBusy(false);
  updateCompass();
}

rollBtn.addEventListener("click", () => {
  void onRoll();
});

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (winRoot.querySelector(".win-overlay") || battle.isOpen) return;
  const key = e.key.toLowerCase();
  const dirs: Record<string, Heading> = {
    arrowup: "n",
    w: "n",
    arrowright: "e",
    d: "e",
    arrowdown: "s",
    s: "s",
    arrowleft: "w",
    a: "w",
  };
  const dir = dirs[key];
  if (dir) {
    e.preventDefault();
    chooseHeading(dir);
    return;
  }
  const target = e.target as HTMLElement | null;
  const interactive = target?.closest("button, a, input, select, textarea, polli-connect");
  if ((key === " " || key === "enter") && !interactive) {
    e.preventDefault();
    void onRoll();
  }
});

// --- Battle flow ---------------------------------------------------------------

function openBattle(): void {
  const enc = game.encounter;
  if (!enc) return;
  const monster = monsterById(enc.monsterId);
  exploreDock.hidden = true;
  const display = skins.display(monster);
  battle.open(game, display, {
    onPrimary: () => {
      void onBattlePrimary();
    },
    onContinue: () => onBattleContinue(),
    onSettled: () => onBattleSettled(),
  });
  sfx.unlock();
  // Only fires network requests when connected, and only at encounter time.
  skins.ensure(monster);
  updateConnline();
}

async function onBattlePrimary(): Promise<void> {
  if (busy) return;
  sfx.unlock();
  if (game.phase === "battle") {
    busy = true;
    const { state, event } = strikeMonster(game, rng);
    game = state;
    hud.render(game);
    announce(
      `Struck for ${event.damage} damage${event.weak ? " with a weak point bonus" : ""}. Specimen HP ${event.hpAfter}.`,
    );
    await battle.playStrike(event, {
      diceCount: game.captured.length + 2 > 4 ? 4 : game.captured.length + 2,
      capturedCount: game.captured.length,
    });
    busy = false;
    return;
  }
  if (game.phase === "capture") {
    busy = true;
    const enc = game.encounter;
    if (!enc) {
      busy = false;
      return;
    }
    const monster = monsterById(enc.monsterId);
    const { state, event } = attemptCapture(game, rng);
    game = state;
    const record = event.success ? game.captured[game.captured.length - 1] : null;
    hud.render(game);
    if (record) {
      recordsView.render(game.captured, lookup, monster.id);
      announce(
        `Capture roll ${event.die} plus ${event.bonus} equals ${event.total}. ${monster.name} filed as a ${ELEMENT_LABEL[event.element]} specimen.`,
      );
    } else {
      announce(`Capture roll ${event.die} plus ${event.bonus} equals ${event.total}. The specimen flees. No reroll.`);
    }
    await battle.playCapture(event, {
      monster,
      display: skins.display(monster),
      record,
    });
    busy = false;
    return;
  }
}

function onBattleContinue(): void {
  if (busy) return;
  const won = game.phase === "won";
  battle.close();
  if (won) {
    showWinOverlay();
  } else {
    exploreDock.hidden = false;
    updateCompass();
    rollBtn.focus({ preventScroll: true });
  }
}

function onBattleSettled(): void {
  // Called from inside battle.playCapture while this module's `busy` flag is still
  // held by onBattlePrimary, so it must not wait on that flag.
  battle.close();
  exploreDock.hidden = false;
  readoutEl.textContent = "It got away. Keep exploring — specimens can be met again.";
  updateCompass();
  rollBtn.focus({ preventScroll: true });
}

// --- Win overlay ---------------------------------------------------------------

function renderWinOverlay(): void {
  const overlay = winRoot.querySelector<HTMLElement>(".win-overlay");
  if (!overlay) return;
  const cardsEl = overlay.querySelector<HTMLElement>(".win-records");
  if (cardsEl) {
    cardsEl.innerHTML = game.captured
      .map((record) => recordCardHtml(record, lookup(record.monsterId)))
      .join("");
  }
}

function showWinOverlay(): void {
  const elapsed = Math.max(0, Math.round((Date.now() - runStartedAt) / 1000));
  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, "0");
  const cards = game.captured
    .map((record: CapturedRecord) => recordCardHtml(record, lookup(record.monsterId)))
    .join("");
  const spores = Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join("");
  winRoot.innerHTML = `
    <div class="win-overlay" role="dialog" aria-modal="true" aria-labelledby="win-title">
      <div class="win-spores" aria-hidden="true">${spores}</div>
      <div class="win-card">
        <p class="win-kicker">SURVEY COMPLETE · ${game.captured.length} SPECIMENS FILED</p>
        <h2 class="win-title" id="win-title">Three elements on record</h2>
        <p class="win-sub">The crevices keep their secrets — until the next survey.</p>
        <p class="win-wordmark">CREVICE MONSTER NIGHTS</p>
        <div class="win-records">${cards}</div>
        <div class="win-stats">
          <div><span>MOVES</span><b>${game.stats.moves}</b></div>
          <div><span>ENCOUNTERS</span><b>${game.stats.battles}</b></div>
          <div><span>ROUNDS</span><b>${game.stats.rounds}</b></div>
          <div><span>TIME</span><b>${mm}:${ss}</b></div>
        </div>
        <button class="primary-btn win-again" id="win-again" type="button">
          <span class="primary-btn__main">Begin a new survey</span>
          <span class="primary-btn__sub">fresh grid · fresh specimens</span>
        </button>
      </div>
    </div>`;
  document.body.classList.add("has-overlay");
  sfx.play("win");
  announce("Survey complete. Three elements on record.");
  const again = winRoot.querySelector<HTMLButtonElement>("#win-again");
  again?.focus({ preventScroll: true });
  again?.addEventListener("click", () => {
    sfx.play("press");
    winRoot.innerHTML = "";
    document.body.classList.remove("has-overlay");
    startRun(randomSeed());
    announce("New survey started. Choose a heading and roll.");
  });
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
  startRun(seed);
  document.documentElement.dataset.ready = "true";
}

// Keep the constant referenced so a future HUD tweak cannot drift from the engine.
void MONSTER_HP;
void updateConnline;

boot();
