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

## Checks run on 2026-12-08
- `npx vitest run` in `app/`: 5 test files, 37 tests, all passing.

## Not done yet
- README with setup, "How CoinGecko API is used", "How Solana is used", screenshots and sources
- Release readiness audit and secret scan of the full history
- Demo video, repo public, submission on Superteam Earn, X post
