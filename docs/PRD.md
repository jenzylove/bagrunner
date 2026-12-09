# BAGRUNNER: Product Requirements

**Hackathon:** Long Tail, CoinGecko API x Superteam (Solana)
**Track:** Consumer Apps (one project, one track)
**Deadline:** 15 Dec 2026, 23:59 UTC (Superteam Earn). Results 22 Dec.
**Live:** https://bagrunner.jdollar.site

---

## 1. One line

Take over a real Solana wallet's real day. Outrun the Dump. See if you'd have done better than them.

## 2. Summary

BAGRUNNER is a 3D endless runner where every run is a real Solana wallet's real 24 hours.

You get the wallet's bag, then run through a neon market city while **the Dump**, a giant red colossus, chases you. At the real moments in that wallet's day the road splits into **SELL / HOLD / BUY MORE**. Choose well and you surge ahead; choose badly and the Dump gains. Between the gates the road itself is the real price: red candle walls stand where the price really fell, and coin rows lie where it really rose. Four power ups turn CoinGecko data into hints inside the world. At the finish you see the real wallet's runner beside yours, as an animated split replay on the real price, and learn who they really were: a Legend, the Dev, a Bot, Exit Liquidity, or a plain Trader.

Once you are hooked, you run **your own wallet's** real day and get a dollar verdict on your own habits.

No language model writes anything in the game. The brief, every hint and the reveal text are built by code from the numbers.

## 3. The problem (evidence)

People read crypto through surface numbers that lie, and they learn what fake volume, whales and exit liquidity look like by losing money.

