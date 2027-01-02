# Crevice Monster Nights

**A five-minute, one-tap urban crevice field survey: pick the Left, Centre or Right lane for thirty steps, battle the creatures that stir, level up your partner with XP, and face the Boss — with every rule hard-coded and Pollinations painting only the skins.**

[![Made with Pollinations](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/)

![Crevice Monster Nights — the Boss encounter at step thirty: a Kerb Golem Boss with 90 HP, the Tide partner holding the weak point, ATTACK as the only action and no retreat from the finale](public/og-image.png)

## 1. What Crevice Monster Nights is

Crevice Monster Nights is a small, mobile-first browser game about a night survey of the city's overlooked edges: wet kerbs, drain mouths, mossy seams and the glow that gathers where nobody is looking. It runs entirely in the browser as a static site. Choose one of three starter partners, walk thirty steps down three lanes, fight the wild creatures that stir, grow your partner with XP, and meet the Boss at the end of the corridor. Win and the crevice yields; lose and it keeps its secret tonight.

- **Platform:** static web app (Vite + vanilla TypeScript), works on phones, tablets and desktop, portrait or landscape.
- **Tone:** cyanotype field marks, neon reflections, quiet urban naturalism.
- **Length:** one run averages about five minutes (see the pacing regression in section 4).
- **Language:** English only.
- **Status:** version `0.2.0`. A GitHub Pages workflow is included, but deployment is a separate, explicitly approved step.

## 2. How to play

1. **Choose a starter partner.** Tide, Strata or Sporelume — one creature each, three choices. The partner is your character for the run: it has its own HP (26 at the start), level, XP and attack bonus.
2. **Pick Left, Centre or Right to advance.** Each step offers three lane cards; the terrain of each lane's next cell is always visible: **Pavement** is quiet, **Fringe Grass** stirs more encounters, **Standwater** favours events. Take one step; the corridor is 30 steps long.
3. **Every step rolls one kind of content.** Roughly 17% monster encounter, 15% random event, and the rest empty. A monster step arms **pity**: the next step's monster rate drops to a 15% floor, so encounters do not stack back to back.
4. **Turn-based wild battles.** Roll 2d6 plus your attack bonus, doubled (×2) when your partner's element beats the creature's on the wheel **Tide > Strata > Sporelume > Tide**; otherwise ×1. Every living creature counters for 1d6 + 1. Pick **Attack** or **Flee** (Flee is safe and pays +2 XP). Winning heals the partner 8 HP and records the creature in the journal; if the partner's HP hits zero, the run ends on the bump-wall screen.
5. **XP and levels.** Wild hits pay +1 XP, defeating a wild creature pays +8 on top, Flee pays +2. Every 10 XP raises the level (cap Lv 9); each level-up offers one choice: **+2 ATK** or **+4 max HP** (and heals 4 HP).
6. **Five random events.** **Heal Spring** restores 10 HP; **Adrenaline Surge** doubles the next strike; **Fog Bank** lowers the next step's monster rate by 10% (floor 5%); **Echo Chamber** reveals what waits in each lane for one step; **Glimmer Find** grants +2 XP. Events may repeat, weighted by the terrain you landed on.
7. **The Boss at step 30.** After the thirtieth step resolves, the Boss appears: its element is drawn at random from the three (seeded, so a fixed `?seed` reproduces it) and is no longer tied to your starter. Weakness follows the normal wheel — your strike deals ×2 when your partner's element beats the Boss's, and ×1 otherwise. The Boss has 90 HP, counters for 1d6 + 4 and gives no XP. There is **no Flee** from the Boss — Attack is the only action. Win to clear the run; lose and it is the bump-wall ending, not a game over.
8. **Field journal.** Every wild creature your partner defeats is recorded on a cyanotype journal card, with the hard-coded habitat note as a passive line — a record of fights won, never a checklist to complete. AI skins are optional — without connecting Pollinations every creature uses its hand-drawn SVG silhouette, hard-coded name and hard-coded blurb; connecting lets Pollinations paint a portrait and suggest a name and blurb, with invalid suggestions silently falling back.

| Field survey start | Specimen encounter | Random event | Run complete |
| --- | --- | --- | --- |
| ![Crevice Monster Nights — three-lane corridor with the partner HUD](docs/screenshot-mobile.png) | ![Crevice Monster Nights — wild encounter sheet with Attack and Flee](docs/screenshot-encounter.png) | ![Crevice Monster Nights — Fog Bank random event sheet](docs/screenshot-event.png) | ![Crevice Monster Nights — run-complete ending overlay](docs/screenshot-complete.png) |

All four screenshots above and `public/og-image.png` were taken from the v0.2.0 build in real headless Chrome gameplay: mobile `?seed=shot-0` (Tide starter) for the corridor and the Fog Bank event, `?seed=shot-8` (Tide starter) for the wild encounter, the Boss battle and the winning ending; the desktop `?seed=shot-8` Boss battle is the open-graph image.

The sound toggle in the header mutes the synthesised Web Audio effects (no audio files are loaded). `prefers-reduced-motion` removes scan lines, spores, dice flicker and slide transitions while keeping the same feedback.

## 3. Quick start

Requirements: Node.js 20 or newer (CI uses Node 22) and npm.

```bash
npm ci          # install exact dependencies
npm run dev     # local dev server (Vite)
npm test        # Vitest: engine, XP, Boss, events, starter, schema, Monte Carlo pacing, auth and shipping guards
npm run typecheck
npm run build   # type-check, then build the static site into dist/
npm run preview # serve the production build locally
```

The production build is a plain static folder in `dist/` with no backend. Open it at the app's base path `/crevice-monster-nights/` (Vite's `base` is set for GitHub Pages project sites); when running `npm run preview` locally, visit `http://localhost:4173/crevice-monster-nights/`. Append `?seed=anything-safe` to start from a fixed corridor and dice stream, which is handy for screenshots and bug reports.

