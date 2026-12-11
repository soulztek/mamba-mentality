# Mamba Mentality

A simple, standalone basketball practice website/PWA. Clean blue and white look (cool off-white background, dark slate text, royal blue primary buttons and active tab, blue highlights and checks, deep blue hero cards), laid out in the minimal card style of Golf Speed Plan. No golf photos, logos, or private data copied.

### Logo and icons

The mark is an **original** angular, faceted white and pale-blue "M" on royal blue, drawn in `src/logo.ts` (it is not derived from any brand logo). `npm run icons` (`scripts/make-icons.mjs`, needs Google Chrome) regenerates `public/icons/mark.svg`, `mark-white.svg`, `icon-192.png`, `icon-512.png`, `maskable-512.png` (mark inside the 80% safe zone) and `apple-touch-icon.png`. The header and opening page draw the same mark inline (`src/Logo.tsx`).

Palette: royal blue `#1D4ED8` (primary buttons, active tab, checks, links; 6.7:1 on white, AA), deep blue `#1E3A8A` (hero/quote cards, selected-day ring), brighter blue `#2563EB` (hero glow), light blue tints `#EFF6FF` and `#DBEAFE` (badges, highlights, selected states), page `#F6F8FC`, white cards, dark slate text `#0F172A`, gray text `#5B5B56`. Logo: white/pale-blue facets on `#1D4ED8`.

## Workout log, calendar and weekly goal

- **Auto-logging.** A day counts for a player when they check at least one box in Fundamentals, 45-Min Scorer, Dribbling or Stretching. Unchecking every box in a tab (or "Clear today's checks") removes that tab from the day. Dates are the phone's **local** calendar day. Assessments are not a goal tab, but days with a saved assessment show on the calendar (hollow dot), read from the existing assessment log.
- **Where it lives.** The **Log** tab (sixth tab; the tabs are a tidy 3 x 2 grid) has the weekly goal card, a Monday-first month calendar with previous/next month, and a day detail card. The opening page also shows the last player's week card above "Who's training?".
- **Weekly goal.** The week runs Monday to Sunday. Default: each of the four tabs once a week. Progress per tab (for example 1/1 with a check), an overall ring, a calm "Week goal hit" when done, and a "weeks in a row" streak once it reaches two. Unmet tabs are never shown in red and missed days are never listed. Parents change targets (0 to 7 days per tab, 0 leaves a tab out) under **Manage players & logs, Goal**. If a Parent PIN is set, it is asked first.
- **Storage (localStorage, per player, no network).** `mamba-activity-v1::<playerId>` is `{version, backfilled, days: {"YYYY-MM-DD": ["fundamentals", "dribbling", ...]}}`. `mamba-goals-v1::<playerId>` is `{version, targets: {fundamentals, scorer, dribbling, stretching}}`. The first time a player's log is read, it is backfilled once from the existing dated data (the one-day checklists and the first single-player app's sessions); the old keys are never changed.
- **Export / import.** Each player's JSON export now carries `activity` and `goals` (still no PIN data). Importing merges workout days into a player with the same name (their own goals stay); new players get both. Older export files without these still import.

## Two workouts, five makes, checkboxes

A simple switch at the top chooses the workout. Each workout has its own checklist, saved separately on this device. No counters, live timers, goals form, accounts, or settings maze. Comfortable range, rest and water whenever needed. You can stop without completing the checklist.

### Workout 1: Fundamentals

- Gentle 4½-minute warm-up, with one completion checkbox.
- Form ladder: **5 total makes** (not consecutive) at 2, 4, 6, 8, 10, and 12 feet, then the court’s marked free throw line. One checkbox per spot.
- Crossover, double crossover, and in-and-out into layups: **5 each side**, right-hand/right-side and left-hand/left-side defaults.
- The same three moves into pull-ups: **5 each direction**, with the normal shooting and guide hand.
- **20 checkboxes total.**

### Workout 2: 45-Min Scorer

