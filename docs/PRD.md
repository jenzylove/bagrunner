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

You get the wallet's bag, then run through a neon market city while **the Dump**, the road behind you breaking into lava, chunks and smoke, chases you. At the real moments in that wallet's day the road splits into **SELL / HOLD / BUY MORE**. Choose well and you surge ahead; choose badly and the Dump gains. Between the gates the road itself is the real price: it is clean, cracked, broken with lava potholes, or a trench with falling debris, depending on how far the price really fell in the 15 minutes before that moment. Coins lie where the price rose. Your calls change the road too: a wrong call makes the next stretch one level rougher, a right call one level smoother. Coins buy three hints built from the real price (Clue, Peek, Answer), and four CoinGecko signals name every moment. At the finish you see your bag against the real wallet's, then reveal the trader and watch an animated split replay on the real price. You learn who they really were: a Legend, the Dev, a Bot, Exit Liquidity, or a plain Trader.

Then the game names the one call that cost you most, in one line. That call becomes the weak spot on your **Trench Profile**, and one tap sends you to the real wallet day with the most of that kind of moment, so you train the moment you panic in. A weekly **Trench Report** shows what the week's real wallets did and where players get fooled.

Signed in players can also run **their own wallet's** real day and get a Mirror Report: the real you against the game you, in dollars, with a habit title.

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

**First ten seconds:** the link opens on a title screen over the city. One tap on TAP TO START, then a mission screen for today's Daily Wallet, then one tap on RUN. No signup, no wallet wait. The wallet code (Privy and Phantom) loads only after the first run, so the first screen stays light.

### The funnel (trust is earned in order)
1. **Guest run.** Full run, no sign in.
2. **"Run again?"** After the first run, sign in to save your bag and keep playing: **Google or email (Privy, embedded Solana wallet created silently) or Phantom.** User's choice.
3. **"Now run your own wallet."** Offered only after the player has had fun. It uses the wallet you signed in with. Your real last 3 days become the run, ending in your **Mirror Report**.

## 5. The game

