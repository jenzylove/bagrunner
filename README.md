<div align="center">

<img src="docs/media/brand/mark.svg" width="84" alt="BAGRUNNER mark" />

# BAGRUNNER

**Can you beat the Solana trenches? Run a real wallet's real day, then see the data: who you were up against, how you call each kind of moment, and where everyone gets fooled.**

[Play it now](https://bagrunner.jdollar.site) · [This week's Trench Report](https://bagrunner.jdollar.site/report) · [The data behind every run](https://bagrunner.jdollar.site/proof) · Data by [CoinGecko API](https://www.coingecko.com/en/api)

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![Three.js](https://img.shields.io/badge/Three.js-React%20Three%20Fiber-white) ![Solana](https://img.shields.io/badge/Solana-mainnet-9945FF) ![CoinGecko](https://img.shields.io/badge/CoinGecko-Analyst%20API-8DC63F) ![Tests](https://img.shields.io/badge/tests-73%20passing-39ff88)

[![Live](https://img.shields.io/badge/live-bagrunner.jdollar.site-ffc83d)](https://bagrunner.jdollar.site) [![Built for Long Tail](https://img.shields.io/badge/built%20for-Long%20Tail%20%C2%B7%20Superteam%20x%20CoinGecko-14F195)](https://superteam.fun/earn) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE) [![X](https://img.shields.io/badge/X-%40dollar782-black)](https://x.com/dollar782)

![A run in progress: the runner on a rainy night road, with the Clue, Peek and Answer hints](docs/screenshots/gate.png)

</div>

## Start here

| | |
|---|---|
| Play | [bagrunner.jdollar.site](https://bagrunner.jdollar.site): tap to start, then RUN. No wallet, no sign up |
| This week's finding | [The Trench Report](https://bagrunner.jdollar.site/report) |
| Your pattern | [Your Trench Profile](https://bagrunner.jdollar.site/me), fills in after one run |
| Check the data | [/proof](https://bagrunner.jdollar.site/proof): every gate, every hint's cutoff, every real trade on Solscan |
| Five minute walk through | [Judge fast path](#judge-fast-path-five-minutes-no-keys-no-wallet) |
| Run it yourself | [Run it locally](#run-it-locally) |

## What it is

BAGRUNNER is a game that teaches you to read the Solana trenches on real data. Built for the **Consumer Apps** track: no wallet, no sign up, no crypto knowledge needed to play.

**1. Play.** Every run is one real Solana wallet's real 24 hours, squeezed into about a minute and a half of a 3D endless runner. You start with the smallest bag that could pay for every trade that wallet really made that day (usually cash). At the real moments of its day the road splits into **SELL**, **HOLD** and **BUY MORE**. Pick well and you pull away. Pick badly and the Dump, the road collapsing behind you, closes in. At the finish you see your bag against theirs and reveal who they were: a Legend, the Dev, a Bot, Exit Liquidity or a plain Trader.

**2. See every moment.** Each moment is named from CoinGecko data stamped before it: whales selling, a bot pump, liquidity being pulled, proven winners buying, or a fresh drop. The finish lists each one with your call, what it cost, how every other player called it, and what the price really did next.

**3. Your Trench Profile** (`/me`). Every run adds to it, no wallet needed. Where you stand (your calls right against everyone's), your pattern by kind of moment ("when whales are selling, you buy more 67% of the time and are right 1 of 4 times; it cost you 15% of your bags"), and a next real day picked to test that weak spot. It has its own share card.

**4. The weekly Trench Report** (`/report`). Two halves, sample sizes always shown:
- **The market**, from CoinGecko: the week's real wallet days, how often their trading left them worse off than doing nothing, who those wallets were, and what the price did next after each kind of moment, against the rate for all moments. The wallet days come from the day's most volatile trending Solana pools, so they describe active traders in hot tokens, not the average holder.
- **The players**, from every verified run: where players get fooled, what they read best, and how often they beat a real wallet. Calls made after buying a hint are left out, so the numbers show reading, not paid answers.

The loop: play a real day → your profile updates → see your pattern → the next run tests it → your calls feed the week's report → share either one. Each week there is a new report and new wallets.

Nothing is bought or sold. No money is held. Not financial advice.

## Judge fast path (five minutes, no keys, no wallet)

1. Open **https://bagrunner.jdollar.site**. The title shows this week's finding. Tap **TAP TO START**, then **NEXT** and **RUN** to play today's wallet.
2. Swipe or press ← → to switch lanes, swipe up (or ↑) to jump holes and slabs. Coins buy hints: **Clue** (15), **Peek** (25), **Answer** (40), keys **1** to **3**.
3. At the finish: your bag against theirs, then **Every moment of this run**: what the data showed before each moment, your call, the crowd's call and the price after. Tap **REVEAL THE TRADER** for who they were and the replay.
4. Tap **YOUR TRENCH PROFILE** to see your pattern and the next run that tests it.
5. Tap **THIS WEEK'S REPORT** for the market half and the players half.
6. Open **/proof** to check every gate, every hint's cutoff and every real trade on Solscan.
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
| The Daily Wallet | **Picked by a scheduled job** every day at 06:00 UTC, no hand touch. |
| Moment names | **Real, past only.** From the four CoinGecko signals before the moment, or the 15 minute price move into it. Never from what came after (tested). |
| The crowd | **Real plays only.** Counted from runs the server replayed and verified. Runs on someone's own wallet stay out. |
| Trench Profile | **Your own verified runs**, kept per device (or per wallet when signed in). |
| Trench Report | **Market half:** the week's curated real wallet days. **Players half:** every verified run that week. Findings need 5 or more calls. |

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
  REC --> FIN[Finish: every moment vs the crowd]
  REC --> ME["Trench Profile /me"]
  REC --> REP["Trench Report /report"]
  PACK --> REP
```

1. **Curation.** A daily job finds trending Solana tokens with drama, then wallets with several real moments on them. It rebuilds each wallet's day from its trades and scores the day for drama and fairness.
2. **The Run Pack.** One JSON per wallet day: the minute price path, the gates at the wallet's real moments (or market volume spikes), the right lane for each gate (from what the price did until the next decision, 5% threshold), the four signal reads with their cutoffs, the wallet's real trades and its identity.
3. **The run.** 24 real hours become 90 seconds of game time (a little longer on screen, because play slows at each gate). The road tilts with recent price momentum (past only, never the future). Between gates the road has damage levels 0 to 3 (clean, cracked, broken with lava potholes, trench with falling debris), built from the real price fall over the 15 minutes before each moment. Your calls move it one level up or down for the next stretch. Coins add a small game bonus, capped at 5% of the starting bag and kept apart from the trading bag. Early in the day the pack adds a real market moment when the wallet's first move is late, so the first gate comes fast.
4. **The score.** The browser only sends lane switches. The server rebuilds the road from the pack and your calls and replays every gate, hazard and coin on a fixed time grid, so the browser and the server always land on the same bag.
5. **Moments and the crowd.** When a run is verified, `src/pack/moments.ts` names each moment from the pre gate signals, scores the call against the right lane, and values it: the bag after your call against the bag after the right call, both at the price when the next decision came. The run is added to the wallet day's crowd (`/api/crowd/<id>`), the player's record and the week's tally.
6. **Profile and report.** `/api/me?key=` and `/api/report?week=` compute the Trench Profile and the Trench Report from those records (`src/pack/profile.ts`, `src/pack/report.ts`). Both have share cards: `/api/og/profile/<key>` and `/api/og/report`.

## How CoinGecko API is used

| Endpoint | What it does in the game |
|---|---|
| `onchain/networks/solana/trending_pools` | Finds the day's dramatic tokens for the Daily Wallet; live billboards in the city |
| `onchain/networks/solana/pools/{pool}/trades` | Finds wallets with several real moments on a token |
| `onchain/networks/solana/wallets/{wallet}/trades` | The wallet's real day: every gate, the starting bag, the "theirs" result, own wallet runs |
| `onchain/wallets/{wallet}/pnl` | Identity reveal: Legend (over $25,000 realised profit) and Bot signals (trade count, speed, or trades on a fixed timer) |
| `onchain/networks/solana/pools/{pool}/ohlcv/minute` | The price path: road, gates, outcomes, road damage, coins |
| `onchain/networks/solana/tokens/{token}/trades/range` | Whale Watch, Crowd Check, Liquidity Sonar and Smart Money, read only from before each gate |
| `onchain/networks/solana/tokens/{token}/holders_chart` | Whale Watch holder trend up to the gate |
| `onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity Sonar where the DEX is tracked |
| `onchain/networks/solana/pools/{pool}` | Pool depth for slippage |
| `onchain/networks/solana/tokens/{token}/info` | Token name, image, and the developer address for the Dev card |

The API key stays on the server. Runs read precomputed packs. The daily job and the live billboards call the API from the server. The moment names in the finish, the profile and the report are all built from these CoinGecko reads.

## How Solana is used

- **Real wallets, real days.** Every run is a real Solana wallet's trades, with Solscan links on the proof page.
- **Sign in after the first run.** Google or email through Privy (a Solana wallet is made silently) or Phantom. Wallet code only loads after your first run.
- **Signed scores on mainnet.** Your score becomes a Memo program transaction you sign. The server pays the fee and only co signs after checking the transaction is exactly the score memo it prepared. First one: [3Qomqa...tvaxz](https://solscan.io/tx/3QomqabzCPPDaCvcoUfVxFaNB2j4PynfwJgtKuxVeL8nh4NZjKiSto68E8bMpjbbbaAYzjXMDRyAwzyJkXBtvaxz).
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
| A profile states only what it can back | `app/src/pack/profile.test.ts`: no weak spot from fewer than 2 calls, no crowd comparison under 5 calls. |
| Scores are signed on Solana | The memo transaction linked above, and the ✍️ mark on signed leaderboard entries. |

## Screenshots

| The front door | The weekly Trench Report | Every moment of a run |
|---|---|---|
| ![Title screen with this week's finding](docs/screenshots/title.png) | ![The Trench Report](docs/screenshots/report.png) | ![The finish, moment by moment](docs/screenshots/finish.png) |

## Run it locally

```bash
cd app
cp .env.example .env        # add your CoinGecko API key
npm install
npm run dev                 # http://localhost:3000
npm test                    # 73 tests
```

| Variable | Needed for |
|---|---|
| `COINGECKO_API_KEY` | Building packs (curation, own wallet runs) |
| `BLOB_READ_WRITE_TOKEN` | Scores and packs in Vercel Blob. Without it a local `.data` folder is used. |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Google and email sign in. Phantom works without it. |
| `SOLANA_FEE_PAYER_SECRET` | Signed scores (the server pays memo fees) |
| `CRON_SECRET` | The daily curation job |
| `SOLANA_RPC_URL`, `NEXT_PUBLIC_SITE_URL` | RPC and links |

Build packs yourself: `npx tsx --env-file=.env scripts/curate.ts 5 --seed`. The repo ships with real packs in `app/public/packs`, so the game plays without a key.

## Scope and limits

- Your bag is simulated on the real price path with simple rules (half the bag per move). It is a game, not a backtest of any strategy.
- Liquidity events are only tracked by CoinGecko on some Solana DEXes. Elsewhere Liquidity Sonar reads sell pressure from trades, and says so.
- Pool depth for slippage is read when the pack is built, not at each past moment.
- A signed score proves who claimed it. The server recompute proves the number.
- Identity labels are signals from public data, shown with their numbers. They are not accusations.
- The players half of the report is only as big as the week's plays. It says how many calls stand behind each finding and names nothing from fewer than 5.
- A profile lives on one device unless you sign in. Clearing the browser starts a new one.
- Moment names come from simple published rules over CoinGecko data. They describe what the data showed, not why the price moved.
- Not financial advice. Everything describes past trades only.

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