A timed 45-minute scoring plan. Minutes are shown on each block; there is no countdown clock.

- Warm-up, 5 min: close form shots (**Make 5**) and stationary ball handling.
- Catch & shoot, 10 min: spot-ups from the left corner, left wing, top, right wing, and right corner (**Make 5** each). Shot-ready hands; 1-2 step or hop footwork.
- Catch & drive, 8 min: rip-through to a one-dribble layup, and shot fake then drive, **both sides**.
- 3 attacking handles, 8 min: hard crossover, between the legs, and in-and-out, each finishing at the rim, **both hands**.
- 3 pull-up jumpers, 10 min: one-dribble pull-up, crossover pull-up, and hesitation pull-up, **both directions**. No step-back required.
- Free throws, 4 min: **Make 5**.
- **24 checkboxes total** (23 Make-5 tasks plus stationary handles).

Crossover and in-and-out cards reuse the existing demonstrations and user-selected Instagram links. Between-the-legs, hesitation, catch-and-drive, and catch-and-shoot tasks use short tips only; no invented videos or links.

Checks are saved only on this device/browser. They reset for a new local calendar day (on reload, focus, or a ten-second check). “Clear today’s checks” needs confirmation and clears only the workout you are viewing. The selected workout is remembered on this device. No cloud storage, accounts, emails, DOB, locations, analytics, or third-party embeds. Normal website requests still reach the static hosting provider. Clearing site data removes saved checks. Shared-device users can see them.

Storage keys: `jayce-champion-checklist-v1` (Fundamentals), `jayce-champion-scorer-checklist-v1` (45-Min Scorer), and `jayce-champion-ui` (selected workout). One-time migration reads the previous local app’s `jayce-champion-v1` only for Fundamentals, and only if its session date is today: old counters ≥5 become checked; all five warm-up movements must have been completed. Old storage is left intact. Corrupt checklist storage is left untouched and a warning is shown; confirmed clearing can recover a fresh checklist.

## Assessments tab (shots & speed)

A third tab, **Assessments**, logs dated shooting and sprint check-ins. Everything stays in `localStorage` (`jayce-champion-tracker-v1`), separate from the workout checklists. No accounts, analytics or network calls.

- **Date** (defaults to today, editable; no future dates).
- **11 spots, each 0–10 and optional:** left corner 3, right corner 3, free throw line, left elbow, right elbow, top of the key, left mid-range corner, right mid-range corner, layup right, layup left, middle floater. Type a number (clamped to whole 0–10) or use the – / + steppers.
- **2 sprint times in seconds, optional:** full court and suicide (positive numbers, up to 999, two decimals).
- **Stopwatch:** Start / Stop (resumes) / Reset, based on elapsed `performance.now()` math so throttled timers stay accurate. After stopping, “Use for Full Court” or “Use for Suicide” fills the field with one-decimal seconds. Manual typing still works.
- **Personal bests** once something is saved: best day % (needs 3+ spots), best single spot, fastest full court, fastest suicide.
- **Calendar:** monthly view, dots on days with entries; tap a day to open its entries or start logging for that date.
- **Compare:** pick any two saved practices (defaults to the two most recent). Every spot shows `6/10 → 8/10 (+2)`, total made and percentage, and sprint times such as `34.2s → 31.8s (−2.4s faster)`.
- **History:** newest first, with total (`74 / 110 (67%)`), sprint times, an expandable 11-spot breakdown, Edit and Delete (with confirmation).

## User-selected real-person crossover

Crossover cards now share the user's supplied real-person clip: the first **0–3 seconds**, right-to-left crossover into a drive, at native **480×270**. The 3-second GIF has 45 frames (15 fps), a static poster, and unchanged full framing: BallerBootCamp.com, makeagif.com, and shirt marks remain. No crop, mirroring, watermark removal, or synthesized motion. The private upload stays outside the repo; only the selected derivatives are published.

