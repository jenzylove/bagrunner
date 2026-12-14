# BAGRUNNER: Build Log

Dates and hashes come from `git log`. Newest last.

| Date | Commit | What now works |
|---|---|---|
| 2026-12-07 | 97399fc | PRD and build plan added |
| 2026-12-07 | 7e057a5 | Plan written as phases for a solo build |
| 2026-12-07 | def9a13 | Endpoint spike: every Run Pack input is available from CoinGecko on Solana (`docs/spikes/endpoints.md`) |
| 2026-12-07 | 46ae1d9 | Lane logic with easing and swipe detection, unit tested |
| 2026-12-07 | 5165e33 | 3D runner skeleton: neon road, instanced city, lane switching with swipe and keys, bloom |
| 2026-12-08 | 3823313 | Run Pack pipeline: CoinGecko client, curation agent, gates from real wallet moments, four hints that read only data before the gate, identity rules, bag simulation, first 6 real packs |
| 2026-12-08 | 9d93b83 | Playable run: deterministic run engine, 3D world with price momentum road, gates, the Dump, power up visuals, procedural audio, brief, HUD, finish replay with identity reveal |
| 2026-12-08 | 474a26c | Scores and leaderboard, sign in, own wallet runs, signed score memos, server recomputes every score from the lanes, Blob store, daily curation cron |
| 2026-12-08 | dde27eb | Proof pages, front door on the daily dossier, Vercel deploy config with the daily cron, Privy Solana peers |
| 2026-12-08 | b630f20 | Fix a render loop in the Privy bridge: only an address change updates state |
| 2026-12-08 | e20c65d | Course between gates (red candle walls, coin rows, coins earn power ups), server replays the full lane timeline, wallet code loads only after the run, Bungee and Anybody type, cleaner HUD and brief, friendly error pages |
| 2026-12-08 | 273577c | Blender hero models (runner, Dump, gate arches, SELL bridge, coin) with self hosted Draco; fixed two browser and server replay mismatches (grid rounding, a random sort in the course) |
| 2026-12-08 | 3fea0fd | UI review pass: power up visuals in front of the runner, whale shadow glow, one label style, readable proof index and bottom bar |
| 2026-12-08 | 5b8ae34 | Share page per run (`/s/<score>` with a generated card image), animated split replay of both bags, own wallet runs verified live with server side error logging, phone layout fixes |
| 2026-12-08 | cf6dd03 | Trenches mode with its own board and harder Dump, live trending billboards, runner titles after 5 runs, Daily Wallet Blink with `actions.json`, daily card image, site moves to bagrunner.jdollar.site |
| 2026-12-08 | 85cccf6 | Game feel: Dump footstep rumble and camera thumps, adaptive quality on slow phones, far gates skip their subtree, lighter HUD cards, fps meter behind `?fps=1` |
| 2026-12-08 | 132fa6a | The dossier renders the city on demand at 20 fps so phones stay responsive; quality monitor ignores the dossier |
| 2026-12-09 | cbde039 | Docs: PRD synced to the build, build log, submission checklist, plan status per phase |
| 2026-12-09 | e434204 | PRD evidence: Bitquery and CoinGecko figures verified with sources, a contested claim dropped |
| 2026-12-09 | 29f3945 | README for judges and developers, MIT license |
| 2026-12-09 | b710079 | README screenshots from the live site |
| 2026-12-09 | 5162dcb | Audit fixes: signed scores rank first and boards cap unsigned copies, boards never expose timelines or claim tokens, claims need the submitting browser's token, own wallet packs get their own id space, rate limits and daily caps, plain sentences for every error, styled not found page |
| 2026-12-09 | 4dd1c4a | Google and email sign in keep the finished run in the tab and resume its finish screen on return, so the login completes and the score is claimed |
| 2026-12-09 | 450675c | Phase A: title screen (TAP TO START) then a mission screen, no power up picker, calmer art (sparse warm windows, towers with crowns and masts, market tinted sky), higher camera, big gate labels, 0.5x slow motion at each gate with the music filtered down |
| 2026-12-09 | 8029ba0 | Phase A: new HUD (bag, you against them bar, the Dump), power up stack on the right edge with a coin ring, one hint card, right and wrong callouts in dollars, first gate lesson on the first run only, an early real market moment in packs so the first gate comes within a few seconds |
| 2026-12-09 | 8280386 | Vercel git builds from the repo root are stopped; releases go out from `app/` with the CLI |
| 2026-12-09 | 004cf7e | Engine: the road is the market. Damage levels 0 to 3 from the real price fall over the 15 minutes before each moment replace the candle walls; a wrong call makes the next stretch one level rougher, a right call one level smoother; coins carry a small real value capped at 5% of the starting bag and kept apart from the trading bag; the server replays it all (`courseFor` with outcomes) |
| 2026-12-09 | 2063981 | Phase B: hazard visuals (glowing cracks, lava potholes, falling debris with warning rings), the Dump is now the collapse of the road behind you (the creature model is gone) with a look back on wrong calls, call flashes, coin value tags, a rigged CC0 runner (RobotExpressive, recoloured) with a gold bag that follows the money |
| 2026-12-09 | a1d95f3 | Intro camera swings wide around the runner |
| 2026-12-09 | 91cfa81 | Phase C: finish with a big result line and REVEAL THE TRADER, Mirror Report after own wallet runs (real you, game you, money left on the table, habit title, each leak tied to the power up that leaned right, share card at `/api/og/mirror/<id>`), Train your weak spot runs (`/play?train=<leak>`, `/api/train`) with progress per device, Learn Prove Mirror Train strip, smaller capped coin value |

