# STATUS — Crevice Monster Nights

- Version: **0.1.2** (`package.json`; earlier local tag `v0.1.0`, no tag for 0.1.1 or 0.1.2 yet)
- Last update: 2027-01-01
- Phase: implementation complete locally, **not pushed, not deployed, no APP-SUBMISSION issue** (awaiting Eric approval / Reviewer).
- App name: **Crevice Monster Nights** (English only, zero CJK in shipped files).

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
