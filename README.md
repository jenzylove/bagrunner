<div align="center">

<img src="docs/media/brand/mark.svg" width="84" alt="BAGRUNNER mark" />

# BAGRUNNER

**Paste any Solana wallet and see which of its trades cost money, and the habit behind them. Train that habit on real wallet days, check it against every day on record, then test it on a live moment nobody knows the end of yet.**

[Grade a real trader](https://bagrunner.jdollar.site/mine) · [Play it now](https://bagrunner.jdollar.site) · [Live call](https://bagrunner.jdollar.site/live) · [Demo video](https://youtu.be/wlqFH3WgQyA) · [The Trench Report](https://bagrunner.jdollar.site/report) · [The data behind every run](https://bagrunner.jdollar.site/proof) · Data by [CoinGecko API](https://www.coingecko.com/en/api)

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![Three.js](https://img.shields.io/badge/Three.js-React%20Three%20Fiber-white) ![Solana](https://img.shields.io/badge/Solana-mainnet-9945FF) ![CoinGecko](https://img.shields.io/badge/CoinGecko-Analyst%20API-8DC63F) ![Tests](https://img.shields.io/badge/tests-98%20passing-39ff88)

[![Live](https://img.shields.io/badge/live-bagrunner.jdollar.site-ffc83d)](https://bagrunner.jdollar.site) [![Built for Long Tail](https://img.shields.io/badge/built%20for-Long%20Tail%20%C2%B7%20Superteam%20x%20CoinGecko-14F195)](https://superteam.fun/earn) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE) [![X](https://img.shields.io/badge/X-%40dollar782-black)](https://x.com/dollar782)


![A real wallet day in BAGRUNNER: the road splits into SELL, HOLD and BUY MORE at a real moment of the wallet's day](docs/screenshots/run.png)

</div>

## Start here

| | |
|---|---|
| Grade a real trader | [/mine](https://bagrunner.jdollar.site/mine): tap **TRY IT ON A REAL TRADER**, or paste any Solana wallet |
| Which signals work | [The Trench Report](https://bagrunner.jdollar.site/report): the last 7 days, and every kind of moment against the base rate |
| Make a live call | [/live](https://bagrunner.jdollar.site/live): a real moment right now, graded on the next 90 minutes |
| Play | [bagrunner.jdollar.site](https://bagrunner.jdollar.site): tap to start, then RUN. No wallet, no sign up. [Quick read](https://bagrunner.jdollar.site/play?mode=read) is the same day as cards |
| Watch | [The demo video](https://youtu.be/wlqFH3WgQyA), under 2 minutes |
| Your weak spot | [Your Trench Profile](https://bagrunner.jdollar.site/me), fills in after one run |
| Check the data | [/proof](https://bagrunner.jdollar.site/proof): every moment, every hint's cutoff, every real trade on Solscan |
| Five minute walk through | [Judge fast path](#judge-fast-path-five-minutes-no-keys-no-wallet) |
| Run it yourself | [Run it locally](#run-it-locally), [release steps](docs/plan.md#release-steps) |
| Demo script | [docs/demo.md](docs/demo.md) |

## What it is

BAGRUNNER tells a Solana trader which of their trades cost them, names the habit behind those trades, says whether the signal they reacted to has ever predicted anything, and lets them practise on real wallet days until the habit changes. Every number comes from the CoinGecko API. Built for the **Consumer Apps** track: no wallet, no sign up, no crypto knowledge needed to start.

**1. Grade real trades** (`/mine`). Paste any Solana wallet, or tap **TRY IT ON A REAL TRADER** for one of the curated wallets. BAGRUNNER rebuilds up to three of its busiest token days from the last two weeks and grades every buy and sell on what the price did next: "1 of 9 trades right. 3 went the wrong way, costing about $47." It names the costliest habit ("When whales are selling, you bought 5 times..."), shows what that kind of moment did across every wallet day on record, lists the costliest trades, and offers a real day full of that moment to train on.

**2. The Trench Report** (`/report`). The last 7 days by default, updated with every run and every new wallet day: how many real wallets did worse than doing nothing, the worst day to run yourself, and **what actually predicts the next move**: each kind of moment (whales selling, a bot pump, liquidity pulled, proven winners buying...) against the base rate of all moments, with the count. A signal is only called an edge when it beats the base rate by two standard errors over at least 8 moments; otherwise the report says it is no clear edge. A daily backfill adds older wallet days from the last 30 days, so the table keeps growing.

**3. Train it: play a real day.** Every run is one real Solana wallet's real 24 hours, squeezed into about a minute and a half of a 3D endless runner. The quiet hours are squeezed hardest, so the first real moment comes within eight seconds and the rest arrive at a steady pace. At the real moments of its day the road splits into **SELL**, **HOLD** and **BUY MORE**. Pick well and you pull away; pick badly and the Dump, the road collapsing behind you, closes in. If it reaches you it shakes you out: your whole bag is sold to cash at that moment, the way a panic sell works, and you run on (never before the third call on a daily run). At the finish you see your bag against theirs, the one call that cost you most, and what that kind of moment did on every day on record. **Quick read** (`/play?mode=read`) is the same day as cards with a price chart, and it is what any browser that cannot draw 3D gets.

**4. Your Trench Profile** (`/me`). Your weak spot from your very first miss, weighted up when history shows the moment was readable, with **TRAIN IT ON A REAL DAY**: the curated day with the most of that exact moment. It shows your replay record next to your live record.

**5. Live call** (`/live`). Replays can be learned. This can't: a real moment on a trending Solana pool right now, read with the same signals, open for 30 minutes. The next 90 minutes of real price grade every call, using only candles after the cutoff. It is also a Solana Action, so it works as a Blink on X.

The loop: grade a wallet → see the costly habit and whether its signal has an edge → train it on real days → prove it on live moments → your calls feed the report.

Nothing is bought or sold. No money is held. Not financial advice.

## Judge fast path (five minutes, no keys, no wallet)

1. Open **https://bagrunner.jdollar.site/mine** and tap **TRY IT ON A REAL TRADER**. In a few seconds you get a real wallet's graded trades, its costliest habit with the base rate for that moment, and its costliest trades. Paste your own wallet if you like.
2. Tap **TRAIN IT ON A REAL DAY** (or **PLAY ... DAY YOURSELF**). Swipe or press ← → to switch lanes, ↑ to jump. Coins buy hints: **Clue** (15), **Peek** (25), **Answer** (40), keys **1** to **3**. On a laptop without 3D, or from the title's **Quick read** link, the same day comes as cards.
3. At the finish: your bag against theirs, then **What this run taught you**: your costliest call in one line and what that moment did on every day on record.
4. Open **/report**: the last 7 days, the worst day, and the table of which signals actually predict the next move.
5. Open **/live**: make a call on a real moment happening now. Come back after the grading window to see it graded; it shows on your profile as your live record.
6. Open **/proof** for any run: the price chart with every moment, the wallet on Solscan, the pool on GeckoTerminal, every hint's cutoff and every real trade.
7. Optional: connect Phantom or Solflare (or Google) and sign your score on Solana.

## What is real and what is not

| Part | Status |
|---|---|
| Wallets, trades, prices, holders, liquidity | **Real.** Pulled from the CoinGecko API for real Solana wallets and pools. |
| Each wallet's result ("theirs") | **Real.** Their actual trades replayed on their starting bag. |
| Your result | **Simulated** on the real price path: SELL sells half your tokens, BUY MORE spends half your cash, with slippage from real pool depth. |
| Hints | **Real price data, bought with coins.** All three are always true and get stronger as they cost more: the Clue rules out one wrong lane, Peek shows the real price for the next 30 minutes, the Answer shows where the price really went. The four CoinGecko signals (whales, trader mix, pool liquidity, smart money) read only data from before each moment and appear in the reveal. |
| Identity reveal | **Real signals with their numbers.** Signals, not accusations. Addresses are shortened. |
| Scores | **Recomputed by the server** from your lane timeline. A claimed bag that does not match is rejected. The server checks the math, not who played: signed scores rank first and show the wallet that signed them. |
| Signed scores | **Real mainnet memo transactions.** The player signs, the server pays the fee. |
| The Daily Wallet | **Picked by a scheduled job** every day at 06:00 UTC, no hand touch. A second job at 06:30 UTC backfills older wallet days from the last 30 days. |
| Graded trades (`/mine`) | **Real.** The wallet's own trades from CoinGecko, graded on the real minute price after each one. Cost is the trade's own dollars times the move against it. |
| Edges in the report | **Computed from every wallet day on record**, with the count. "Real edge" needs z of 1.96 or more over 8 or more moments. |
| Live calls | **Real and unknown when you call.** Read from trending pools at that minute; graded on minute candles after the cutoff only. |
| Moment names | **Real, past only.** From the four CoinGecko signals before the moment, or the 15 minute price move into it. Never from what came after (tested). |
| The crowd | **Real plays only.** Counted from runs the server replayed and verified. Runs on someone's own wallet stay out. |
| Trench Profile | **Your own verified runs**, kept per device (or per wallet when signed in). |
| Trench Report | **Market half:** the last 7 days of real wallet days (or a chosen calendar week), plus every day on record for the edge table. **Players half:** every verified run in the same span. Findings need 5 or more calls, the trap line 30. |

## How it works

```mermaid
flowchart LR
  CG[CoinGecko API] --> CUR[Curation job, daily]
  CUR --> PACK[Run Pack: one wallet's day]
  PACK --> GAME[3D run in the browser]
  GAME -->|lane timeline| SRV[Server replays the run]
  SRV --> BOARD[Leaderboard]
  SRV -->|exact memo| SOL[Signed score on Solana]
  PACK --> PROOF["/proof page"]
  SRV -->|each moment named, call valued| REC[Crowd, player, week]
  REC --> FIN[Finish: the costliest call]
  REC --> ME["Trench Profile /me: weak spot"]
  FIN -->|train it| NEXT["/api/next: the real day with most of that moment"]
  ME -->|train it| NEXT
  NEXT --> GAME
  REC --> REP["Trench Report /report"]
  PACK --> LEDGER[Ledger: every wallet day on record]
  LEDGER --> REP
  LEDGER -->|edge per kind of moment| FIN
  CG --> MINE["Grade real trades /mine"]
  MINE --> NEXT
  CG --> LIVE["Live call /live"]
  LIVE -->|graded on the next 90 minutes| ME
```

1. **Curation.** A daily job finds trending Solana tokens with drama, then wallets with several real moments on them. It rebuilds each wallet's day from its trades and scores the day for drama and fairness.
2. **The Run Pack.** One JSON per wallet day: the minute price path, the gates at the wallet's real moments (or market volume spikes), the right lane for each gate (from what the price did until the next decision, 5% threshold), the four signal reads with their cutoffs, the wallet's real trades and its identity.
3. **The run.** 24 real hours become 90 seconds of game time (a little longer on screen, because play slows at each gate). The road tilts with recent price momentum (past only, never the future). Between gates the road has damage levels 0 to 3 (clean, cracked, broken with lava potholes, trench with falling debris), built from the real price fall over the 15 minutes before each moment. Your calls move it one level up or down for the next stretch. Coins add a small game bonus, capped at 5% of the starting bag and kept apart from the trading bag. Early in the day the pack adds a real market moment when the wallet's first move is late, so the first gate comes fast.
4. **The score.** The browser only sends lane switches. The server rebuilds the road from the pack and your calls and replays every gate, hazard and coin on a fixed time grid, so the browser and the server always land on the same bag.
5. **Moments and the crowd.** When a run is verified, `src/pack/moments.ts` names each moment from the pre gate signals, scores the call against the right lane, and values it: the bag after your call against the bag after the right call, both at the price when the next decision came. The run is added to the wallet day's crowd (`/api/crowd/<id>`), the player's record and the week's tally.
6. **Lesson, profile and report.** The finish picks the call that cost the most (`src/game/Lesson.tsx`). `/api/me?key=` and `/api/report?week=` compute the Trench Profile and the Trench Report from the stored records (`src/pack/profile.ts`, `src/pack/report.ts`). Both have share cards: `/api/og/profile/<key>` and `/api/og/report`.
7. **The ledger and the edges.** Every wallet day is summarised into a ledger (`src/data/ledger.ts`). `src/pack/edge.ts` reads each kind of moment against the base rate of all moments with a one sided z test, so a signal is only called an edge with the count behind it. A daily backfill (`src/data/backfill.ts`) adds older wallet days.
8. **Grading a wallet.** `/api/mine` rebuilds up to three of a wallet's busiest token days into packs and `src/pack/grade.ts` grades every real trade in them, finds the costliest habit and the leak to train.
9. **Live calls.** `/api/live` opens a call from trending pools when the last one closes (`src/data/live.ts`), picking the kind of moment players miss most, and grades it on minute candles after the cutoff (`src/pack/live.ts`).
10. **Training.** `/api/next?kind=<moment>` scores every curated wallet day by how many of its moments are that kind and returns the best one you have not just played (`src/data/picks.ts`).

## How CoinGecko API is used

**Why CoinGecko:** one API gives a real wallet's trades, the pool's minute candles, holders, liquidity events, wallet PnL and the day's trending pools, up to 30 days back. Without it, every run would need our own Solana indexer.

| Endpoint | What it does in the game |
|---|---|
| `onchain/networks/solana/trending_pools` | Finds the day's dramatic tokens for the Daily Wallet; picks the pool for each live call; live billboards in the city |
| `onchain/networks/solana/pools/{pool}/trades` | Finds wallets with several real moments on a token |
| `onchain/networks/solana/wallets/{wallet}/trades` | The wallet's real day: every gate, the starting bag, the "theirs" result, own wallet runs; the busiest tokens of any pasted wallet for grading; the backfill |
| `onchain/wallets/{wallet}/pnl` | Identity reveal: Legend (over $25,000 realised profit) and Bot signals (trade count, speed, or trades on a fixed timer) |
| `onchain/networks/solana/pools/{pool}/ohlcv/minute` | The price path: road, gates, outcomes, road damage, coins; the grade of every real trade; the two hours before a live call and the 90 minutes that grade it |
| `onchain/networks/solana/tokens/{token}/trades/range` | Whale Watch, Crowd Check, Liquidity Sonar and Smart Money, read only from before each gate or live call |
| `onchain/networks/solana/tokens/{token}/holders_chart` | Whale Watch holder trend up to the gate |
| `onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity Sonar where the DEX is tracked |
| `onchain/networks/solana/pools/{pool}` | Pool depth for slippage |
| `onchain/networks/solana/tokens/{token}/info` | Token name, image, and the developer address for the Dev card |

The API key stays on the server. Runs read precomputed packs. The daily jobs, wallet grading, live calls and the live billboards call the API from the server, with rate limits and daily caps. The moment names in the finish, the profile and the report are all built from these CoinGecko reads.

## How Solana is used

- **Real wallets, real days.** Every run is a real Solana wallet's trades, with Solscan links on the proof page.
- **Sign in after the first run.** Google or email through Privy (a Solana wallet is made silently) or Phantom. Wallet code only loads after your first run.
- **Signed scores on mainnet.** Your score becomes a Memo program transaction you sign. The server pays the fee and only co signs after checking the transaction is exactly the score memo it prepared. First one: [3Qomqa...tvaxz](https://solscan.io/tx/3QomqabzCPPDaCvcoUfVxFaNB2j4PynfwJgtKuxVeL8nh4NZjKiSto68E8bMpjbbbaAYzjXMDRyAwzyJkXBtvaxz).
- **Live call Blink.** `/api/actions/daily?live=1` shows the live call open now with SELL, HOLD and BUY MORE. The call is signed as a memo and graded with everyone else's.
- **Daily Wallet Blink.** A Solana Action at `/api/actions/daily` (with `/actions.json`): call whether today's wallet ended up or down, signed on chain, and see right away if you were right, then play their day to beat them. Try it in any Blink client, for example [dial.to](https://dial.to/?action=solana-action:https://bagrunner.jdollar.site/api/actions/daily).

## Claims you can check

| Claim | How to check it |
|---|---|
| Signals never use the future | `/proof/<run>` shows each signal's cutoff and the first and last timestamps it read. `app/src/pack/pack.test.ts` floods every gate with fake future data and checks no signal changes. |
| Calls are judged fairly | A lane that cannot trade (SELL with no tokens) plays as HOLD, so it is scored as HOLD. The Clue only ever rules out a lane that is really wrong for your bag. Both checked in `app/src/game/rules.test.ts`. |
| The Answer is the real outcome | `app/src/game/rules.test.ts` checks the Answer always names the lane the real price proved right, that jumps clear holes but never debris, and that the server replays jumps to the same bag. |
| The server decides the score | POST a run to `/api/score` with a different `claimedUsd` and it is refused. See `app/src/pack/verdict.test.ts`. The server checks the math; a signature shows which wallet played. |
| Browser and server agree | `app/src/game/run.test.ts` replays lane switches made between frames and checks the browser stepper and the server land on the same bag, road damage included. |
| Every run is a real day | `/api/pack/<id>` is the full Run Pack. Every wallet trade links to Solscan on `/proof`. |
| Moments never read the future | `app/src/pack/moments.test.ts` flips every gate's outcome and checks no moment's name changes. |
| The report adds up | `app/src/pack/report.test.ts` checks the market half counts every moment once and every signal's fell, flat and rose add up. |
| A profile states only what it can back | `app/src/pack/profile.test.ts`: a weak spot from a single call is marked as a first read, no crowd comparison under 5 calls, no weak spot when every call was right. |
| A grade only charges real moves | `app/src/pack/grade.test.ts`: a trade into a move under 5% costs nothing, a wrong trade costs its own dollars times the move, and right, wrong way and small move add up to every real trade. |
| An edge is only called with enough data | `app/src/pack/edge.test.ts`: fewer than 8 moments is never an edge, and the summaries the edges read match the full packs. |
| A live call can't be graded on what callers saw | `app/src/pack/live.test.ts`: calls are refused at the cutoff and grading ignores every candle before it. |
| The 2D mode is the same run | `app/src/game/read.test.ts`: Quick read is never caught, matches the bag simulation exactly, and its scores verify on the server. |
| A first run reaches real calls | `app/src/game/grace.test.ts`: on every shipped day, a daily run playing every call wrong is never shaken out before gate 3; the server verifies the same rule; the Trenches keep no grace. `app/src/game/pace.test.ts`: the first moment comes within eight seconds on every day, a shake out sells the whole bag and the run goes on, and the server replays it. |
| Scores are signed on Solana | The memo transaction linked above, and the ✍️ mark on signed leaderboard entries. |

## Screenshots

| A wallet's graded trades | The lesson after a run | A live call |
|---|---|---|
| ![A real wallet's trades graded, with its costliest habit and the base rate for that moment](docs/screenshots/grade.png) | ![The finish names the costliest call and offers a real day to train it](docs/screenshots/finish.png) | ![A live call on a trending Solana pool with the real price, the signal, the base rate and SELL, HOLD, BUY MORE](docs/screenshots/live.png) |

## Run it locally

```bash
cd app
cp .env.example .env        # add your CoinGecko API key
npm install
npm run dev                 # http://localhost:3000
npm test                    # 98 tests
```

| Variable | Needed for |
|---|---|
| `COINGECKO_API_KEY` | Building packs (curation, own wallet runs) |
| `BLOB_READ_WRITE_TOKEN` | Scores and packs in Vercel Blob. Without it a local `.data` folder is used. |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Google and email sign in. Phantom works without it. |
| `SOLANA_FEE_PAYER_SECRET` | Signed scores (the server pays memo fees) |
| `CRON_SECRET` | The daily jobs: curation (06:00 UTC) and backfill (06:30 UTC) |
| `SOLANA_RPC_URL`, `NEXT_PUBLIC_SITE_URL` | RPC and links |

Build packs yourself: `npx tsx --env-file=.env scripts/curate.ts 5 --seed`. Add older wallet days: `npx tsx --env-file=.env scripts/backfill.ts 40`, or call `/api/cron/backfill` with `Authorization: Bearer $CRON_SECRET`. The repo ships with real packs in `app/public/packs`, so the game plays without a key.

## Scope and limits

- Your bag is simulated on the real price path with simple rules (half the bag per move). It is a game, not a backtest of any strategy.
- Liquidity events are only tracked by CoinGecko on some Solana DEXes. Elsewhere Liquidity Sonar reads sell pressure from trades, and says so.
- Pool depth for slippage is read when the pack is built, not at each past moment.
- A signed score proves who claimed it. The server recompute proves the number.
- Identity labels are signals from public data, shown with their numbers. They are not accusations.
- The players half of the report is only as big as the week's plays. It says how many calls stand behind each finding and names nothing from fewer than 5.
- A profile lives on one device unless you sign in. Clearing the browser starts a new one.
- Moment names come from simple published rules over CoinGecko data. They describe what the data showed, not why the price moved.
- Grading rebuilds at most three token days per wallet from the last two weeks (30 if it was quiet), so very active wallets are sampled, not covered in full. Results are kept for 6 hours.
- The edge table is only as big as the ledger. It says how many moments stand behind each line and calls nothing an edge under 8.
- A live call is graded on one pool's minute candles. A pool nobody trades in the window counts as a flat move, so HOLD is right.
- Not financial advice. Everything describes past trades, except live calls, which are graded after the fact.

## Credits

- **Runner model:** "X Bot" from Mixamo (Adobe), as shipped in the three.js examples (`examples/models/gltf/Xbot.glb`), used under the Mixamo terms. We refinished it in gloss black with gold joints and added a pack that grows and shrinks with your bag value.
- **Other models** (gate arches, SELL bridge, coin) were made in Blender for this project.
- Type: Archivo Expanded (SIL Open Font License) and Anybody. Sound is generated in the browser.

## Sources

- Bitquery flagged 58.4% of Solana DEX volume ($117.7B of $201.4B, Aug 24 to Sep 22 2026) as circular or bot like: [bitquery.io](https://bitquery.io/blog/solana-volume-numbers-are-a-lie)
- 68.67% of 18.67M pump.fun tokens made their last trade on launch day (CoinGecko study): [Crypto Briefing](https://cryptobriefing.com/pump-fun-token-survival-rate-study/)

## Built with

Next.js 16, React Three Fiber, Three.js, drei, postprocessing, Vercel Blob, Privy, Solana web3.js. The gate arches, SELL bridge and coin were made in Blender. The runner is the Mixamo X Bot (see Credits). Type: Archivo Expanded and Anybody. Sound is generated in the browser.

Built for Long Tail by Superteam Earn and CoinGecko API (Consumer Apps track), December 2026.
