# BAGRUNNER: Product Requirements

**Hackathon:** Long Tail, CoinGecko API x Superteam (Solana)
**Track:** Consumer Apps (one project, one track)
**Deadline:** 15 Dec 2026, 23:59 UTC (Superteam Earn). Results 22 Dec.
**Team:** Dollar (data, agent, backend, Solana) and a teammate (game, art, sound, frontend)

---

## 1. One line

Take over a real Solana wallet's real day. Outrun the Dump. See if you'd have done better than them.

## 2. Summary

BAGRUNNER is a 3D endless runner where every run is a real Solana wallet's real 24 hours.

You get the wallet's bag, then run through a neon market city while **the Dump**, a giant red colossus, chases you. At the real moments in that wallet's day the road splits into **SELL / HOLD / BUY MORE**. Choose well and you surge ahead; choose badly and the Dump gains. Four power ups turn CoinGecko data into hints inside the world. At the finish you see the real wallet's runner beside yours and learn who they really were: a Legend, the Dev, a Bot, or Exit Liquidity.

Once you are hooked, you run **your own wallet's** real day and get a dollar verdict on your own habits.

## 3. The problem (evidence)

People read crypto through surface numbers that lie, and they learn what fake volume, whales and exit liquidity look like by losing money.

| Claim | Source | Status |
|---|---|---|
| A large share of Solana DEX volume is not organic (Bitquery tests, Aug to Sep 2026, 58.4%) | Bitquery | **Verify before README, or drop** |
| About half of pump.fun wallets lost money in March 2026 | Dune dashboard (@oladee) | **Verify before README, or drop** |
| 68.67% of 18.67M pump.fun tokens last traded on launch day | CoinGecko study reported Jun 2026 (KuCoin, Crypto Briefing) | Read CoinGecko's primary page before use |
| 53.2% of 25.2M GeckoTerminal tokens are dead | CoinGecko research, Jan 2026, updated Apr 2026 | Sourced |

The checks that help (holders, bots, liquidity, smart money) exist only as separate scanners people don't open. BAGRUNNER puts them inside a game people want to replay, so the instinct is trained by play, without risking a cent.

## 4. Users and the front door

| User | What they get |
|---|---|
| Crypto curious newcomer | Plays as a guest, feels what whales, fake volume and exit liquidity do to a bag, risk free |
| Active Solana trader | Runs their own real day and gets told, in dollars, where their habits leak money |
| Judge or first visitor | One 90 second run that shows what CoinGecko data can do |

**First ten seconds:** the link opens on a dossier card for today's Daily Wallet. One tap on RUN. No signup, no wallet, no loading screen longer than 5 seconds on 4G.

### The funnel (trust is earned in order)
1. **Guest run.** Full run, no sign in.
2. **"Run again?"** After the first run, sign in to save your bag and keep playing: **Google or email (Privy, embedded Solana wallet created silently) or Phantom.** User's choice.
3. **"Now run your own wallet."** Offered only after the player has had fun. Connect Phantom (or paste any address you own). Your real past 24 hours become the run, ending in your **dollar verdict**.

## 5. The game

### 5.1 Run flow
1. **Brief (dossier card):** "Wallet #A7F · $2,140 · 70% TOKEN (+300% today) · 30% SOL · The next 24 hours are yours." Pick **3 of 4 power ups**. Tap RUN.
2. **The run (about 90 s = 24 real hours):** neon city at night. The road rises and falls with the real price. Gold coins are gains while holding. The Dump chases; its distance is your risk.
3. **Signals:** before each real event the world warns: the sky shifts colour, drums build, the Dump roars.
4. **Gates (about 6 per run):** the road splits: left SELL, centre HOLD, right BUY MORE. Swipe (phone) or arrow keys (laptop) while running. No pause.
5. **Feedback you feel:** good lane, the road surges, coins rain, the Dump falls back. Bad lane, potholes, a stumble, the Dump gains. No "wrong" popups.
6. **Power up nudge:** before a hard gate: "Hard call ahead. Use a power up?"
7. **Endings:**
   - **Caught by the Dump:** run over, bag frozen at that value.
   - **Finish (24 h):** split screen replay, your lanes against the real wallet's lanes, then the identity card flip: "Your bag $3,870. Theirs $640."
8. **Share card:** bag result, identity, emoji lane strip, Daily number.

### 5.2 Power ups (CoinGecko data as gameplay)

**Rule: every hint uses only data stamped before that gate.** No hint may use anything from after the gate time. Each hint stores its cutoff timestamp and the /proof page shows it.