| Claim | Source | Status |
|---|---|---|
| Bitquery flagged 58.4% of Solana DEX volume ($117.7B of $201.4B, Aug 24 to Sep 22 2026) as circular or bot like | [Bitquery: Solana volume numbers are a lie](https://bitquery.io/blog/solana-volume-numbers-are-a-lie) | Verified |
| 68.67% of 18.67M pump.fun tokens (Jan 2024 to Jun 2026) made their last trade on launch day; 4.55% still traded after 90 days | CoinGecko study, reported by [Crypto Briefing](https://cryptobriefing.com/pump-fun-token-survival-rate-study/) | Verified |
| 53.2% of 25.2M GeckoTerminal tokens are dead | CoinGecko research, Jan 2026, updated Apr 2026 | Sourced |

The checks that help (holders, bots, liquidity, smart money) exist only as separate scanners people don't open. BAGRUNNER puts them inside a game people want to replay, so the instinct is trained by play, without risking a cent.

## 4. Users and the front door

| User | What they get |
|---|---|
| Crypto curious newcomer | Plays as a guest, feels what whales, fake volume and exit liquidity do to a bag, risk free |
| Active Solana trader | Runs their own real day and gets told, in dollars, where their habits leak money |
| Judge or first visitor | One 90 second run that shows what CoinGecko data can do |

**First ten seconds:** the link opens on a dossier card for today's Daily Wallet. One tap on RUN. No signup, no wallet wait. The wallet code (Privy and Phantom) loads only after the first run, so the first screen stays light.

### The funnel (trust is earned in order)
1. **Guest run.** Full run, no sign in.
2. **"Run again?"** After the first run, sign in to save your bag and keep playing: **Google or email (Privy, embedded Solana wallet created silently) or Phantom.** User's choice.
3. **"Now run your own wallet."** Offered only after the player has had fun. It uses the wallet you signed in with. Your real last 3 days become the run, ending in your **dollar verdict**.

## 5. The game

### 5.1 Run flow
1. **Brief (dossier card):** wallet short address, starting bag in dollars, the token, and the day's headline, all written by code from the pack's numbers. Pick **3 of 4 power ups**. Tap RUN.
2. **The run (90 s = 24 real hours):** neon city at night. The road rises and falls with the real price. The Dump chases; its distance is your risk.
3. **The course between gates:** red candle walls stand where the price really fell in the 15 minutes up to that moment, coin rows lie where it rose. Running into a wall brings the Dump closer. Every 10 coins earns a free power up charge. Walls and coins are rebuilt from the pack alone, so the server builds the same course.
4. **Signals:** before each real event the world warns: the sky shifts colour, drums build, the Dump roars.
5. **Gates (up to 6 per run):** the road splits: left SELL, centre HOLD, right BUY MORE. Swipe (phone) or arrow keys (laptop) while running. No pause.
6. **Feedback you feel:** good lane, the Dump falls back. Bad lane, the Dump gains. No "wrong" popups.
7. **Endings:**
   - **Caught by the Dump:** run over, bag frozen at that value.
   - **Finish (24 h):** animated split replay of both bags on the real price, your lanes against the real wallet's lanes, then the identity card flip.
8. **Share:** every run gets a page at `/s/<scoreId>` with a generated result card image (`/api/og/score/<id>`) for X.

### 5.2 Power ups (CoinGecko data as gameplay)

**Rule: every hint uses only data stamped before that gate.** No hint may use anything from after the gate time. Each hint stores the earliest and latest input it read and its cutoff timestamp, and the /proof page shows them. A test adds trades, holders and liquidity after a gate and checks the hints do not change.

| Power up | In the world | Data behind it (cutoff = gate time) |
|---|---|---|
| Whale Watch | Giant shadows sweep over one lane | The biggest trades in the hour before the gate (top 10% by size, at least $500), their net buying or selling, and the holder count change over the last 6 hours (historical holders chart) |
| Crowd Check | A crowd runs in a lane; if they turn to cardboard cutouts, the pump is bots | Unique traders and the share of trades by bot like wallets (many trades, or the same size again and again on both sides) in the hour before the gate |
| Liquidity Sonar | The SELL bridge looks solid or crumbling | Liquidity added and removed in the 6 hours before the gate where CoinGecko tracks the pool's DEX; where it does not, sell pressure from the hour's trades |
| Smart Money | Glowing footprints in the lane strong traders took | Wallets already in profit on this token (up 20% or more, at least $100), worked out from their own trades before the gate with average cost, and what they did in the last hour. Never a top traders list, which already knows who won. |

Each power up gives a hint, never the answer. Charges come from the pick (3 of 4) and from coins (every 10 coins earns one free charge).

### 5.3 Identity reveal (after the finish, hindsight allowed here)

| Card | Rule (shown on the card with its numbers) |
|---|---|
| The Dev | The token developer in CoinGecko token info is this wallet |
| A Bot | 2,000 or more tokens traded all time, or 50 or more trades an hour on a latest run of 100 trades or more (PnL and recent wallet trades) |
| Legend | Over $25,000 realised profit all time (wallet PnL), or the bag grew 30% or more in this one day |
| Exit Liquidity | Bought within 15% of the day's top and ended down, or lost 20% or more of the bag in the day |
| The Trader | None of the above fired |

Labels are "signals", never accusations. Public cards show shortened addresses only (first and last four characters).

### 5.4 Scoring
- Your bag is simulated on the real price path with slippage estimated from real pool liquidity.
- Score = final bag value, per board. Leaderboard ranks final bag on the Daily Wallet (everyone runs the same one).
- **The server replays the whole run.** The browser sends the lane timeline (every lane switch with its game second). The server replays gates, walls, coins and the Dump from the pack and rejects any claimed bag that differs (`verifyScore`).
- **Scores are signed** by the player's wallet and written with a memo on Solana. The player signs, the server pays the fee, and the server checks the transaction is exactly the memo it prepared before it adds its signature. We call them "signed scores", not "verifiable": a signature proves who claimed a score, and the server replay proves the bag follows from the lanes.

### 5.5 Your own wallet: the dollar verdict
`/api/own` builds a pack from the caller's busiest token over the last 3 days, on the same pipeline, cached for an hour. After an own wallet run, a verdict screen built from the player's real moves against what the price did next:
> "You sold early N times, held through a drop M times. Against the best lanes that day, that cost $X. Your leak: selling winners too early."

The counts and dollars come from the pack, never typed by hand. This is the reason to come back each week.

### 5.6 Progression
- Daily Wallet plus leaderboard.
- Runner title after 5 runs (stored on the device, from your lane history): Canary Whisperer, Exit Sniper, Paper Hands, Diamond Fool, or Runner.
- **Trenches Mode:** the hardest days, a hungrier Dump and walls that hurt more. Its own leaderboard. The server replays it with the same harder constants. A harder mode, not the first thing a newcomer sees.
- **Daily Wallet Blink:** `/api/actions/daily` with `/actions.json`. The caller signs a memo that calls the wallet's day UP or DOWN before they run it.

## 6. Game feel (the quality bar, checked before submit)

The engine is **Three.js via React Three Fiber**. The hero models (runner, the Dump, gate arches, SELL bridge, coin) are made in Blender and exported as Draco compressed glTF, self hosted. Not Unity: a WebGL Unity build is 20 to 50 MB and slow on phones, and the judge's first minute is our strongest row.

Type: Bungee for display, Anybody for text.

| Bar | Target |
|---|---|
| Frame rate | 60 fps on a mid range Android phone, never below 30. Quality steps down on slow phones (resolution and effects). `?fps=1` shows a frame rate counter. |
| First run | Starts within 5 s on 4G |
| Lane switch | Eased in about 150 ms, with runner lean and camera tilt |
| Speed | Ramps over the run; Dump distance readable at a glance |
| Juice | Camera shake when the Dump gains, coin particles, a short slow motion at each gate, a sound hit and phone vibration |
| Audio | Procedural sound made in the browser. Music intensifies as the Dump closes; drums before each gate, synced with the signals |
| Look | Our own neon market city, bloom, fog, instanced buildings, live trending billboards from CoinGecko. Original art and characters; the lane runner is a genre, not a copy of any existing game |
| The Dump | Footstep rumble with camera thumps, red glow on the road behind you, a roar at its big moments |
| Controls | Swipe on phone, arrow keys and A/D on laptop |

## 7. Data engine

**Run Pack** = one precomputed JSON per wallet day. The game reads packs, never the live API.

**Curation agent (daily job, Vercel cron at 06:00 UTC, `vercel.json`):**
1. Find candidate Solana tokens with drama (trending pools).
2. Pull wallets with notable trading on them.
3. For each candidate wallet: its trades on the token over the last 3 days; pick a 24 h window; plan up to 6 gates at real moments (wallet trade clusters first, then market volume spikes), at least 75 minutes apart.
4. Label each gate's best lane from what the price did next (drop: SELL, rise: BUY MORE, flat: HOLD), threshold 5% written in the pack.
5. Precompute power up hints per gate **with their cutoff timestamps**, ghost lanes (the wallet's real trades), identity and receipts.
6. All text (brief, hints, reveal) is built by code from the pack's numbers. No language model is used.
7. Score packs for drama; test how often a random player is caught; publish the Daily Wallet, a pool of extra runs, and the Trenches pool.

**Storage:** Vercel Blob (packs, index, scores, boards, stats). Six sample packs also ship in `public/packs`.

**Own wallet packs** are built on demand from the same pipeline, cached for an hour, for the wallet you signed in with.

**CoinGecko endpoints (Analyst key, called from the server only; spike in `docs/spikes/endpoints.md`):**

| Use | Endpoint |
|---|---|
| Wallet trades | Wallet trades (`wallets/{address}/trades`) |
| Identity (Legend, Bot) | Wallet PnL (`wallets/{address}/pnl`) |
| Price path | Pool OHLCV (minute) |
| Crowd Check, Whale Watch, Smart Money | Token trades within a time range |
| Liquidity Sonar | Pool data (`reserve_in_usd`) and pool liquidity events |
| Whale Watch trend | Historical token holders chart |
| Candidates | Trending pools, token info (also gives the token developer for the Dev card) |
| City billboards | Trending pools (live) |

The PnL endpoint has no history, so Smart Money does not use it. It works out profit from trades before each gate.

**Solana:** Privy embedded wallets and Phantom, memo transactions for signed scores, the Daily Wallet Blink, and the Solana RPC for blockhash and sending.

## 8. Architecture

```
Next.js app (mobile first, works on laptop), deployed on Vercel
 ├─ Game: React Three Fiber + drei + postprocessing, procedural audio, Vibration API
 ├─ Wallet code, loaded after the first run: Privy (Google / email, embedded Solana wallet) · Phantom
 └─ API routes (CoinGecko key server side only): pack, score, board, verdict, own, memo, daily, stats, trending, og images, actions
        │
Server side (Node / TypeScript)
 ├─ CoinGecko client (cache, retry, rate limit aware)
 ├─ Curation agent (Vercel cron, 06:00 UTC) → Run Packs (JSON)
 ├─ Vercel Blob: packs, scores, boards, stats
 └─ Solana: memo score transaction (player signs, server pays the fee), Daily Wallet Blink
```

## 9. How each judging criterion is met

| Criterion | How |
|---|---|
| Usefulness | Daily Wallet habit; own wallet dollar verdict tells a real trader where they leak money; newcomers learn risk free |
| CoinGecko data at work | Price path, gates, the course between gates, slippage, four power ups, ghost, identity and billboards all come from CoinGecko, mostly Analyst endpoints |
| Execution | Guest run works from the link; README runs locally with one key; /proof page shows the data behind every gate; the server replays every score |
| Solana integration | Privy embedded Solana wallet, Phantom, own wallet runs, signed score memo transactions, Daily Wallet Blink on X |
| Design and demo | 3D runner with Blender models, a clear 3 minute story, own voice |

## 10. Claims and how each is proven

| Claim | Proof |
|---|---|
| Every run is a real wallet's real day | Run Pack JSON published; /proof lists every trade and candle with its CoinGecko source |
| Hints never use the future | Each hint shows its cutoff timestamp on /proof; a test fails if adding data after a gate changes its hints |
| The course between gates is the real price | Walls and coins are built from the price path only, with a test that walls only stand where the price fell and always leave a free lane |
| How often players beat the real wallet | Live counter from real plays during the window, misses included |
| Scores are replayed, signed and checked | The server replays the full lane timeline and rejects a bag that differs (tests cover tampered and malformed timelines); memo tx link per score; first mainnet memo transaction `3QomqabzCPPDaCvcoUfVxFaNB2j4PynfwJgtKuxVeL8nh4NZjKiSto68E8bMpjbbbaAYzjXMDRyAwzyJkXBtvaxz` |
| Data by CoinGecko API | Attribution on every view that shows data |

**Dropped claim:** "players' calls improve over their first runs" (not measurable with a week of players).

## 11. What it does not do
- No real trading, no deposits, no money held. Nothing is bought or sold.
- No financial advice; verdicts describe past trades only.
- No accusations: identity labels are signals with their numbers, on shortened addresses.
- No language model. All text comes from the numbers.

## 12. Requirements

**Must** (built)
- Guest run end to end on a real Daily Wallet
- Up to 6 gates, 3 lanes with swipe and keys, Dump chase, world feedback
- The course between gates from the real price, coins that earn power up charges
- All 4 power ups from real data, with cutoff timestamps
- Finish with animated split replay against the ghost, identity reveal with receipts
- Share page and result card image
- Sign in after the first run (Privy Google / email, or Phantom), leaderboard
- Run your own wallet with the dollar verdict
- Server replay of every score; signed score memo on Solana
- Game feel bar (section 6)
- /proof page, attribution everywhere, README, `.env.example`, video (README, screenshots and video are still to do)

**Should** (built)
- Daily Wallet Blink on X
- Runner titles
- Trenches Mode with its own board
- Live trending billboards

**Could**
- Badge mint on streaks and on beating a Legend (not built)

## 13. Sponsor checklist (becomes docs/SUBMISSION_CHECKLIST.md, ticked only from the live app)
- [ ] Built from 1 Dec, fresh repo, steady commit history, no AI attribution
- [ ] CoinGecko data is core, "Data by CoinGecko API" wherever data shows
- [ ] Uses Solana (wallets, signed tx, onchain reads)
- [ ] No keys in repo or client bundle (grep before submit, scan history)
- [ ] No fabricated results; demo uses real wallets and real outcomes
- [ ] Live link, public repo
- [ ] README: setup, `.env.example`, "How CoinGecko API is used", "How Solana is used", 2 to 4 screenshots or GIFs, Sources
- [ ] Video under 3 minutes, public, own voice
- [ ] Submitted on Superteam Earn, Consumer track only
- [ ] X post tagging @coingecko_api and @superteam
- [x] Analyst API key claimed

## 14. Risks

| Risk | Known / spike | Plan |
|---|---|---|
| Wallet trades and PnL coverage on Solana | Spiked 7 Dec: all Run Pack inputs available | Done |
| Trades by time range depth for old windows | Spiked 7 Dec: reachable 7 and 30 days back | Daily Wallet uses recent days; own wallet uses the last 3 days |
| Liquidity events only on some DEXes | Spiked: pumpswap and Meteora DAMM v2 only | Sonar falls back to sell pressure from trades, and the pack records which source it used |
| Not every wallet day is dramatic | Known | Agent scores drama and tests how often random players are caught; keep a vetted pool |
| Identity labels contestable | Known | Receipts on every card, signals not accusations, short addresses |
| Rate limits | Known | Precompute packs, cache, own wallet cached for an hour |
| Game feel not premium | Known | Blender hero models, juice and sound passes, adaptive quality on slow phones |
| Looks like a reskinned runner | Known | First 10 s of demo show the real wallet brief and a data power up |


**Dropped claim (Dec 9 2026):** "about half of pump.fun wallets lost money in March 2026" (a Dune dashboard). CoinGecko's own research reports most pump.fun traders in profit that month on realised profit, so the claim is contested and not used.