The caption explicitly says **“Crossover move only (right to left); practice the layup/pull-up separately. Practice both directions.”** The same move example supports all crossover practice cards; it does not falsely depict both directions or either finish. Source credit is visible beside the demonstration. The supplied source was reviewed separately by the parent's video reviewer; this executor inspected only metadata/static frames.

To recreate from the approved source kept outside the repository: `python3 scripts/convert-real-crossover.py /path/to/approved-source.mp4` (ffmpeg, ffprobe, Pillow required). `scripts/real-crossover-validation.json` records the derived media checks.

## User-linked double-crossover example

Double-crossover demo sections include a normal outbound link to the user's selected Instagram reel, **“How to Master the Double Cross 🎒😎”**: https://www.instagram.com/reel/DXDm3MgDchR/. This exact source URL was recovered from the public Google share redirect's `imgrefurl` and its public title checked. No video was downloaded, embedded, or represented as watched/technique-verified. The user also supplied crossover https://www.instagram.com/reel/DfXl-WPxtbo/ and in-and-out https://www.instagram.com/reel/DffZtFzRdxu/ source links; these appear only in their matching move’s collapsed demo sections. Their tracking query parameters are omitted while preserving the exact reel identity. The uploaded crossover GIF remains available alongside its source link. All three links need internet, may require login, and do not imply that a layup or pull-up finish is shown or independently verified. It may require an Instagram login. Links use noopener/noreferrer and no-referrer; no Instagram assets or trackers load inside this app.

## Original animated demonstrations

**18 retained diagram GIFs and 18 static posters** (crossover diagrams are superseded in the UI by the real clip): five warm-up movements, one form shot, and six move/ending combinations with separate right/left versions. The diagrams are original programmatic stick-figure/court illustrations, not filmed coaching footage. Every file is 480×360, loops for 4.8 seconds, and includes three phase labels. Identical consecutive frames are coalesced; the source is sampled at 12.5 fps. Labels explain attack side, starting hand, the ball-hand path, and the finish.

Each “Show demo & tips” section is collapsed initially. Images use static PNG posters and lazy loading. Animation starts only after **Play diagram** and **Pause diagram** restores the poster. Nothing autoplays, including when reduced motion is requested. Switching the OS to reduced motion pauses an already playing diagram; explicit play remains available.

Crossover changes hands once; double crossover changes twice and returns to the starting hand; in-and-out fakes inward and returns in the same hand. Layups use opposite-foot lift and approach-side finishing hand. Pull-ups show a balanced two-hand gather and usual shooting form. Short tips emphasize a low stable stance, controlled low bounce, pushing/accelerating into the open lane, no carrying, and comfortable shooting form. Diagrams are simplified, not exact biomechanical instruction or skill-gain guarantees. A coach/adult can help check footwork.

### Rebuild media

```sh
python3 -m pip install Pillow
npm run media
```

The deterministic generator is `scripts/generate-drill-gifs.py`; it uses the bundled content map `src/drillMedia.json` and system DejaVu Sans fonts at `/usr/share/fonts/truetype/dejavu/`. Run with the same Pillow/fonts for byte-identical results. `scripts/media-validation.json` records actual GIF dimensions, encoded/distinct frame counts, loop flags, duration, and byte sizes. On this bot’s box, generation also writes a contact sheet to `/workspace/screens/jayce/drill-gif-contact-sheet.png`.

## Run and check

Node 22.12+ (24 recommended):

```sh
npm ci
npm test
npm run build
npm run preview
```

Preview URL: **http://localhost:4176/mamba-mentality/**. If a preview is already running there, reuse it; do not kill unrelated processes. `npm run dev -- --port 4176 --strictPort` is another option.

Build runs strict TypeScript, Vite, then generates the scoped service worker. Tests cover the workout switcher, both checklists, fixed five-make wording, left/right coverage, keyboard operation, independent persistence, safe reset/migration/date rollover/corruption, reused scorer demos and links, every GIF/poster/tip mapping, play/pause and reduced motion, media metadata, and service-worker cache/path isolation. Retained legacy-model tests protect the older data model used by migration. `npm audit` checks dependency advisories.

