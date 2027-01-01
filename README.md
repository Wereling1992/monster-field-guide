# Crevice Monster Nights

**A five-minute, one-tap urban crevice field survey: roll a die through neon-lit city in-between places, out-roll the creatures hiding in the fringe grass, and file a cyanotype specimen card — with every rule hard-coded and Pollinations painting only the skins.**

[![Made with Pollinations](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/)

![Crevice Monster Nights — a specimen encounter on the survey grid, with a locked elemental stance and a cyanotype field plate](public/og-image.png)

## 1. What Crevice Monster Nights is

Crevice Monster Nights is a small, mobile-first browser game about a night survey of the city's overlooked edges: wet kerbs, drain mouths, mossy seams and the glow that gathers where nobody is looking. It runs entirely in the browser as a static site. Start a survey, roll a die to move across an 8 × 6 block of pavement, fringe grass and standwater, and when something stirs in the fringe grass, wear it down and make your single capture roll. File three specimens of three different elements and the survey is complete.

- **Platform:** static web app (Vite + vanilla TypeScript), works on phones, tablets and desktop, portrait or landscape.
- **Tone:** cyanotype field marks, coordinate fixes, neon reflections, quiet urban naturalism.
- **Length:** one survey averages about five minutes (see the pacing regression in section 4).
- **Language:** English only.
- **Status:** version `0.1.2`. A GitHub Pages workflow is included, but deployment is a separate, explicitly approved step.

## 2. How to play

1. **Choose a heading** (N, E, S or W — the compass buttons, arrow keys or W A S D) and tap **ROLL**. A single d6 moves you that many tiles; hitting an edge bounces you back along the same heading. Every landing is recorded in the log and on the grid.
2. **Fringe grass is where things stir.** Only when you *land* on one of the 20 fringe-grass tiles (42% of the 48 tiles) does the game make an encounter check. A d6 check triggers an encounter 40% of the time: rolling 1–2 means something stirs, rolling 3 is resolved by an edge d10 (4 or less stirs), and 4–6 means the night stays quiet. Pavement and standwater never trigger a check.
3. **Encounter.** A specimen appears with its element, HP (always 36), and your **locked stance** for this encounter. Your stance is drawn at random when the encounter begins and cannot be switched. If your stance beats the specimen's element on the wheel **Tide > Strata > Sporelume > Tide**, every strike deals double damage (×2). Otherwise it is neutral (×1). There is no resistance and no halving — the only multipliers in the game are ×2 and ×1.
4. **Strike until HP reaches 0.** Each tap rolls your dice pool: 2d6 at the start, plus 1d6 for every specimen already captured, capped at 4d6. The specimen never strikes back.
5. **One capture roll.** When the specimen's HP hits 0, tap once more to cast the capture: roll a d20 and add the number of specimens already on record. If the total is 15 or more, the specimen is filed. If not, it escapes immediately and cannot be re-rolled in that encounter — keep exploring and you may meet the same specimen again later.
6. **Win condition.** The survey is complete when the record holds three specimens with three distinct elements. Duplicates are allowed and still count toward your capture bonus and dice pool, but they do not replace a missing element. A finished survey can be restarted with one tap.
7. **Specimen records.** Each filed card shows the creature's name, a one-line blurb, the tile where it was sighted, the move/round/turn it was filed, and one hard-coded real-world habitat note about its urban habitat (mosses, lichens, glowing fungi, drain water). The habitat note is passive: it appears on the card after capture and is never a quiz or a separate lesson page.
8. **AI skins are optional.** Without connecting Pollinations, every specimen uses its hand-drawn SVG silhouette, hard-coded name and hard-coded blurb. Connecting lets Pollinations paint a portrait and suggest a name and blurb; invalid suggestions silently fall back to the hard-coded text.

| Survey grid at the start | Specimen encounter | Survey complete |
| --- | --- | --- |
| ![Crevice Monster Nights start screen](docs/screenshot-mobile.png) | ![Crevice Monster Nights encounter sheet](docs/screenshot-encounter.png) | ![Crevice Monster Nights completion overlay with three filed specimen cards](docs/screenshot-complete.png) |

Keyboard shortcuts: arrow keys or W A S D choose a heading; Space or Enter rolls while no button has focus. The sound toggle in the header mutes the synthesised Web Audio effects (no audio files are loaded). `prefers-reduced-motion` removes scan lines, spores, dice flicker and slide transitions while keeping the same feedback.

## 3. Quick start

Requirements: Node.js 20 or newer (CI uses Node 22) and npm.

```bash
npm ci          # install exact dependencies
npm run dev     # local dev server (Vite)
npm test        # Vitest: engine, schema, Monte Carlo pacing, auth and shipping guards
npm run typecheck
npm run build   # type-check, then build the static site into dist/
npm run preview # serve the production build locally
```

The production build is a plain static folder in `dist/` with no backend. Open it at the app's base path `/crevice-monster-nights/` (Vite's `base` is set for GitHub Pages project sites); when running `npm run preview` locally, visit `http://localhost:4173/crevice-monster-nights/`. Append `?seed=anything-safe` to start from a fixed map and dice stream, which is handy for screenshots and bug reports.