### 5.1 Run flow
1. **Title:** the city behind the BAGRUNNER logo and TAP TO START (tap, Space or Enter). After the tap, the camera swings wide around the runner.
2. **Mission:** one card. Who the wallet is (short address), what they had in dollars on the token at the start of the window, and one line: trade their next 24 hours, beat them. It shows the three lanes, and that a right call gives a smooth road, coins and a lead, while a wrong call breaks the road and the Dump catches up. Tap RUN. Every run starts with enough coins for one Clue, so the first moment teaches hints.
3. **The run (90 s = 24 real hours):** neon city at night with sparse warm windows, towers with crowns and masts, and a sky tinted by the market. The camera sits high. The road rises and falls with the real price. The Dump chases; its distance is your risk.
4. **The road is the market:** between gates the road has damage levels 0 to 3, built from how far the real price fell over the 15 minutes up to that moment. Level 0 is clean (and carries coins where the price rose), level 1 is cracked, level 2 is broken with lava potholes, level 3 is a trench with falling debris. Hitting a hazard brings the Dump closer. A wrong call makes the next stretch one level rougher, a right call one level smoother. The server rebuilds the same road from the pack and your calls (`courseFor` with outcomes).
5. **Coins:** each coin adds a small real value tied to the price rise there. The total from coins is capped at 5% of the starting bag and kept apart from the trading bag, and the finish shows how much came from coins. Coins also buy hints.
6. **Signals:** before each real event the world warns: the sky shifts colour, drums build, the collapse roars.
7. **Gates (up to 6 per run):** the road splits into three lanes with big labels: left SELL, centre HOLD, right BUY MORE. Swipe (phone) or arrow keys (laptop) while running. No pause. As each gate arrives the game slows to 0.5x and the music filters down, then opens up again on the hit. If the wallet's first move comes late in its day, the pack adds one real early market moment (the biggest volume spike), so the first gate comes within a few seconds. That can make a seventh gate.
8. **Feedback you feel:** a right call pulls you away from the Dump and smooths the road. A wrong call triggers a short look back camera move at the collapse closing in. A callout in dollars shows RIGHT CALL or WRONG CALL with what it was worth.
9. **HUD:** your bag top left; a live you against them bar with the moment count top centre; the Dump distance top right; the three hint buttons (Clue 15, Peek 25, Answer 40 coins) along the bottom; and, on the first run only, a USE A HINT prompt at the first gate.
10. **Endings:**
   - **Shaken out by the Dump:** the run goes on, but the whole bag is sold to cash at that moment (added Dec 14 2026; before that, a catch ended the run).
   - **Finish (24 h):** a big result line with both bags, then **What this run taught you**: the costliest call in one line (what was happening, what you did, what the price did next, what it cost) and **TRAIN IT ON A REAL DAY**. Every moment against the crowd folds open below. Then REVEAL THE TRADER (free, no sign in needed) and PLAY AGAIN. The reveal shows the identity card, the animated split replay of both bags, the trade table (your lanes against the real wallet's), the leaderboard and a prompt to sign in to save.
11. **Share:** every run gets a page at `/s/<scoreId>` with a generated result card image (`/api/og/score/<id>`) for X.

### 5.2 The four CoinGecko signals (they name each moment)

**Rule: every signal uses only data stamped before that gate.** No signal may use anything from after the gate time. Each signal stores the earliest and latest input it read and its cutoff timestamp, and the /proof page shows them. A test adds trades, holders and liquidity after a gate and checks the signals do not change.

| Signal | Data behind it (cutoff = gate time) |
|---|---|
| Whale Watch | The biggest trades in the hour before the gate (top 10% by size, at least $500), their net buying or selling, and the holder count change over the last 6 hours (historical holders chart) |
| Crowd Check | Unique traders and the share of trades by bot like wallets (many trades, or the same size again and again on both sides) in the hour before the gate |
| Liquidity Sonar | Liquidity added and removed in the 6 hours before the gate where CoinGecko tracks the pool's DEX; where it does not, sell pressure from the hour's trades |
| Smart Money | Wallets already in profit on this token (up 20% or more, at least $100), worked out from their own trades before the gate with average cost, and what they did in the last hour. Never a top traders list, which already knows who won. |

The signals name each moment (`app/src/pack/moments.ts`: whales selling, a bot pump, liquidity being pulled, and so on) and show in the reveal and on /proof. The hints a player buys are separate and plainer: the Clue rules out one wrong lane, Peek shows the real price for the next 30 minutes, the Answer shows where the price really went. Calls made after a hint are kept out of every skill number.

### 5.3 Identity reveal (after the finish, hindsight allowed here)

| Card | Rule (shown on the card with its numbers) |
|---|---|
| The Dev | The token developer in CoinGecko token info is this wallet |
| A Bot | 2,000 or more tokens traded all time, or 50 or more trades an hour on a latest run of 100 trades or more (PnL and recent wallet trades) |
| Legend | Over $25,000 realised profit all time (wallet PnL) |
| Exit Liquidity | Bought within 15% of the day's top and ended down, or lost 20% or more of the bag in the day |
| The Trader | None of the above fired |

Labels are "signals", never accusations. Public cards show shortened addresses only (first and last four characters).

### 5.4 Scoring
- Your bag is simulated on the real price path with slippage estimated from real pool liquidity.
- Score = final bag value, per board. Leaderboard ranks final bag on the Daily Wallet (everyone runs the same one).
- Coin value is added to the bag but capped at 5% of the starting bag, so coins never decide a run.
- **The server replays the whole run.** The browser sends the lane timeline (every lane switch with its game second). The server replays gates, the road damage, coins and the Dump from the pack and rejects any claimed bag that differs (`verifyScore`).
- **Scores are signed** by the player's wallet and written with a memo on Solana. The player signs, the server pays the fee, and the server checks the transaction is exactly the memo it prepared before it adds its signature. We call them "signed scores", not "verifiable": a signature proves who claimed a score, and the server replay proves the bag follows from the lanes.

### 5.5 Your own wallet: the Mirror Report
`/api/own` builds a pack from the caller's busiest token over the last 3 days, on the same pipeline, cached for an hour. After an own wallet run, the finish opens with the Mirror Report, built from the player's real moves against what the price did next:
- **Real you against game you**, in dollars, and how much was left on the table against the best lanes that day.
- **A habit title from the real trades:** Paper Hands (sold before a run), Top Buyer (bought before a drop), Diamond Fool (held through a drop), Bench Warmer (sat out a run), or Canary Whisperer when no leak was found.
- **Each leak tied to the signal** whose data from before that gate leaned the right way, or a note that no signal saw it coming.
- **A share card** at `/api/og/mirror/<packId>`.
- **A TRAIN YOUR WEAK SPOT button** for the habit that showed up most.

The counts and dollars come from the pack, never typed by hand. This is the reason to come back each week.

### 5.6 The loop after a run
- **The lesson.** The finish picks the call with the biggest cost and says it in one line (`app/src/game/Lesson.tsx`). A clean run says so.
- **Trench Profile** (`/me`). Every verified run adds to it, kept per device, no wallet needed. It leads with the weak spot: the kind of moment that cost you most. From one miss it shows as a first read; a second call at the same kind of moment makes it a pattern. Then where you stand, what you read best, and folded detail. It has a share card.
- **Train it.** `/api/next?kind=<moment>` scores every curated wallet day by how many of its moments are that kind and returns the best one not just played. The button on the finish and on the profile both use it.
- **Trench Report** (`/report`). One finding, the week's wallet days as blocks (red where doing nothing beat the trader), the worst day of the week to run, then folded detail: what the price did next after each kind of moment, who the wallets were, how players called each moment. Early in a week, until there is a finding, it shows last week's.

### 5.7 Progression
- Daily Wallet plus leaderboard.
- Runner title after 5 runs (stored on the device, from your lane history): Canary Whisperer, Exit Sniper, Paper Hands, Diamond Fool, or Runner.
- **Train your weak spot:** `/play?train=<leak>` serves a real day from the pool whose gates test that leak the most (`/api/train`: drops for held drops and bought tops, runs for sold early and missed runs). The finish shows how often the habit showed up in this run and, after more than one training run, the first against now. Training progress is kept per device.
- **Trenches Mode:** the hardest days, a hungrier Dump and rougher roads that hurt more. Its own leaderboard. The server replays it with the same harder constants. A harder mode, not the first thing a newcomer sees.
- **Daily Wallet Blink:** `/api/actions/daily` with `/actions.json`. The caller signs a memo that calls the wallet's day UP or DOWN before they run it.

## 6. Game feel (the quality bar, checked before submit)

The engine is **Three.js via React Three Fiber**. The runner is a rigged, motion captured mannequin (X Bot from Mixamo, as shipped in the three.js examples), finished in gloss black with gold joints, with a pack on its back that grows and shrinks with the bag value. The gate arches, SELL bridge and coin are made in Blender. All are exported as Draco compressed glTF, self hosted. The Dump is not a model: it is the road collapsing, built in the world code. Not Unity: a WebGL Unity build is 20 to 50 MB and slow on phones, and the judge's first minute is our strongest row.

Type: Archivo Expanded for display, Anybody for text.

| Bar | Target |
|---|---|
| Frame rate | 60 fps on a mid range Android phone, never below 30. Quality steps down on slow phones (resolution and effects). `?fps=1` shows a frame rate counter. |
| First run | Starts within 5 s on 4G |
| Lane switch | Eased in about 150 ms, with runner lean and camera tilt |
| Speed | Ramps over the run; Dump distance readable at a glance |
| Juice | Camera shake when the Dump gains, coin particles, a look back on wrong calls, dollar tags on coins, 0.5x slow motion at each gate with the music filtered down, a sound hit and phone vibration |
| Audio | Procedural sound made in the browser. Music intensifies as the Dump closes; drums before each gate, synced with the signals |
| Look | Our own neon market city: sparse warm windows, towers with crowns and masts, a sky tinted by the market, calm bloom, fog, instanced buildings, a high camera, big gate labels, live trending billboards from CoinGecko. Original art and characters; the lane runner is a genre, not a copy of any existing game |
| The Dump | The collapse: the road behind you breaking into lava, chunks and smoke, a red danger edge as it closes, rumble with camera thumps, a roar at its big moments |
| Controls | Swipe on phone, arrow keys and A/D on laptop |

## 7. Data engine

**Run Pack** = one precomputed JSON per wallet day. The game reads packs, never the live API.

**Curation agent (daily job, Vercel cron at 06:00 UTC, `vercel.json`):**
1. Find candidate Solana tokens with drama (trending pools).
2. Pull wallets with notable trading on them.
3. For each candidate wallet: its trades on the token over the last 3 days; pick a 24 h window; plan up to 6 gates at real moments (wallet trade clusters first, then market volume spikes), at least 75 minutes apart. If the first gate falls late in the day, add the biggest real volume spike from the early stretch so the first gate comes within a few seconds.
4. Label each gate's best lane from what the price did next (drop: SELL, rise: BUY MORE, flat: HOLD), threshold 5% written in the pack.
5. Precompute the four signals and the hints per gate **with their cutoff timestamps**, ghost lanes (the wallet's real trades), identity and receipts.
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
 └─ API routes (CoinGecko key server side only): pack, score, board, crowd, me, next, report, verdict, own, train, memo, daily, stats, trending, og images (score, mirror, profile, report), actions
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
| Usefulness | Every run ends with the call that cost you most, turns it into a weak spot and trains it on a real day full of that moment; the weekly report shows how often real wallets would have done better doing nothing; newcomers learn risk free |
| CoinGecko data at work | Price path, gates, the road between gates, slippage, the four signals that name every moment, the hints, ghost, identity, the weekly report and billboards all come from CoinGecko, mostly Analyst endpoints |
| Execution | Guest run works from the link; README runs locally with one key; /proof page shows the data behind every gate; the server replays every score |
| Solana integration | Privy embedded Solana wallet, Phantom, own wallet runs, signed score memo transactions, Daily Wallet Blink on X |
| Design and demo | 3D runner with Blender models; a demo video under 2 minutes that follows one run from the first call to the training run |

## 10. Claims and how each is proven

| Claim | Proof |
|---|---|
| Every run is a real wallet's real day | Run Pack JSON published; /proof lists every trade and candle with its CoinGecko source |
| Hints never use the future | Each hint shows its cutoff timestamp on /proof; a test fails if adding data after a gate changes its hints |
| The road is the real price | Road damage and coins are built from the price path only (prices up to each moment), and the server rebuilds the same road from the pack and your calls |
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
- The road as the market: damage levels from the real price fall, reacting to right and wrong calls; capped real value coins that buy hints
- Title and mission screens, the collapse, gate slow motion, the new HUD
- Four CoinGecko signals from real data, with cutoff timestamps; three hints bought with coins
- Finish with a big result line, the lesson (costliest call) and TRAIN IT ON A REAL DAY, REVEAL THE TRADER, animated split replay against the ghost, identity reveal with receipts
- Share page and result card image
- Sign in after the first run (Privy Google / email, or Phantom), leaderboard
- Run your own wallet with the Mirror Report (habit title, leaks tied to signals, share card)
- Train your weak spot runs with per device progress
- Trench Profile with the weak spot from the first miss, and the weekly Trench Report
- Server replay of every score; signed score memo on Solana
- Game feel bar (section 6)
- /proof page, attribution everywhere, README, `.env.example`, screenshots, demo video

**Should** (built)
- Daily Wallet Blink on X
- Runner titles
- Trenches Mode with its own board
- Live trending billboards

**Could**
- Badge mint on streaks and on beating a Legend (not built)

## 13. Sponsor checklist
- [x] Built from 1 Dec, fresh repo, steady commit history, no AI attribution
- [x] CoinGecko data is core, "Data by CoinGecko API" wherever data shows
- [x] Uses Solana (wallets, signed tx, onchain reads)
- [x] No keys in repo or client bundle (grep before submit, scan history)
- [x] No fabricated results; demo uses real wallets and real outcomes
- [x] Live link, public repo
- [x] README: setup, `.env.example`, "How CoinGecko API is used", "How Solana is used", 2 to 4 screenshots or GIFs, Sources
- [x] Video under 3 minutes, public: https://youtu.be/wlqFH3WgQyA
- [ ] Submitted on Superteam Earn, Consumer Apps track only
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
| Looks like a reskinned runner | Known | First 10 s of the demo show the real wallet brief and the first call |


**Dropped claim (Dec 9 2026):** "about half of pump.fun wallets lost money in March 2026" (a Dune dashboard). CoinGecko's own research reports most pump.fun traders in profit that month on realised profit, so the claim is contested and not used.