Deploying (only after approval): push to `main` and let `.github/workflows/deploy.yml` run `npm ci`, `npm test`, `npm run build`, then `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`. The intended public URL is `https://<owner>.github.io/crevice-monster-nights/`. No credentials or secrets are needed in the repository settings.

## 4. Architecture

Crevice Monster Nights is split into two worlds with a hard border between them: a deterministic rules engine that owns every number, and a thin "skin" layer where Pollinations supplies pictures and flavour text. The engine has no network, storage, AI or timing imports, and the AI-facing modules never import the engine (both directions are enforced in `tests/auth.test.ts`).

```
crevice-monster-nights/
├── index.html                  # app shell, official <polli-connect>, footer badge
├── public/                     # favicon, vendored badge, og-image.png
├── docs/                       # README screenshots (v0.2.0: corridor, encounter, event, ending)
├── src/
│   ├── config.ts               # every locked constant (rates, HP, XP, events, timing, models, cache key)
│   ├── rng.ts                  # seedrandom wrapper for reproducible runs
│   ├── engine/                 # hard-coded rules: trail, events, dice, battle, state
│   ├── data/                   # six specimens, three starters, five events, six habitat notes (facts.json)
│   ├── art/                    # six bespoke SVG silhouettes; gen.pollinations.ai client + cache
│   ├── ai/                     # prompts, schema validation, fallback and duplicate-name check
│   ├── auth/connect.ts         # bridges the official <polli-connect> element's key in memory
│   ├── skin.ts                 # per-specimen AI skin state, cooldowns and cache hydration
│   ├── ui/                     # lanes picker, HUD, battle sheet, event sheet, journal, dice animation, sound kit
│   ├── styles/                 # cyanotype/neon design tokens and mobile-first layout
│   └── main.ts                 # wiring and run orchestration
├── tests/                      # Vitest suites (engine, xp, boss, events, starter, schema, generate, skin, Monte Carlo, auth guards)
└── .github/workflows/deploy.yml
```

**Rules are hard-coded.** Every number that decides what happens lives in `src/config.ts` and is locked by tests: 3 lanes × 30 steps; terrain draw 28% pavement / 42% fringe / 30% water; per-terrain monster rates 14/19/17% (weighted mean 0.17) and event rates 14/12/20% (mean ≈0.15); pity after a monster drops the next step's monster rate to 15%; Fog Bank −10% floored at 5%; partner HP 26, wild HP 24, Boss HP 90; wild counter 1d6 + 1, Boss counter 1d6 + 4; strike 2d6 + attack bonus, weakness ×2, neutral ×1, Adrenaline ×2; win heal 8; XP +1 per hit / +8 per defeat / +2 per Flee / +2 Glimmer Find, 10 XP per level, cap Lv 9, +2 ATK or +4 HP per level; events Heal Spring +10 HP, Fog Bank −10%, Glimmer Find +2 XP. `GameState` is immutable — each action returns a new state plus an event for the UI — and the state machine throws if an action does not belong to the current phase (including `flee` on a Boss).

**AI has zero numeric authority.** Pollinations only ever returns a name, a blurb (60 characters or fewer) and a portrait image. Before any of it is shown, `src/ai/schema.ts` rejects anything containing digits, dates, place names, banned terms or non-English text, and `src/ai/fallback.ts` falls back to the hard-coded name and blurb (also on name collisions with another specimen). Image responses must be real raster images (`image/png`, `image/jpeg`, `image/webp`, `image/gif` or `image/avif`) under the size cap; JSON or HTML is rejected and never cached. AI output cannot touch HP, damage, dice, rates, events, XP or the Boss.

**Pacing regression.** `tests/montecarlo.test.ts` runs 50,000 simulated runs through the same decision policy (`tests/helpers/fastSim.ts`: random starter, random lane per step, always Attack, always +2 ATK) and checks the real state machine for parity on a sample of seeds. With the locked constants and the Boss element drawn at random per run (Boss HP 90), the mean is about 5.05 minutes (target 5.05) and P95 is about 5.60 minutes, well under the 9.50 ceiling; the average run takes 29.7 steps, 4.9 wild battles, 4.4 events and 14.6 rounds, reaches Lv 5.8 on average, starts the Boss in 98.5% of runs and clears it in about 37% (only 1 in 3 partners holds the ×2 weak point against a random Boss). Only the timing knob `SECONDS_PER_MOVE` was tuned (1.48 → 7.15) plus a 5 s per-event reading beat.