Deploying (only after approval): push to `main` and let `.github/workflows/deploy.yml` run `npm ci`, `npm test`, `npm run build`, then `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`. The intended public URL is `https://<owner>.github.io/crevice-monster-nights/`. No credentials or secrets are needed in the repository settings.

## 4. Architecture

Crevice Monster Nights is split into two worlds with a hard border between them: a deterministic rules engine that owns every number, and a thin "skin" layer where Pollinations supplies pictures and flavour text. The engine has no network, storage, AI or timing imports, and the AI-facing modules never import the engine (both directions are enforced in `tests/auth.test.ts`).

```
crevice-monster-nights/
├── index.html                  # app shell, official <polli-connect>, footer badge
├── public/                     # favicon, vendored badge, og-image.png
├── docs/                       # README screenshots
├── src/
│   ├── config.ts               # every L1 constant (HP 36, DC 15, dice, 40%, models, cache key)
│   ├── rng.ts                  # seedrandom wrapper for reproducible runs
│   ├── engine/                 # hard-coded rules: map, dice, encounter, battle, capture, win, state
│   ├── data/                   # six specimens + six hard-coded habitat notes (facts.json)
│   ├── art/                    # six bespoke SVG silhouettes; gen.pollinations.ai client + cache
│   ├── ai/                     # prompts, schema validation, fallback and duplicate-name check
│   ├── auth/connect.ts         # bridges the official <polli-connect> element's key in memory
│   ├── skin.ts                 # per-specimen AI skin state, cooldowns and cache hydration
│   ├── ui/                     # map, HUD, battle sheet, records, dice animation, sound kit
│   ├── styles/                 # cyanotype/neon design tokens and mobile-first layout
│   └── main.ts                 # wiring and turn orchestration
├── tests/                      # Vitest suites (engine, schema, generate, skin, Monte Carlo, auth guards)
└── .github/workflows/deploy.yml
```

**Rules are hard-coded.** Every number that decides what happens lives in `src/config.ts` and is checked in `tests/engine.test.ts`: 8 × 6 = 48 tiles with exactly 20 fringe grass, 14 pavement and 14 standwater; a d6 move with bounce; the 40% encounter check modelled exactly as `2/6 + (1/6)(4/10)`; HP 36; capture DC 15 (`d20 + captured >= 15`); dice from 2d6 to a 4d6 cap; weakness ×2 with neutral ×1 and no resistance; and a win only for three distinct elements. `GameState` is immutable — each action returns a new state plus an event for the UI — and the state machine throws if an action does not belong to the current phase.

**AI has zero numeric authority.** Pollinations only ever returns a name, a blurb (60 characters or fewer) and a portrait image. Before any of it is shown, `src/ai/schema.ts` rejects anything containing digits, dates, place names, banned terms or non-English text, and `src/ai/fallback.ts` falls back to the hard-coded name and blurb (also on name collisions with another specimen). Image responses must be real raster images (`image/png`, `image/jpeg`, `image/webp`, `image/gif` or `image/avif`) under the size cap; JSON or HTML is rejected and never cached. AI output cannot touch HP, damage, dice, DC, the map or the win condition.

**Pacing regression.** `tests/montecarlo.test.ts` runs 50,000 simulated surveys through the same decision policy (`tests/helpers/fastSim.ts`) and checks the real state machine for parity on a sample of seeds. At HP 36 the mean is about 5.05 minutes and P95 is about 9.46 minutes, under the 9.50 ceiling. Only the HP knob (34 / 36 / 38) is varied to show the curve responds as expected; DC, encounter chance, dice and multipliers are asserted untouched.

**Pacing model in brief.** Time per survey is modelled as 5 s orientation + 1.48 s per move + 2.95 s per battle round + 3.45 s per encounter. With 50k runs at HP 36 that gives roughly 81 moves, 13.4 encounters, 44.7 rounds and a mean near 5.05 minutes. The constants live next to the locked rules in `src/config.ts`.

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