| Power up | In the world | Data behind it (cutoff = gate time) |
|---|---|---|
| Whale Watch | Giant shadows sweep over one lane | Large single wallet trades in the window before the gate (pool and token trades by time range); holder count trend from the historical holders chart up to the gate |
| Crowd Check | A crowd runs in a lane; if they turn to cardboard cutouts, the pump is bots | Unique traders vs repeated same size round trips in trades before the gate |
| Liquidity Sonar | The SELL bridge looks solid or crumbling | Liquidity events before the gate, and estimated exit slippage for your bag size from pool depth |
| Smart Money | Glowing footprints in the lane strong traders took | Wallets that were already profitable **before** this day (PnL from earlier days), and their trades before the gate. Never today's top traders list, which already knows who won. |

Each power up gives a hint, never the answer.

### 5.3 Identity reveal (after the finish, hindsight allowed here)

| Card | Rule (shown on the card with its numbers) |
|---|---|
| Legend | High realized PnL (wallet PnL) |
| The Dev | Wallet created the token (Solana RPC, mint creation signer) |
| A Bot | Trade frequency and round trip pattern far above human range |
| Exit Liquidity | Bought near the top, sold low or still holding at a loss |

Labels are "signals", never accusations. Public cards show shortened addresses only (first and last four characters).

### 5.4 Scoring
- Your bag is simulated on the real price path with slippage estimated from real pool liquidity.
- Score = final bag value. Bonuses: beating the ghost, streaks, no power ups used.
- Leaderboard ranks final bag on the Daily Wallet (everyone runs the same one).
- **Scores are signed** by the player's wallet and written with a memo on Solana. We call them "signed scores", not "verifiable": a signature proves who claimed a score, not that the browser computed it honestly. The server recomputes every submitted score from the lane choices and the Run Pack, and rejects mismatches.

### 5.5 Your own wallet: the dollar verdict
After an own wallet run, a verdict screen built only from CoinGecko data on the player's real trades:
> "You sold 3 of 4 runners early and held through 2 liquidity pulls. Against your best lanes that cost $412. Your leak: panic selling on volume spikes."

Each figure links to its trades. This is the reason to come back each week.

### 5.6 Progression
- Daily Wallet plus leaderboard.
- Runner title after 5 runs: Exit Sniper, Paper Hands, Diamond Fool, Canary Whisperer (from your lane history).
- **Trenches Mode:** top pump.fun wallets, faster Dump, more rugs, shorter runs. A harder mode, not the first thing a newcomer sees.

## 6. Game feel (the quality bar, checked before submit)

The engine is **Three.js via React Three Fiber**, with hero assets modelled in **Blender** and exported as compressed glTF. Not Unity: a WebGL Unity build is 20 to 50 MB and slow on phones, and the judge's first minute is our strongest row.

| Bar | Target |
|---|---|
| Frame rate | 60 fps on a mid range Android phone, never below 30 |
| First run | Starts within 5 s on 4G |
| Lane switch | Eased in about 150 ms, with runner lean and camera tilt |
| Speed | Ramps over the run; Dump distance readable at a glance |
| Juice | Camera shake when the Dump gains, coin particles, half second slow motion at each gate, a sound hit and phone vibration |
| Audio | Music intensifies as the Dump closes; drums before each gate, synced with the signals |
| Look | Our own neon market city, bloom, fog, instanced buildings. Original art and characters; the lane runner is a genre, not a copy of any existing game |
| The Dump | Footstep rumble, red glow on the road behind you, a roar at its big moments |
| Controls | Swipe on phone, arrow keys and A/D on laptop |

Hero assets (Blender, teammate): the runner, the Dump, the SELL bridge (solid and crumbling states), gate arches. Filler props from CC0 kits (Kenney, Quaternius).

## 7. Data engine

**Run Pack** = one precomputed JSON per wallet day. The game reads packs, never the live API.