**Pacing model in brief.** Time per run is modelled as 5 s orientation + 7.15 s per step + 2.95 s per battle round + 3.45 s per wild battle and per Boss fight + 5 s per event. The constants live next to the locked rules in `src/config.ts`.

## 5. Pollinations, OAuth and key safety

Crevice Monster Nights uses Pollinations in two narrow, visitor-controlled ways:

- **Sign-in via the official `<polli-connect>` element.** `index.html` loads the pinned bundle `@pollinations/ui@0.1.0-alpha.20/dist/connect.js` from jsDelivr and mounts exactly one `<polli-connect budget="5" expiry="7" models="image,text" permissions="usage">`. There is no `app-key` and no other OAuth code in the project. The element runs Pollinations' own OAuth consent flow; the visitor key it obtains lives in `sessionStorage` under the element's own key, and `src/auth/connect.ts` only mirrors the current value in memory to hand it to the generation client. There is no key input box, no "paste your key" flow, and no prompt to enter one.
- **Generation only through `gen.pollinations.ai`, only after connecting.** The client in `src/art/generate.ts` calls `GET https://gen.pollinations.ai/image/{prompt}?model=tongyi-mai/z-image-turbo` and `POST https://gen.pollinations.ai/v1/chat/completions` with `openai/gpt-5.4-nano`. The key is sent only as `Authorization: Bearer <token>`; it never appears in a URL, query string, fragment, log line, error message or `localStorage`. (The legacy anonymous `image.pollinations.ai` endpoint is not used.) Both models were checked on 2027-01-01 with `GET https://gen.pollinations.ai/v1/models/<id>` and reported `paid_only: false`; re-check them at runtime before a submission if the catalogue may have changed.

Safety and cost behaviours built into the client and covered by tests:

- **Nothing is generated before connect.** With no key, the app makes zero generation requests and plays entirely on its SVG silhouettes and hard-coded text. No requests are made on page load, and there is no opening pre-fetch or queue.
- **On demand only.** Requests are kicked off for a specimen only when it appears in an encounter, at most one name/blurb request and one portrait request per specimen. A generated name or portrait is reused across repeated encounters in the session.
- **Images only in `localStorage`.** The cache uses keys beginning `crevice-monster-nights.img.v1.` and stores only base64 raster image data URLs. Names, blurbs, tokens and error payloads are never written. `tests/auth.test.ts` greps the source and built output to keep `localStorage` confined to the cache functions in `src/art/generate.ts` and `sessionStorage` confined to the official element.
- **Rate limits are honoured, not fought.** HTTP 402 and 429 read `Retry-After` (delta-seconds or HTTP-date, clamped; missing header defaults to 45 s) and start a shared cooldown across all portraits. Nothing auto-retries after a 402; the status line shows the remaining cooldown and portraits resume only on a later encounter after it expires. HTTP 401/403 marks generation as unauthorised and stops further requests until the connected key changes.
- **Failures stay contained.** 5xx and network errors are retried once; requests have a 60 s timeout; wrong content types (for example a JSON error served with HTTP 200) are rejected before the body is read and never cached; an oversized declared image is rejected unseen. Text responses must parse as JSON with a valid name and blurb, otherwise the hard-coded fallback is used without retrying.

To try the live path yourself, open the app, use the **Pollinations Connect** control in the header, and complete the consent flow. To play without any network at all, simply ignore it — or block third-party requests; the game remains fully playable.

## 6. License, acknowledgements and Pollen

Released under the [MIT License](LICENSE). Copyright (c) 2027 Crevice Monster Nights contributors.

- **Pollinations** provides the image and text models, the `<polli-connect>` OAuth element and the "Made with Pollinations" badge used here. Pollinations' services are subject to their own terms and availability; this project is not affiliated with or endorsed by them beyond that badge programme.
- **Pollen** is Pollinations' usage credit that meters model calls. Crevice Monster Nights is deliberately frugal with it: nothing runs before connect, nothing runs on page load, each specimen triggers at most one text and one image request per session, valid results are kept so repeated encounters do not generate again, and 402 rate-limit responses pause generation instead of burning retries. The connect element is mounted with `budget="5"`, `expiry="7"`, `models="image,text"` and `permissions="usage"`.
- **Fonts and assets.** All interface styling is local CSS; no font files are bundled. The badge image in `public/badge-made-with.svg` is vendored from the official Pollinations repository, and the footer loads the canonical copy from the same source.
- **Entertainment only.** Crevice Monster Nights is a toy. Its "habitat notes" are real, simple natural-history and urban-ecology facts chosen for curiosity, not a field guide for identification or safety decisions.
