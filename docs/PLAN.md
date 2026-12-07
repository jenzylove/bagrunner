# BAGRUNNER: Build Plan

Deadline 15 Dec 2026, 23:59 UTC. Target: submitted by 15 Dec 18:00 UTC.
Each phase ends with a check that proves it is done.

## Day 0, Mon 7 Dec (tonight)
- Claim the Analyst API key (tally.so/r/4arjxO).
- Repo, PRD, plan. **Gate: owner approves PRD and plan.**

## Phase 1, Tue 8 Dec: spikes and skeleton
| Dollar | Teammate |
|---|---|
| Spike every endpoint in PRD section 7 on 3 real Solana wallets; write `docs/spikes/endpoints.md` (question, call, output, verdict) | Blender: runner, Dump, gate arch blockouts. Art board for the neon city |
| CoinGecko client with cache and retry | R3F scaffold: road, three lanes, swipe and keys, camera |
**Done when:** spike file shows each endpoint returning real Solana data (or the fallback chosen); a runner switches lanes at 60 fps on a phone.

## Phase 2, Wed 9 Dec: one real run
| Dollar | Teammate |
|---|---|
| Run Pack schema; gate builder and lane labelling from one hand picked real wallet day; unit tests (pure functions, no network) | Running loop: road follows the price path, coins, Dump distance, gate split animation |
**Done when:** the game plays one real Run Pack start to finish, and pack tests pass.

## Phase 3, Thu 10 Dec: power ups, ghost, identity
| Dollar | Teammate |
|---|---|
| Four hint generators with cutoff timestamps, plus a test that fails on any input after its gate; ghost lanes; identity rules with receipts | Signals (sky, drums, roar), right and wrong feedback, power up effects in the world |
**Done when:** the no lookahead test passes on every gate of 5 packs; each power up shows in the world.

## Phase 4, Fri 11 Dec: agent, finish, sign in
| Dollar | Teammate |
|---|---|
| Curation agent v1 (finds wallets, scores drama), LLM text from numbers only, Daily Wallet job running on schedule | Brief card, finish line, split screen replay, identity card flip, sound pass 1 |
| Postgres, Privy (Google / email) and Phantom sign in after first run | |
**Done when:** the scheduled job publishes a new Daily Wallet without a hand touch; a guest finishes a run and signs in.

## Phase 5, Sat 12 Dec: own wallet, Solana, proof
| Dollar | Teammate |
|---|---|
| Own wallet packs on demand with the dollar verdict; signed score memo tx; server recompute check; /proof page | Share card, leaderboard screen, haptics, juice pass (shake, particles, slow motion) |
**Done when:** a real memo tx for a score is on the explorer; a tampered score is rejected in a test; an own wallet run shows its verdict.

## Phase 6, Sun 13 Dec: modes, Blink, deploy
| Dollar | Teammate |
|---|---|
| Daily Wallet Blink, Trenches pool, billboards; deploy to the live URL; rate limit and caching hardening | Trenches visuals, final art and sound, mobile polish |
**Done when:** live URL plays on a phone and a laptop; the game feel bar in PRD section 6 is checked line by line.

## Phase 7, Mon 14 Dec: audit and README
- Release readiness audit on repo and live app; fix findings; secret scan of full history.
- README: honesty box, claims you can check, judge fast path, How CoinGecko API is used, How Solana is used, screenshots, Sources (only verified numbers).
- Playtests on real wallets. **Gate: owner reviews live app and audit, approves.**

## Phase 8, Tue 15 Dec: launch
- Demo video, own voice, under 3 minutes. Repo public, commit authors checked.
- Submit on Superteam Earn (Consumer). X post tagging @coingecko_api and @superteam.

## Risks
| Risk | Status |
|---|---|
| Wallet trades / PnL on Solana via CoinGecko | Needs a spike (Phase 1) |
| Time range trade depth for older days | Needs a spike (Phase 1) |
| Analyst key arrival time | Known; form tonight. Public GeckoTerminal endpoints for the skeleton meanwhile |
| Game feel | Known; hero assets start Phase 1 |
| Rate limits on own wallet runs | Known; cache and queue |