**Curation agent (daily job):**
1. Find candidate Solana tokens with drama (trending pools, big 24 h moves, megafilter).
2. Pull wallets with notable trading on them.
3. For each candidate wallet: wallet trades and PnL; pick a 24 h window with at least 4 meaningful moments.
4. Build gates at real moments (wallet trade, volume spike, liquidity event, large trade).
5. Label each gate's best lane from what the price did next (drop: SELL, rise: BUY MORE, flat: HOLD), thresholds written in the pack.
6. Precompute power up hints per gate **with their cutoff timestamps**, ghost lanes (the wallet's real trades), identity and receipts.
7. An LLM writes the brief and reveal text from the pack's numbers only. Code decides every number and label; the model only words them.
8. Score packs for drama; publish the Daily Wallet, a pool of extra runs, and the Trenches pool.

**Own wallet packs** are built on demand from the same pipeline, cached, and rate limited.

**CoinGecko endpoints (Analyst key; verify each on day 1):**

| Use | Endpoint |
|---|---|
| Wallet trades | Trades by Wallet Address |
| Identity, Legend, Smart Money history | PnL by Wallet Address |
| Price path | Pool OHLCV (minute) |
| Crowd Check, Whale Watch | Trades within Time Range by Pool / by Token |
| Liquidity Sonar | Pool data (`reserve_in_usd`) and pool liquidity events |
| Whale Watch trend | Historical Token Holders Chart |
| Candidates | Trending pools, megafilter, token info |
| City billboards | Trending coins (live) |

**Solana RPC:** mint creator lookup (Dev identity), own wallet balances, memo score transactions, badge mint.

## 8. Architecture

```
Next.js app (mobile first, works on laptop)
 ├─ Game: React Three Fiber + drei + postprocessing, Howler.js, Vibration API
 ├─ Privy (Google / email, embedded Solana wallet) · Solana wallet adapter (Phantom)
 └─ API routes (CoinGecko key server side only)
        │
Backend (Node / TypeScript)
 ├─ CoinGecko client (cache, retry, rate limit aware)
 ├─ Curation agent (cron) → Run Packs (JSON)
 ├─ Postgres: runs, scores, users, streaks
 └─ Solana: RPC reads, memo score tx, badge mint (Metaplex Core, memo fallback)
```

## 9. How each judging criterion is met

| Criterion | How |
|---|---|
| Usefulness | Daily Wallet habit; own wallet dollar verdict tells a real trader where they leak money; newcomers learn risk free |
| CoinGecko data at work | Price path, gates, slippage, four power ups, ghost and identity all come from CoinGecko, mostly Analyst endpoints |
| Execution | Guest run works from the link; README runs locally with one key; /proof page shows the data behind every gate |
| Solana integration | Privy embedded Solana wallet, Phantom connect, own wallet runs read from the chain, signed scores as memo transactions, Daily Wallet Blink on X, badge mint |
| Design and demo | 3D runner with a clear 3 minute story, own voice |

## 10. Claims and how each is proven

| Claim | Proof |
|---|---|
| Every run is a real wallet's real day | Run Pack JSON published; /proof lists every trade and candle with its CoinGecko source |
| Hints never use the future | Each hint shows its cutoff timestamp on /proof; a test fails if any hint input is stamped after its gate |
| How often players beat the real wallet | Live counter from real plays during the window, misses included |
| Scores are signed and checked | Memo tx link per score; server recompute test rejects tampered scores |
| Data by CoinGecko API | Attribution on every view that shows data |

**Dropped claim:** "players' calls improve over their first runs" (not measurable with a week of players).

## 11. What it does not do
- No real trading, no deposits, no money held. Nothing is bought or sold.
- No financial advice; verdicts describe past trades only.
- No accusations: identity labels are signals with their numbers, on shortened addresses.

## 12. Requirements

**Must**
- Guest run end to end on a real Daily Wallet
- 6 gates, 3 lane swipe and keys, Dump chase, world feedback
- All 4 power ups from real data, with cutoff timestamps
- Finish replay against the ghost, identity reveal with receipts
- Share card
- Sign in after the first run (Privy Google / email, or Phantom), leaderboard
- Run your own wallet with the dollar verdict
- Signed score memo on Solana
- Game feel bar (section 6)
- /proof page, attribution everywhere, README, `.env.example`, video

**Should**
- Daily Wallet Blink on X
- Runner titles
- Trenches Mode
- Live trending billboards

**Could**
- Badge mint on streaks and on beating a Legend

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
- [ ] Analyst API key claimed (form closes 12 Dec 23:59 UTC)

## 14. Risks

| Risk | Known / spike | Plan |
|---|---|---|
| Wallet trades and PnL coverage on Solana | **Needs a spike** (day 1, Analyst key) | Fall back to building trades from token trade feeds |
| Trades by time range depth for old windows | **Needs a spike** | Daily Wallet uses recent days; own wallet uses the last 24 h |
| Not every wallet day is dramatic | Known | Agent scores drama; keep a vetted pool |
| Identity labels contestable | Known | Receipts on every card, signals not accusations, short addresses |
| Rate limits | Known | Precompute packs, cache, own wallet queue |
| Game feel not premium | Known | Hero assets from day 1, scheduled juice and sound passes |
| Looks like a reskinned runner | Known | First 10 s of demo show the real wallet brief and a data power up |
