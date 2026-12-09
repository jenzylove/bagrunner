<div align="center">

# BAGRUNNER

**Take over a real Solana wallet's real day. Outrun the Dump. See if you'd have done better than them.**

[Play it now](https://bagrunner.jdollar.site) · [See the data behind every run](https://bagrunner.jdollar.site/proof) · Data by [CoinGecko API](https://www.coingecko.com/en/api)

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![Three.js](https://img.shields.io/badge/Three.js-React%20Three%20Fiber-white) ![Solana](https://img.shields.io/badge/Solana-mainnet-9945FF) ![CoinGecko](https://img.shields.io/badge/CoinGecko-Analyst%20API-8DC63F) ![Tests](https://img.shields.io/badge/tests-37%20passing-39ff88)

![A run in progress: the runner at a SELL, HOLD, BUY MORE gate](docs/screenshots/gate.png)

</div>

## What it is

BAGRUNNER is a 3D endless runner where every run is one real Solana wallet's real 24 hours, squeezed into 90 seconds.

You start with that wallet's bag. At the real moments in its day, the road splits into **SELL**, **HOLD** and **BUY MORE**. Pick well and you surge ahead. Pick badly and the Dump, a giant red colossus behind you, closes in. Between the moments, red candle walls stand where the price really fell, and coins sit where it really rose.

At the finish you see your bag against theirs, a replay of both, and who they really were: a Legend, the Dev, a Bot, Exit Liquidity or just a Trader.

Then you run **your own wallet's** last day and get a dollar verdict on your habits.

Nothing is bought or sold. No money is held. It is a game built on real data, so the instinct for whales, bots and thin exits is learned by play instead of by losing money.

## Judge fast path (five minutes, no keys, no wallet)

1. Open **https://bagrunner.jdollar.site**. Today's wallet is waiting as a dossier. Tap **RUN**.
2. Swipe or press ← → to switch lanes. Dodge the red candles.
3. When "Decision ahead" shows, press **1**, **2** or **3** to use a power up. The hint appears in the world and as a card that says which data it read and up to what time.
4. Pick a lane at each moment. Watch the Dump's distance at the top right.
5. At the finish: your bag against theirs, the replay, and "Who were they?" Tap to reveal.
6. Open **See the data behind this run** to check every gate, every hint's cutoff and every real trade on Solscan.
7. Optional: sign in with Google, email or Phantom, sign your score on Solana, then **Now run your own wallet**.

## What is real and what is not

| Part | Status |
|---|---|
| Wallets, trades, prices, holders, liquidity | **Real.** Pulled from the CoinGecko API for real Solana wallets and pools. |
| Each wallet's result ("theirs") | **Real.** Their actual trades replayed on their starting bag. |
| Your result | **Simulated** on the real price path: SELL sells half your tokens, BUY MORE spends half your cash, with slippage from real pool depth. |
| Power up hints | **Real data from before each moment only.** Every hint stores its cutoff and the timestamps it read. |
| Identity reveal | **Real signals with their numbers.** Signals, not accusations. Addresses are shortened. |
| Scores | **Recomputed by the server** from your lane timeline. A claimed bag that does not match is rejected. The server checks the math, not who played: signed scores rank first and show the wallet that signed them. |
| Signed scores | **Real mainnet memo transactions.** The player signs, the server pays the fee. |
| The Daily Wallet | **Picked by a scheduled job** every day at 06:00 UTC, no hand touch. |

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
```

1. **Curation.** A daily job finds trending Solana tokens with drama, then wallets with several real moments on them. It rebuilds each wallet's day from its trades and scores the day for drama and fairness.
2. **The Run Pack.** One JSON per wallet day: the minute price path, the gates at the wallet's real moments (or market volume spikes), the right lane for each gate (from what the price did until the next decision, 5% threshold), the four power up hints with their cutoffs, the wallet's real trades and its identity.
3. **The run.** 24 real hours become 90 seconds. The road tilts with recent price momentum (past only, never the future). The course between gates is built from the same price path.
4. **The score.** The browser only sends lane switches. The server rebuilds the course and replays every gate, wall and coin on a fixed time grid, so the browser and the server always land on the same bag.

## How CoinGecko API is used

| Endpoint | What it does in the game |
|---|---|
| `onchain/networks/solana/trending_pools` | Finds the day's dramatic tokens for the Daily Wallet; live billboards in the city |
| `onchain/networks/solana/pools/{pool}/trades` | Finds wallets with several real moments on a token |
| `onchain/networks/solana/wallets/{wallet}/trades` | The wallet's real day: every gate, the starting bag, the "theirs" result, own wallet runs |
| `onchain/wallets/{wallet}/pnl` | Identity reveal: Legend and Bot signals |
| `onchain/networks/solana/pools/{pool}/ohlcv/minute` | The price path: road, gates, outcomes, red candle walls, coin rows |
| `onchain/networks/solana/tokens/{token}/trades/range` | Whale Watch, Crowd Check, Liquidity Sonar and Smart Money, read only from before each gate |
| `onchain/networks/solana/tokens/{token}/holders_chart` | Whale Watch holder trend up to the gate |
| `onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity Sonar where the DEX is tracked |
| `onchain/networks/solana/pools/{pool}` | Pool depth for slippage |
| `onchain/networks/solana/tokens/{token}/info` | Token name, image, and the developer address for the Dev card |

The API key stays on the server. Runs read precomputed packs. Only the daily job, own wallet builds and the live billboards call the API, all from the server.

## How Solana is used

- **Real wallets, real days.** Every run is a real Solana wallet's trades, with Solscan links on the proof page.
- **Sign in after the first run.** Google or email through Privy (a Solana wallet is made silently) or Phantom. Wallet code only loads after your first run.
- **Signed scores on mainnet.** Your score becomes a Memo program transaction you sign. The server pays the fee and only co signs after checking the transaction is exactly the score memo it prepared. First one: [3Qomqa...tvaxz](https://solscan.io/tx/3QomqabzCPPDaCvcoUfVxFaNB2j4PynfwJgtKuxVeL8nh4NZjKiSto68E8bMpjbbbaAYzjXMDRyAwzyJkXBtvaxz).
- **Run your own wallet.** Your last 3 days on Solana become a run, ending in a dollar verdict on your habits.
- **Daily Wallet Blink.** A Solana Action at `/api/actions/daily` (with `/actions.json`): call whether today's wallet ended up or down, signed on chain with a timestamp, then play it. Try it in any Blink client, for example [dial.to](https://dial.to/?action=solana-action:https://bagrunner.jdollar.site/api/actions/daily).

## Claims you can check

| Claim | How to check it |
|---|---|
| Hints never use the future | `/proof/<run>` shows each hint's cutoff and the first and last timestamps it read. `app/src/pack/pack.test.ts` floods every gate with fake future data and checks no hint changes. |
| The server decides the score | POST a run to `/api/score` with a different `claimedUsd` and it is refused. See `app/src/pack/verdict.test.ts`. The server checks the math; a signature shows which wallet played. |
| Browser and server agree | `app/src/game/run.test.ts` replays lane switches made between frames and checks the browser stepper and the server land on the same bag. |
| Every run is a real day | `/api/pack/<id>` is the full Run Pack. Every wallet trade links to Solscan on `/proof`. |
| Scores are signed on Solana | The memo transaction linked above, and the ✍️ mark on signed leaderboard entries. |

## Screenshots

| | |
|---|---|
| ![Today's wallet dossier](docs/screenshots/brief.png) | ![The finish with the replay](docs/screenshots/replay.png) |
| ![A share card](docs/screenshots/card.png) | ![The proof page](docs/screenshots/proof.png) |

## Run it locally

```bash
cd app
cp .env.example .env        # add your CoinGecko API key
npm install
npm run dev                 # http://localhost:3000
npm test                    # 37 tests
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
- Not financial advice. Verdicts describe past trades only.

## Sources

- Bitquery flagged 58.4% of Solana DEX volume ($117.7B of $201.4B, Aug 24 to Sep 22 2026) as circular or bot like: [bitquery.io](https://bitquery.io/blog/solana-volume-numbers-are-a-lie)
- 68.67% of 18.67M pump.fun tokens made their last trade on launch day (CoinGecko study): [Crypto Briefing](https://cryptobriefing.com/pump-fun-token-survival-rate-study/)

## Built with

Next.js 16, React Three Fiber, Three.js, drei, postprocessing, Vercel Blob, Privy, Solana web3.js. Hero models made in Blender. Type: Bungee and Anybody. Sound is generated in the browser.

Built for Long Tail by Superteam Earn and CoinGecko API, December 2026.
