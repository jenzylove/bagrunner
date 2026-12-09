# BAGRUNNER: Build Plan

Deadline 15 Dec 2026, 23:59 UTC. We build straight through, phase after phase, and each phase ends with a check that proves it works. Status as of the last commit (see `docs/BUILD_LOG.md`).

## Phase 1: spike and skeleton. Status: done
- Spike every endpoint in PRD section 7 on real Solana wallets; write `docs/spikes/endpoints.md` (question, call, output, verdict).
- CoinGecko client with cache and retry, key server side only.
- Next.js + React Three Fiber scaffold: road, three lanes, swipe and keys, camera.
**Done when:** each endpoint returns real Solana data (or its fallback is chosen), and the runner switches lanes smoothly on a phone.
Note: the spike is written up and lane logic is unit tested. Smoothness on a real phone has an fps meter (`?fps=1`) but no recorded result yet.

## Phase 2: one real run. Status: done
- Run Pack schema, gate builder, lane labelling from a real wallet day; unit tests on pure functions.
- Running loop: road follows the price path, coins, Dump distance, gate splits.
**Done when:** the game plays one real Run Pack start to finish and pack tests pass.

## Phase 3: power ups, ghost, identity. Status: done, one check open
- Four hint generators with cutoff timestamps, plus a test that fails if any hint input is after its gate.
- Ghost lanes, identity rules with receipts.
- Signals, right and wrong feedback, power up effects in the world.
**Done when:** the no lookahead test passes on every gate of 5 packs and each power up shows in the world.
Open: the no lookahead test runs on a built test pack, not yet shown on every gate of 5 live packs.

## Phase 4: agent, finish, sign in. Status: done, one check open
- Curation agent (finds wallets, scores drama), text built by code from the numbers (no language model), Daily Wallet job on schedule.
- Brief card, finish, split screen replay, identity flip.
- Vercel Blob storage, Privy (Google / email) and Phantom sign in after the first run.
**Done when:** the scheduled job publishes a Daily Wallet with no hand touch, and a guest finishes a run and signs in.
Open: the 06:00 UTC cron is configured but a clean unattended run has not been confirmed in this log.

## Phase 5: own wallet, Solana, proof. Status: done, one check open
- Own wallet packs on demand with the dollar verdict.
- Signed score memo tx, server replay of the full run, /proof page.
- Share page and card, leaderboard.
**Done when:** a real memo tx is on the explorer, a tampered score is rejected in a test, and an own wallet run shows its verdict.
Open: the first mainnet memo transaction signature is recorded in the PRD but not yet checked on the explorer here. Tampered scores are rejected in tests.

## Phase 6: art, juice, modes, deploy. Status: mostly done
- Blender hero assets (runner, Dump, SELL bridge, gate arches, coin), neon city, sound, haptics, juice pass: done.
- Daily Wallet Blink, Trenches mode, billboards: done.
- Deploy to the live URL: done (bagrunner.jdollar.site).
**Done when:** the live URL plays on phone and laptop and the game feel bar in PRD section 6 passes line by line.
Open: the line by line pass of the game feel bar on a real phone and laptop.

## Phase 7: audit, README, approval. Status: not started
- Release readiness audit, fixes, secret scan of full history.
- README with claims you can check, judge fast path, How CoinGecko API is used, How Solana is used, screenshots, verified sources.
**Gate: owner reviews the live app and audit.**
Note: `app/README.md` is still the default Next.js text and there is no README at the repo root.

## Phase 8: launch. Status: not started
- Demo video in the owner's voice, under 3 minutes. Repo public, commit authors checked.
- Submit on Superteam Earn (Consumer), X post tagging @coingecko_api and @superteam.

## Risks
| Risk | Status |
|---|---|
| Wallet trades / PnL on Solana via CoinGecko | Closed by the spike: available |
| Time range trade depth for older days | Closed by the spike: reachable 7 and 30 days back |
| Liquidity events only on some DEXes | Known; Sonar falls back to trade flow |
| Game feel | Known; juice, sound and adaptive quality done, phone check open |
| Rate limits on own wallet runs | Known; cached for an hour |
