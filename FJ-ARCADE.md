# FJ arcade, landing, Walk 11 and Debate 12

These are independent FJ implementations of general browser-game and expanding-menu concepts. The public references are linked in the UI for attribution and full access to the original sites. No HTML, CSS, JS, artwork, recordings, lyrics, game engines or scores were copied from those references. All canvas graphics and game logic here are original.

## Routes
- `/`: existing FJ orbit mark moved to the center of the homepage, preserving its SVG animation, Bot search, public workspace links, checklist, pinned items and authenticated account access. Expandable categories use normal keyboard-accessible details. Ground Zero remains owner/admin-gated in the original authenticated navigation.
- `/games/`: library and hash routes roll, doodle, depth, benchmark, kart, stroke, timing, discovery, lab, cinema. The original silent visual story links externally to the supplied music-video reference; it does not fetch or play its song.
- `/walk-11/`: a deterministic daily 90-second original canvas landscape, day-specific geography, pause, replay, view shift, touch and keyboard controls, still-scene mode, local completion record.
- `/debate-12/`: create a poll, vote, change/clear the vote, filter local debates, share a portable question via URL, export an original PNG card, remove locally created questions.

## Real functions
- Roll Run: three acceleration/friction obstacle courses, timer, personal best, unlock next track under par.
- Daily Doodle: shared deterministic UTC-date prompt, sixty-second drawing, four colors, shuffle, one recorded drawing per day, favorites, local gallery and PNG download.
- Ocean Dive: one-action flip, progressively faster descent, procedural reefs, collision and best depth.
- Cognitive Benchmark: reaction (mean of five), number memory, color-word attention, target acquisition, typing speed/accuracy. Recreational scores only, not medical or IQ tests.
- Circuit Kart: steering, gas, braking, off-track slowdown, laps, time trial, four-racer local Grand Prix (three CPU competitors), best time.
- One Stroke: continuously moving obstacle course, hold to rise, release to fall, precision-combo points and best score.
- Perfect Timing: sequential moving marker challenges and ten-round precision score.
- Discover: searchable local library, favorites, shuffled recommendation, sharing, local user-supplied HTTPS game bookmarks.
- Game Lab: editable title and difficulty for a working memory game, shuffled tiles, paired match logic and move counter.
- Visual Story: five independently written, silent, animated visual panels with manual and automatic progress.

## Boundaries
This release is browser-local and makes no live rankings, public artwork gallery, public polls, global votes, online multiplayer or paid wagering claims. Global posting/voting, multiplayer and rankings require a properly authorized shared service and abuse controls. The original music video is available via its official link, not embedded, downloaded or reproduced. The supplied Pull Up path was inaccessible in reference checks, so Perfect Timing follows the general timing-game description, not unverified original mechanics. These are original functional interpretations, not exact copies of third-party games. No new infrastructure, account, provider, payment or billing is required.

## Verification
`CHROMIUM_PATH=/path/to/chromium node tests/arcade_routes_test.cjs` uses real Chromium and serves repository assets from test interception. It checks all new routes and homepage across 320, 390, 1280 widths, interaction and local persistence, no native blocking dialogs and no page errors. Auth calls are not exercised and no live user data is accessed. Existing website audit, Ground Zero and owner approval tests are preserved.