## Hosting and offline

The Vite base and manifest scope are `/mamba-mentality/`. Production files are generated in `dist/`. For GitHub Pages branch hosting, copy the complete dist contents to `docs/`, add `docs/.nojekyll`, and set Pages to the main branch’s `/docs` directory. Rebuild/copy again after changing the app or media. Do not publish node_modules, credentials, or private files.

The build precaches its local HTML, JS, CSS, icons, manifest, all GIFs and posters. Its service worker only handles GET requests within its own origin/path and only deletes caches beginning `jayce-champion-`. No other apps’ storage or caches are reset. After one successful online load and worker activation, the app can load offline. Install through Chrome → Install app/Add to Home screen, or Safari → Share → Add to Home Screen. A phone cannot use another computer’s localhost; it needs a published HTTPS URL.

Manual real-device/browser QA remains necessary: 320/360/390px layout and zoom, all checkboxes reachable, demonstration readability and playback, reduced motion, install icon/standalone mode, offline reload and update. Automated checks and contact sheets are not browser/device QA.


## Mamba Mentality: players, quote, export

- Renamed from "Jayce The Champion". The repo name, URL and installed home-screen app are unchanged.
- **Players.** The opening page asks "Who's training?" with saved first names/nicknames and a "+ Add player" button. Every log and daily checklist is stored per player in this browser's localStorage (keys end in `::<playerId>`). No accounts, passwords, analytics or servers. Old single-player data is copied once into a "Jayce" player; the old keys are left in place.
- **Manage players & logs** (opening page): rename, delete (with confirm), export one player or all players as a JSON file, and import such a file on another phone. Importing a name that already exists merges assessment entries without duplicates.
- **Quote.** The opening page shows one verified Kobe Bryant quote, rotating daily (see `src/quotes.ts`, each with its source). Only add quotes whose exact wording is confirmed in a primary or reputable source.

## Stretching tab

A fifth tab, between Dribbling and Assessments: a basketball injury-prevention routine with a resistance band. Three groups: before play without the band (5 moves, about 5 min), before play with the band (6 moves, about 7 min), and after practice (5 stretches, about 3 min). Each move has a checkbox, its reps or time, a short tip, and a "Watch demo" link to YouTube (nothing embedded). Checks are saved per player under `mamba-stretching-checklist-v1::<playerId>`, reset daily, and are included in Export/Import logs. On phones the five tabs wrap onto two rows.

## 4-digit PINs

- **Adding a player** asks for a first name or nickname, then a 4-digit PIN typed twice. PIN boxes are masked and open the number keypad on phones.
- **Opening a player** from "Who’s training?" asks for that player's PIN. A wrong PIN says "That PIN isn’t right." After 5 wrong tries, the screen waits 30 seconds (the wait is saved, so reloading doesn't skip it).
- **Players from before PINs** (for example Jayce) are asked to create a PIN the first time they are opened, or the first time someone renames, exports or deletes them.
- **Locking:** every launch starts on the picker, and Switch returns to it, so each open needs the PIN.
- **Rename, delete and export** for a player need that player's PIN. "Export logs (all players)" asks for each player's PIN in turn.
- **Forgot PIN:** if a Parent PIN is set under Manage players & logs, a grown-up types it to choose a new PIN for the player. If not, type the player's name and confirm to reset the PIN and keep the logs, or delete the player (with a confirm). Without a Parent PIN, anyone holding the phone who knows the player's name can reset a PIN.
- **Change PIN:** a player can change their PIN by resetting it the same way.
- **Storage:** only a salted SHA-256 hash (Web Crypto) is stored, in this browser's localStorage. Exports never include PINs or hashes. Imported players have no PIN and create one on first open.
- A PIN is a simple lock for shared phones, not bank-level security. Anyone who can inspect or clear this browser's storage can get around it.