| 2026-12-10 | | Fairer calls: SELL with no tokens plays as HOLD, the Clue rules out one truly wrong lane, the mission card states real holdings, any wallet can be pasted, caught runs get no rank, gate labels hide up close. |
| 2026-12-10 | c22dfc4 | Every verified run records each moment: what the data showed before it, the call, and what it was worth |
| 2026-12-10 | 454c066 | The finish shows every moment against the crowd and links the profile and the report |
| 2026-12-10 | 3df363d | Trench Profile (`/me`) with share card |
| 2026-12-10 | c2ca9d7 | Weekly Trench Report (`/report`) with share card |
| 2026-12-10 | b2c88c4 | Front door leads with the week's finding |
| 2026-12-11 | 5e1d105 | A "run your own bag" mode was tried (bag door, daily calls, a recorder). It was removed on Dec 12 to keep the game on one loop. |
| 2026-12-12 | 7bde7bf | Consumer pass: the extra mode removed, "doing nothing" instead of "holding" (the start bag is usually cash), the Blink grades a call on the spot, the proof page names the wallet |
| 2026-12-12 | 51f7b68 | Report reads every kind of moment against all moments, fades groups too small to read, uses the median, states the time window |
| 2026-12-12 | 141b27a | Calls made after buying a hint are kept out of player accuracy |
| 2026-12-12 | 3792bfc | Identity: a wallet trading on a fixed timer reads as a bot; Legend needs real all time profit |
| 2026-12-12 | e770644 | Title and mission rewritten: the name first, then the question; story first, how to play once, then RUN |
| 2026-12-13 | 405a7fe | The title waits until the city draws smoothly, with a loading screen instead of a black or stuttering start |
| 2026-12-14 | e98d2eb | Every run ends with its lesson: the costliest call in one line and TRAIN IT ON A REAL DAY (`/api/next`). The weak spot shows from the first miss as a first read. Profile, report and proof lead with one finding and fold the detail away |
| 2026-12-14 | | Past weeks' findings say "last week"; the report shows last week until the new week has a finding; README, PRD and screenshots match the live site |
| 2026-12-14 | 1adfae1 | Quick read: the same real day as cards with a price chart, for browsers that can't draw 3D or players who want the short version (`/play?mode=read`). The server replays it like any run. A broken or lost WebGL context falls back to it, and client errors are logged |
| 2026-12-14 | 4d9b48d | The Trench Report covers the last 7 days by default, keeps a ledger of every wallet day on record, and shows which kinds of moment really predict the next move against the base rate (z test, 8 moment minimum). A backfill job adds older wallet days from the last 30 days |
| 2026-12-14 | ba7b261 | Grade real trades (`/mine`): paste any Solana wallet, or try a real curated trader. Every buy and sell from the last two weeks is graded on what the price did next, with the costliest habit, its base rate and a real day to train it. Lessons, Quick read and the profile show the base rate for each moment |
| 2026-12-14 | 4a358b9 | Live call (`/live`): a real moment on a trending pool right now, calls taken for 30 minutes and graded on the next 90 minutes of price, using only candles after the cutoff. Also a Solana Action (`/api/actions/daily?live=1`), and a live record next to the replay record on the profile |
| 2026-12-14 | | Daily runs can't be caught before gate 3, so a first run reaches real calls. The trade grade separates wrong-way trades from trades into a small move. README, plan and demo script lead with grading real trades |
| 2026-12-14 | 7b48167 | Trying the grade on a real trader opens at once: curated traders are graded ahead of time (daily job and `scripts/warm.ts`), and a first grade shows its real progress with a seconds counter. The report folds its edge list and says what the skill is when no signal beats the odds. Plainer copy on the live call (an Open it as a Blink link), the worst day card and the headline (wallets in hot Solana tokens). Blink text credits CoinGecko. |

## Checks run
- 2026-12-08: `npx vitest run` in `app/`: 5 test files, 37 tests, all passing.
- 2026-12-09: `npx vitest run` in `app/`: 6 test files, 45 tests, all passing.
- 2026-12-10: Calls judged on what the bag can do (SELL with no tokens plays as HOLD), Clue rules out one truly wrong lane, mission card states real holdings, paste any wallet from the mission card, no rank on caught runs, gate labels hide up close. `npx vitest run`: 8 files, 55 tests passing.
- 2026-12-14: `npx vitest run` in `app/`: 12 files, 74 tests passing. `tsc` clean, eslint 0 errors.
- 2026-12-14 (later): `npx vitest run` in `app/`: 17 files, 97 tests passing. `tsc` clean, eslint 0 errors. Quick read, the report, the grade and the live call checked in a headless browser with no errors.
- 2026-12-14 (after deploy): checked the live site. /mine on a real trader, the Trench Report, a live call on a trending pool, Quick read and a full daily run all work on real data. Fixed two wording issues: one wrong trade now reads as the costliest call, not a habit, and holding with no tokens in Quick read reads as staying in cash. Added the live call screenshot. 17 files, 98 tests passing.
| 2026-12-14 | | From a phone playtest: the first moment comes within five seconds (quiet hours are squeezed, moments arrive at a steady pace); the Dump no longer ends a run, it shakes you out and sells the bag to cash, so the bag alone decides who won; the lesson says the missed call in plain dollars; the finish screen shows result, lesson, train and the Solana sign step first with the rest behind Show more; on Android, Connect opens the system list of installed Solana wallets (Mobile Wallet Adapter). |
| 2026-12-14 | | First moment moved from five to eight seconds, so a new player gets a few seconds to learn the swipe before "Moment 1 coming up". |
| 2026-12-14 | | Back to the Dump ending the run when it catches you (the owner played it: a run that never ends is not a game). The steady pace, the lesson, the finish screen and the wallet fixes stay. |
