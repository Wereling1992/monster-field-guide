# STATUS — Crevice Monster Nights

- Version: **0.2.0** (`package.json` + `package-lock.json`, `manifest` n/a; tag `v0.2.0` not yet created)
- Last update: 2027-01-02
- Phase: v0.2.0 (PLAN §20) implemented locally; round 1 FAIL fixed; Manager fix orders applied (Boss element random per run, Boss HP 90, README/STATUS refreshed); awaiting Reviewer round 3; **not pushed, not deployed, no APP-SUBMISSION issue**.
- App name: **Crevice Monster Nights** (English only, zero CJK in shipped files).

## v0.2.0 — three lanes · starter partner · turn-based battles · XP · events · Boss (2027-01-02)

### What changed

- **Engine (rewritten):** `src/engine/trail.ts` (3 lanes × 30 steps, terrain + pre-rolled content uniforms, per-terrain rates, pity, Fog Bank), `src/engine/events.ts` (terrain-weighted event pick), `src/engine/battle.ts` (2d6 strike, weakness ×2 / neutral ×1, Adrenaline ×2, counter 1d6 + bonus, XP curve), `src/engine/state.ts` (full state machine: `newGame`, `newGameWithRng`, `lanePreviews`, `advance`, `attack`, `flee`, `chooseLevelUp`, Boss trigger, `defeatedIds` journal, phase guards). Removed `map.ts`, `encounter.ts`, `capture.ts`, `win.ts` and `src/ui/map.ts`; `dice.ts` trimmed to d6 helpers.
- **Locked numbers (`src/config.ts`):** `MAX_STEPS 30`, terrain 0.28/0.42/0.30, monster rates 0.14/0.19/0.17 (weighted 0.17), event rates 0.14/0.12/0.20 (mean ≈0.15), pity drop 0.15 → floor 0.15, Fog Bank −0.10 → floor 0.05; `PARTNER_HP 26`, `WILD_HP 24`, `BOSS_HP 90`, wild counter 1d6+1, Boss counter 1d6+4, win heal 8; `XP_PER_HIT 1`, `XP_ON_DEFEAT 8`, `XP_ON_FLEE 2`, `GLIMMER_FIND_XP 2`, `XP_PER_LEVEL 10`, `MAX_LEVEL 9`, `ATTACK_PER_LEVEL 2`, `HP_PER_LEVEL 4`; events `HEAL_SPRING_HEAL 10`, `ADRENALINE_MULTIPLIER 2`; timing `SECONDS_PER_MOVE 7.15` (was 1.48), `SECONDS_PER_EVENT 5.0` added, others unchanged.
- **Data:** `src/data/monsters.ts` gains `STARTERS`, `starterById`, `bossForElement` (Boss = the last creature of the drawn element); new `src/data/events.ts` with the five hard-coded events (Heal Spring, Adrenaline Surge, Fog Bank, Echo Chamber, Glimmer Find).
- **UI:** new `src/ui/lanes.ts` (three lane cards + Echo reveal), `src/ui/event.ts` (event sheet + level-up +2 ATK / +4 HP), rewritten `src/ui/battle.ts` (turn-based, dual HP bars, Attack + Flee for wild, **Attack only for the Boss** — no Flee button), `src/ui/hud.ts` (partner HP/level/XP/ATK, steps, journal count, journal link), `src/ui/record.ts` (journal cards + `JournalView`), `src/main.ts` (starter selection, lane flow, level-up/event/battle orchestration, ending overlay for win and bump-wall), `src/styles/app.css` (new lane/partner/event/journal/starter/end-record styles appended).
- **Boss rule (Eric 2027-01-02):** Boss cannot be fled — `flee()` throws on a Boss encounter; `BOSS_MAX_FLEES` and its test/PLAN wording are obsolete. `EndReason` is `"boss-defeated" | "partner-ko"`.
- **Boss element (Eric 2027-01-02 ruling: random per run):** `newGameWithRng` draws one uniform from the seeded RNG after the corridor (`randInt(rng, 3)`) and stores it as `GameState.bossElement`; the Boss is `bossForElement(bossElement)` and is independent of the starter. Weakness follows the normal wheel: `weak = beats(partner.element, boss.element)` — the partner's strike is ×2 only when its element beats the Boss's and ×1 otherwise. `tests/helpers/fastSim.ts` makes the same single draw in the same position, so parity holds. `boss.test.ts` / `starter.test.ts` / `montecarlo.test.ts` now assert random element + wheel-resolved weakness across the full 3×3 matrix.
- **Tuning:** `WILD_HP` a 20–28 sweep showed the pacing is dominated by the timing model, so per §20.7 only the timing knob was moved: `SECONDS_PER_MOVE` 1.48 → 7.15 plus a 5 s per-event beat. After the random-Boss ruling, Eric approved **`BOSS_HP` 100 → 90** (of the 90–120 band) so the clear rate recovers from 29.5% to 37.1%; no dice structure, weakness multiplier or rate was changed.
- **Bug fix (found while capturing v0.2.0 screenshots in headless Chrome):** `openBattle()` called `setInteractive(true)`, which set `main.ts`'s `busy` flag right before the sheet opened; `onAttack()` starts with `if (busy) return`, so the first (and every subsequent) ATTACK tap on a newly opened wild or Boss battle was swallowed and the real browser game soft-locked in battle. Fixed by clearing the lane-step busy flag when the battle sheet takes over (`setInteractive(false)` in `openBattle`); regression test added in `tests/ui-smoke.test.ts` (seed `shot-0`, step into the wild encounter, tap ATTACK, battle hint updates). Full runs now complete through the real UI (30 steps, Boss, ending) with zero console errors.
- **Screenshots / OG image (v0.2.0, re-shot 2027-01-02 with Eric's approval):** `docs/screenshot-mobile.png` (three-lane corridor + partner HUD, 780×1688, seed `shot-0`, Tide starter), `docs/screenshot-encounter.png` (wild Kerb Golem sheet with Attack/Flee and WEAK POINT ×2, 780×1688, seed `shot-8`), new `docs/screenshot-event.png` (Fog Bank event sheet, 780×1688, seed `shot-0`), `docs/screenshot-complete.png` (winning ending overlay, 780×1688, seed `shot-8`), and `public/og-image.png` (desktop 1440×810 Boss encounter, seed `shot-8`) — all real headless Chrome gameplay against `vite preview` of `dist/`, no 8×6 grid left; README table/alt text/architecture comment updated and the pending note removed.
- **Hygiene sweep:** removed the last capture-era leftovers — `"capture"` sfx, `d20Html` and the `"d20"` branch of `animateDice` (now d6-only), and the dead `.is-captured` / `.stamp*` / `.is-escaped` / `.die--d20` CSS blocks and `art-escape` keyframes.
- **Metadata/docs:** `package.json` / `package-lock.json` 0.1.2 → 0.2.0 (+ description updated); `index.html` English meta/footer + `v0.2.0`; `README.md` rewritten for v0.2.0 (three lanes, starter partner, events, journal, Boss, no capture/collect wording); screenshots + og-image re-shot against v0.2.0 (see the Screenshots / OG image entry above); `STATUS.md` (this section). `PLAN.md` untouched by Coder; `REVIEW.md` is Reviewer's.

### Tests (PLAN §20.8, full scope)

- Rewrote `tests/engine.test.ts` (corridor, content roll, pity, starters, turn-based wild battle, win/lose, level curve) and `tests/montecarlo.test.ts` (50k pacing, fast-sim parity on 60 seeds, deterministic re-runs); rewrote `tests/helpers/fastSim.ts` to mirror the new engine; added `tests/helpers/fixtures.ts`.
- New: `tests/xp.test.ts` (12), `tests/boss.test.ts` (15 — trigger, random Boss element reproducible by seed, full starter × Boss-element matrix, wheel-resolved weakness 3 weak / 6 neutral, no Flee, Boss numbers), `tests/events.test.ts` (14), `tests/starter.test.ts` (8), `tests/ui-smoke.test.ts` (8 — sheets render Attack/Flee for wild, no Flee for Boss, event sheets, HUD, lanes, journal, boot smoke, and the real-flow first-ATTACK regression after stepping into an encounter).
- `tests/capture.test.ts` was already removed with the capture mechanic; `schema`/`generate`/`skin` keep passing untouched.
- `tests/auth.test.ts`: image-client config import is now an explicit allow-list; AI prompt deny-list extended to the new rule knobs (`WILD_HP`, `PARTNER_HP`, `BOSS_HP`, `XP_*`, `ATTACK_PER_LEVEL`, `HP_PER_LEVEL`, `*_RATE`, event values).

### Verification evidence (v0.2.0)

- `npx tsc --noEmit`: clean (exit 0).
- `npm test`: **11 files / 182 tests passed** — engine 27, xp 12, boss 15, events 14, starter 8, montecarlo 14, ui-smoke 8 (incl. the first-ATTACK-after-encounter regression), auth 23, generate 26, schema 17, skin 18.
- `npm run build`: green; `dist/assets/index-*.js` 87.57 kB (gzip 26.51 kB), CSS 53.74 kB (gzip 11.86 kB); `dist/og-image.png` present (1440×810 v0.2.0 Boss desktop capture).
- Monte Carlo 50k runs (`tests/montecarlo.test.ts`, prefix `np-mc`, random Boss element, Boss HP 90): mean **5.0468 min** (target 5.05 ± 0.1), p50 5.089, p75 5.298, p90 5.484, p95 **5.6017 min** (≤ 9.50); avg steps 29.69, wild battles 4.90, rounds 14.61, events 4.42, level 5.80, XP 52.4, clicks 60.5; Boss reached 98.5%, cleared **37.1%** (up from 29.5% at Boss HP 100; only 1/3 of partners hold the ×2 weak point against a random Boss); guard hits 0.
- Fast-sim parity: 60 seeds match the real state machine on outcome, end reason, steps, battles, rounds, events, XP, level, attack bonus, journal count and clicks.
- Knob sensitivity probe (20k runs each, not locked in tests): with the random Boss, Boss HP 80/90/100/110/120 → win 0.477/0.376/0.298/0.256/0.217 (mean 5.04–5.06, P95 5.59–5.61 throughout); partner HP 26/32/36 → win 0.298/0.437/0.541. Eric picked Boss HP 90.

### Not done / open

- No real-device/Safari visual check of the new lane/partner/event/journal UI (jsdom smoke tests + headless Chrome captures only; the v0.2.0 screenshots were taken in headless Chrome); `.battle-actions:has(.ghost-btn)` degrades to a single column on older browsers.
- Live Pollinations generation still not exercised end-to-end with a real connected key (unchanged from v0.1.2; covered by injected-fetch tests + offline path).
- No commit, push, tag or deployment; zero version tag `v0.2.0` created.

## v0.1.2 — earlier release (historical)


## Done

- 2027-01-01 rename (v0.1.2): unified brand and repo slug — app name and package changed from Nightpocket / `monster-field-guide` to **Crevice Monster Nights** / `crevice-monster-nights`; `base` switched to `"/crevice-monster-nights/"`; image cache key prefix updated to `crevice-monster-nights.img.v1.`. Screenshot recapture: `public/og-image.png` (1440×810) and `docs/` three images (780×1688) re-shot against the v0.1.2 build from real headless Chrome gameplay (mobile `?seed=mobile-check-1`, desktop `?seed=desktop-check-1`); all show the Crevice Monster Nights name, including the win-overlay wordmark and the capture stamp.

- Vite 7 + vanilla TypeScript + Vitest 3 (jsdom) + `seedrandom`; `base: "/crevice-monster-nights/"`.
- Locked L1 rules in `src/config.ts`; engine in `src/engine/` (map, dice, encounter, battle, capture, win, state): 8×6 = 48 tiles with exactly 20 fringe / 14 pavement / 14 water; d6 move with bounce; encounter check only on landing on fringe grass, exact 40% (`d6 1–2`, `3 → d10 ≤ 4`); HP 36; stance drawn once per encounter and locked; weakness ×2 / neutral ×1 only (no halving); capture `d20 + captured >= 15` once, failure = immediate escape; duplicates count for bonus/dice but win needs 3 distinct elements; 2d6 → 4d6 cap; immutable state with phase guards.
- Data: six specimens (3 elements × 2) with hard-coded names/blurbs/seeds and one hard-coded English real-world field note each (`src/data/facts.json`), shown passively on filed cards only.
- AI boundary: prompts (`src/ai/prompt.ts`), schema gate (`src/ai/schema.ts`: ≤60-char blurb, no digits/dates/place names/banned terms/non-English, name shape), fallback + duplicate-name check (`src/ai/fallback.ts`). Engine has no AI/art/auth/skin/fetch/storage imports; AI modules never import the engine (enforced by `tests/auth.test.ts`).
- Generation client (`src/art/generate.ts`): `gen.pollinations.ai` only, `GET /image/{prompt}?model=tongyi-mai/z-image-turbo` and `POST /v1/chat/completions` with `openai/gpt-5.4-nano`; key only in `Authorization: Bearer`; no request without key; 402/429 `Retry-After` cooldown (delta-seconds + HTTP-date, default 45 s, no auto-retry); 401/403 auth block until key changes; 5xx/network retry once; 60 s timeout; raster-only content-type guard; JSON/HTML/oversize never cached; `localStorage` only under `crevice-monster-nights.img.v1.<monsterId>` holding base64 raster image data URLs.
- Auth bridge (`src/auth/connect.ts`): one official `<polli-connect budget="5" expiry="7" models="image,text" permissions="usage">` (no `app-key`), pinned `@pollinations/ui@0.1.0-alpha.20/dist/connect.js` with `defer`; key mirrored in memory only; no key input, no prompt/alert/confirm, no cookies/hash/history.
- Skin orchestration (`src/skin.ts`): zero requests before connect; on-demand only at encounter; one text + one portrait request per specimen; shared cooldown; error/retry state; cache hydration.
- Art/UI: six bespoke inline SVG cyanotype silhouettes (`src/art/silhouettes.ts`); mobile-first layout (fixed explore dock in thumb zone), desktop 2-column grid with right-side battle drawer, landscape phone layout, `prefers-reduced-motion`, synthesised Web Audio (no assets), keyboard shortcuts, aria-live announcements, 44 px touch targets; `--polli-hue: 202` theme hook so the official connect pill matches the cyan palette.
- Assets/docs: `index.html` (meta/OG, favicon, badge in footer linking to `https://pollinations.ai/?ref=badge`), `public/favicon.svg`, `public/badge-made-with.svg` (vendored official), `public/og-image.png` (1440×810, real capture of desktop encounter), `docs/screenshot-mobile.png`, `docs/screenshot-encounter.png`, `docs/screenshot-complete.png`; `README.md` (six English sections), MIT `LICENSE`, `.github/workflows/deploy.yml` (checkout → setup-node 22 → `npm ci` → `npm test` → `npm run build` → configure-pages → upload-pages-artifact → deploy-pages).
- Version/tag: `0.1.1` in `package.json` (S1 wording fix); local git commit + tag `v0.1.0` from the earlier release (no tag for 0.1.1 yet, no remote, no push).

## Bugs found & fixed during verification

- Failed capture left the battle sheet stuck on "CASTING": `onBattleSettled` was guarded by `main.ts`'s `busy` flag, which is still held while `playCapture` calls it. Removed that guard; failure now closes the sheet and returns to explore (verified in browser runs: 2 escapes per run, run reaches win).
- Mobile 390 px: the official connect pill and sound toggle overlapped the brand. Below 720 px the topbar now wraps to two rows; topbar is non-sticky on phones. Connect button and footer badge link raised to 44 px touch height.
- Stamp overlapped the blurb on small screens: reduced stamp size/rotation so it sits inside the art plate.
- `parseRetryAfter` treated bare junk like `"-5"` as a date; non-letter values now fall back to the 45 s default.
- Image cache/guard now accepts raster MIME types only (no SVG/XML); `isImageDataUrl` shared by client and skin store.

## Verification evidence

- `npx tsc --noEmit`: clean.
- `npm test`: **6 files / 126 tests passed** — `tests/engine.test.ts` (34), `tests/schema.test.ts` (17), `tests/generate.test.ts` (26), `tests/skin.test.ts` (18), `tests/montecarlo.test.ts` (8), `tests/auth.test.ts` (23).
- Monte Carlo (50,000 runs each, only HP changed):
  - HP 34: mean 4.9368 min, P95 9.229 min
  - HP 36 (locked): mean 5.0484 min, P95 9.4575 min, avg moves 81.07, battles 13.37, rounds 44.67, captures 5.497, guardHits 0
  - HP 38: mean 5.1506 min, P95 9.6325 min
  - Fast-sim parity vs real engine on 60 seeds: identical moves/battles/rounds/captures/escapes/clicks.
- `npm run build`: green; `dist/` has no `sk_` literal; assets under `/crevice-monster-nights/`; OG image referenced; `dist/og-image.png` present.
- Browser checks (Chrome headless via temporary `playwright-core` outside the repo, against `vite preview` of `dist/`):
  - 390×844 mobile (`?seed=mobile-check-1`): full run to win — 21 rolls, 5 battles, 17 strikes, 5 capture attempts, 2 escapes, 3 records; 0 console/page errors; 0 horizontal overflow; 0 touch targets under 44 px; restart resets to turn 0 and empty records.
  - 1440×810 desktop (`?seed=desktop-check-1`): full run to win (39 rolls, 4 battles, 3 records); 0 errors; 0 overflow.
  - 844×390 landscape: full run to win; 0 errors; 0 overflow.
  - Offline (all non-localhost requests aborted): full run to win; only the two expected external resource-load failures in console; zero generation requests.
  - `prefers-reduced-motion: reduce`: full run to win; animations/transitions neutralised.
  - 320×568: no overflow.
  - Network log across all runs: zero requests to `gen.pollinations.ai` or `image.pollinations.ai`; after full runs `localStorage` has no keys (no key connected). Only external hosts contacted: `cdn.jsdelivr.net` (official connect bundle/styles/font) and `raw.githubusercontent.com` (badge image).
  - No requests were made before connect on page load; generation was never triggered because no key was connected.

## Not done / gaps / risks

- **Live Pollinations generation was not exercised end-to-end with a real connected key** (no `sk_` account/session available here). Covered by injected-fetch unit tests (`tests/generate.test.ts`, `tests/skin.test.ts`) and by the offline path in the browser. A manual pass with "Pollinations Connect" on a real session is still needed before submission.
- Model availability was re-checked on 2027-01-01 (`GET https://gen.pollinations.ai/v1/models/<id>` → `paid_only:false` for `tongyi-mai/z-image-turbo` and `openai/gpt-5.4-nano`); re-check at runtime before submission if the catalog may have changed.
- Real Safari/iPhone hardware check not performed (Chrome mobile emulation only); iOS audio unlock and `100dvh` behaviour should be eyeballed once on a real phone.
- `<polli-connect>` itself was loaded from the real CDN and rendered (button visible, consent flow not completed). OAuth consent completion was not tested.
- `git push`, GitHub Pages deployment, and APP-SUBMISSION issue are intentionally not done (awaiting Eric's approval).
- `PLAN.md` left untouched; no `REVIEW.md` created (Reviewer's job).
