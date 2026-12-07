# BAGRUNNER: Build Plan

Deadline 15 Dec 2026, 23:59 UTC. We build straight through, phase after phase, and each phase ends with a check that proves it works.

## Phase 1: spike and skeleton
- Spike every endpoint in PRD section 7 on real Solana wallets; write `docs/spikes/endpoints.md` (question, call, output, verdict).
- CoinGecko client with cache and retry, key server side only.
- Next.js + React Three Fiber scaffold: road, three lanes, swipe and keys, camera.
**Done when:** each endpoint returns real Solana data (or its fallback is chosen), and the runner switches lanes smoothly on a phone.

## Phase 2: one real run
- Run Pack schema, gate builder, lane labelling from a real wallet day; unit tests on pure functions.
- Running loop: road follows the price path, coins, Dump distance, gate splits.
**Done when:** the game plays one real Run Pack start to finish and pack tests pass.

## Phase 3: power ups, ghost, identity
- Four hint generators with cutoff timestamps, plus a test that fails if any hint input is after its gate.
- Ghost lanes, identity rules with receipts.
- Signals, right and wrong feedback, power up effects in the world.
**Done when:** the no lookahead test passes on every gate of 5 packs and each power up shows in the world.

## Phase 4: agent, finish, sign in
- Curation agent (finds wallets, scores drama), LLM text from numbers only, Daily Wallet job on schedule.
- Brief card, finish, split screen replay, identity flip.
- Postgres, Privy (Google / email) and Phantom sign in after the first run.
**Done when:** the scheduled job publishes a Daily Wallet with no hand touch, and a guest finishes a run and signs in.

## Phase 5: own wallet, Solana, proof
- Own wallet packs on demand with the dollar verdict.
- Signed score memo tx, server recompute check, /proof page.
- Share card, leaderboard.
**Done when:** a real memo tx is on the explorer, a tampered score is rejected in a test, and an own wallet run shows its verdict.

## Phase 6: art, juice, modes, deploy
- Blender hero assets (runner, Dump, SELL bridge, gate arches), neon city, sound, haptics, juice pass.
- Daily Wallet Blink, Trenches pool, billboards.
- Deploy to the live URL.
**Done when:** the live URL plays on phone and laptop and the game feel bar in PRD section 6 passes line by line.

## Phase 7: audit, README, approval
- Release readiness audit, fixes, secret scan of full history.
- README with claims you can check, judge fast path, How CoinGecko API is used, How Solana is used, screenshots, verified sources.
**Gate: owner reviews the live app and audit.**

## Phase 8: launch
- Demo video in the owner's voice, under 3 minutes. Repo public, commit authors checked.
- Submit on Superteam Earn (Consumer), X post tagging @coingecko_api and @superteam.

## Risks
| Risk | Status |
|---|---|
| Wallet trades / PnL on Solana via CoinGecko | Needs a spike (Phase 1) |
| Time range trade depth for older days | Needs a spike (Phase 1) |
| Game feel | Known; juice and sound are part of done |
| Rate limits on own wallet runs | Known; cache and queue |
