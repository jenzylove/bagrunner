<div align="center">

# BAGRUNNER

**Take over a real Solana wallet's real day. Outrun the Dump. See if you'd have done better than them.**

[Play it now](https://bagrunner.jdollar.site) · [See the data behind every run](https://bagrunner.jdollar.site/proof) · Data by [CoinGecko API](https://www.coingecko.com/en/api)

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![Three.js](https://img.shields.io/badge/Three.js-React%20Three%20Fiber-white) ![Solana](https://img.shields.io/badge/Solana-mainnet-9945FF) ![CoinGecko](https://img.shields.io/badge/CoinGecko-Analyst%20API-8DC63F) ![Tests](https://img.shields.io/badge/tests-65%20passing-39ff88)

![A run in progress: the runner at a SELL, HOLD, BUY MORE gate](docs/screenshots/gate.png)

</div>

## What it is

BAGRUNNER is a 3D endless runner where every run is one real Solana wallet's real 24 hours, squeezed into about a minute and a half. It is also a daily companion for your own bag.

**Bagday.** Connect your wallet (or paste any address) and the bag you hold now runs through its real yesterday. At the finish, a plain digest says what moved your money, with a time and a source on every line. Then the Today card gives one fact about right now for each holding, and you make your call: SELL, HOLD or BUY MORE. Each call is stamped on Solana the moment you make it and graded 24 hours later against the real price, with the same rule the game uses. Over the days that becomes your real record. A wallet with nothing in it gets a practice bag: $100 of pretend money in a token trending now.

Why it matters: across the curated real wallet days in this repo, real traders called their moves right about 4 times in 10, and most did worse than simply holding (the live count is on the front screen, from `/api/truth`).

You start where that wallet started: its cash and tokens, rebuilt from its own trades. At the real moments in its day, the road splits into **SELL**, **HOLD** and **BUY MORE**. Pick well and you pull away. Pick badly and the Dump, the road collapsing into lava behind you, closes in.

The road is the market. Between the moments it is clean, cracked, broken or a trench, depending on how far the price really fell just before. A wrong call makes the next stretch rougher. A right call makes it smoother. Coins sit where the price rose. They pay for hints and add a small bonus to your score.

At the finish you see your bag against theirs, then reveal the trader: a replay of both runs, and who they really were, a Legend, the Dev, a Bot, Exit Liquidity or just a Trader.

Then you run **your own wallet's** last day and get a Mirror Report: the real you against the game you, in dollars, a habit title from your real trades, and a run that trains your weak spot.

Nothing is bought or sold. No money is held. It is a game built on real data, so the instinct for whales, bots and thin exits is learned by play instead of by losing money.

## Judge fast path (five minutes, no keys, no wallet)

1. Open **https://bagrunner.jdollar.site** and tap **TAP TO START**.
2. The mission screen says who the wallet is and what they held. Tap **RUN** to play today's Daily Wallet.
   - **No wallet? Try a real wallet's yesterday** opens Bagday on a real busy wallet: its run, its digest, and the Today card with live facts. You can make a call from your own device.
   - **RUN YOUR BAG** connects Phantom or Solflare, or takes any pasted address. An empty wallet is offered a practice bag.
3. Swipe or press ← → to switch lanes. Swipe up (or ↑) to jump cracks and potholes; falling debris has to be dodged. Each hit costs ground on the Dump and knocks coins out of your bag. Three hits close together and the Dump has you.
4. Coins buy hints. When a moment is close, tap a hint (or press **1**, **2**, **3**): **Clue** (15 coins) rules out one lane that is really wrong for the bag you hold, **Peek** (25) is the real price for the 30 minutes after it, **Answer** (40) is where the price really went by the next moment. The hinted lane lights up on the road (red for the lane a Clue rules out) and a card says which data it read. Pause any time with the button at the top.
5. Pick a lane at each moment. The game slows down at each gate. Watch the road react: a wrong call breaks the next stretch, a right call smooths it. Watch the Dump's distance at the top right.
6. At the finish: your bag against theirs (on a Bagday run: against simply holding, then the digest and the Today card). Tap **REVEAL THE TRADER** (free, no sign in) for the identity, the replay and the trade table.
7. Open **See the data behind this run** to check every gate, every hint's cutoff and every real trade on Solscan.
8. Optional: **Connect your wallet** (Phantom or Solflare; Google makes one if you have none), save your score on Solana, then **Run your bag**.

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
| Bagday (your bag's yesterday) | **Real.** Your holdings from CoinGecko wallet balances, priced minute by minute through the last 24 hours. The run holds the bag you have now through that day, which is exact for any wallet. |
| What moved it (the digest) | **Real.** Each holding's own move in dollars and its biggest 30 minute move, from minute prices. Your swaps get a line only when every one of them traces cleanly through CoinGecko's trade data. |
| Holdings worth nothing in practice | **Left out and named.** A holding whose pool holds less than half its listed value cannot be sold for that price, so it is not counted, and the digest says so. |
| Today facts | **Real, never a forecast.** Large trades in the last hour from pool trades, the last hour's move, and liquidity changes from our own recorder. |
| Your calls | **Real and stamped on Solana.** A memo transaction with the call, token, price and time, sent by the BAGRUNNER server the moment you call. Graded 24 hours later: a move of 5% or more makes SELL or BUY MORE right, less makes HOLD right. |
| Practice bag | **Pretend money on real prices.** Nothing is bought. |
| The demo wallet | **A real busy wallet.** Its record shows the builder's real calls on it, made daily from Dec 10 2026, each stamped on Solana. |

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
  CG --> BAG[Bagday: your bag's yesterday]
  BAG --> GAME
  BAG --> TODAY[Today card: one fact per holding]
  REC[Recorder, every few minutes] --> TODAY
  TODAY -->|your call| STAMP[Memo stamped on Solana]
  STAMP --> GRADE[Graded 24 hours later]
```

1. **Curation.** A daily job finds trending Solana tokens with drama, then wallets with several real moments on them. It rebuilds each wallet's day from its trades and scores the day for drama and fairness.
2. **The Run Pack.** One JSON per wallet day: the minute price path, the gates at the wallet's real moments (or market volume spikes), the right lane for each gate (from what the price did until the next decision, 5% threshold), the four signal reads with their cutoffs, the wallet's real trades and its identity.
3. **The run.** 24 real hours become 90 seconds of game time (a little longer on screen, because play slows at each gate). The road tilts with recent price momentum (past only, never the future). Between gates the road has damage levels 0 to 3 (clean, cracked, broken with lava potholes, trench with falling debris), built from the real price fall over the 15 minutes before each moment. Your calls move it one level up or down for the next stretch. Coins add a small game bonus, capped at 5% of the starting bag and kept apart from the trading bag. Early in the day the pack adds a real market moment when the wallet's first move is late, so the first gate comes fast.
4. **The score.** The browser only sends lane switches. The server rebuilds the road from the pack and your calls and replays every gate, hazard and coin on a fixed time grid, so the browser and the server always land on the same bag.
5. **Bagday.** `/api/bag` reads your holdings, prices each one with minute candles, and builds a run that holds today's bag through the last 24 hours. Moments are the day's biggest 15 minute moves. The finish shows the digest and the Today card. `/api/practice` does the same for $100 of pretend money in a trending token. A recorder (`/api/cron/record`, run by a scheduled job and after site traffic, at most every 5 minutes) saves pool liquidity, price and large trades for every token in a bag, because CoinGecko keeps only the latest 300 trades of a pool. Its status is public at `/api/record`.
6. **Your own wallet (single token).** The Mirror Report compares your real trades with the best lanes of that day, names the habit (Paper Hands, Top Buyer, Diamond Fool, Bench Warmer or Canary Whisperer), ties each leak to the clue whose data leaned the right way, and has a share card at `/api/og/mirror/<packId>`. **Train your weak spot** (`/play?train=<leak>`) serves a real day whose gates test that habit most, and keeps your progress on your device.

## How CoinGecko API is used

| Endpoint | What it does in the game |
|---|---|
| `onchain/networks/solana/trending_pools` | Finds the day's dramatic tokens for the Daily Wallet; live billboards in the city |
| `onchain/networks/solana/pools/{pool}/trades` | Finds wallets with several real moments on a token |
| `onchain/networks/solana/wallets/{wallet}/trades` | The wallet's real day: every gate, the starting bag, the "theirs" result, own wallet runs |
| `onchain/wallets/{wallet}/pnl` | Identity reveal: Legend and Bot signals |
| `onchain/networks/solana/pools/{pool}/ohlcv/minute` | The price path: road, gates, outcomes, road damage, coins |
| `onchain/networks/solana/tokens/{token}/trades/range` | Whale Watch, Crowd Check, Liquidity Sonar and Smart Money, read only from before each gate |
| `onchain/networks/solana/tokens/{token}/holders_chart` | Whale Watch holder trend up to the gate |
| `onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity Sonar where the DEX is tracked |
| `onchain/networks/solana/pools/{pool}` | Pool depth for slippage |
| `onchain/networks/solana/tokens/{token}/info` | Token name, image, and the developer address for the Dev card |
| `onchain/wallets/{wallet}/balances` | Bagday: every holding in your bag, priced, with pool depth (paper only holdings are spotted here) |
| `onchain/networks/solana/tokens/{token}/pools` | Bagday: each holding's main pool for minute prices |
| `onchain/networks/solana/pools/{pool}` and `/trades` (live) | Today facts and call prices; the recorder's snapshots |

The API key stays on the server. Runs read precomputed packs. The daily job, Bagday and practice builds, the Today card, the recorder and the live billboards call the API, all from the server.

## How Solana is used

- **Real wallets, real days.** Every run is a real Solana wallet's trades, with Solscan links on the proof page.
- **Sign in after the first run.** Google or email through Privy (a Solana wallet is made silently) or Phantom. Wallet code only loads after your first run.
- **Signed scores on mainnet.** Your score becomes a Memo program transaction you sign. The server pays the fee and only co signs after checking the transaction is exactly the score memo it prepared. First one: [3Qomqa...tvaxz](https://solscan.io/tx/3QomqabzCPPDaCvcoUfVxFaNB2j4PynfwJgtKuxVeL8nh4NZjKiSto68E8bMpjbbbaAYzjXMDRyAwzyJkXBtvaxz).
- **Connect your wallet for Bagday.** Phantom or Solflare give the address; the bag is read from Solana through CoinGecko.
- **Calls stamped on Solana.** Every Today call is a mainnet Memo transaction sent the moment you call, so it can never be backdated. First one: [tYLaDB...o8ZA](https://solscan.io/tx/tYLaDBU7WLSEsqmtHPpkEQ9nzWfthGrWofYyHYXYztyXRv9eqcFpZPu7Wi8gxmTh3KbLLarDoVvJHL97w3Eo8ZA).
- **Share any bag as a Blink.** `/api/actions/daily?run=<id>`: a friend calls whether holding made or lost money, signed with their own wallet, then plays your actual day.
- **Daily Wallet Blink.** A Solana Action at `/api/actions/daily` (with `/actions.json`): call whether today's wallet ended up or down, signed on chain with a timestamp, then play it. Try it in any Blink client, for example [dial.to](https://dial.to/?action=solana-action:https://bagrunner.jdollar.site/api/actions/daily).

## Claims you can check

| Claim | How to check it |
|---|---|
| Signals never use the future | `/proof/<run>` shows each signal's cutoff and the first and last timestamps it read. `app/src/pack/pack.test.ts` floods every gate with fake future data and checks no signal changes. |
| Calls are judged fairly | A lane that cannot trade (SELL with no tokens) plays as HOLD, so it is scored as HOLD. The Clue only ever rules out a lane that is really wrong for your bag. Both checked in `app/src/game/rules.test.ts`. |
| The Answer is the real outcome | `app/src/game/rules.test.ts` checks the Answer always names the lane the real price proved right, that jumps clear holes but never debris, and that the server replays jumps to the same bag. |
| The server decides the score | POST a run to `/api/score` with a different `claimedUsd` and it is refused. See `app/src/pack/verdict.test.ts`. The server checks the math; a signature shows which wallet played. |
| Browser and server agree | `app/src/game/run.test.ts` replays lane switches made between frames and checks the browser stepper and the server land on the same bag, road damage included. |
| Every run is a real day | `/api/pack/<id>` is the full Run Pack. Every wallet trade links to Solscan on `/proof`. |
| Scores are signed on Solana | The memo transaction linked above, and the ✍️ mark on signed leaderboard entries. |
| The digest adds up | `app/src/pack/bagday.test.ts` checks every holding's move plus the swaps equals the bag's real change, that holding all the way equals simply holding, and that a routed swap keeps every token's net amount. |
| Paper only holdings are caught | `bagday.test.ts` checks a holding with a $0.04 pool is left out. Real example: a wallet showing $26,381 in two tokens whose pools held $0.15. |
| Calls cannot be backdated | Each call's Solscan link shows the memo with its price and time, written before the outcome existed. |
| The recorder runs | `/api/record` shows the last pass and each watched token's snapshot trail. |

## Screenshots

| | |
|---|---|
| ![The mission screen](docs/screenshots/brief.png) | ![The finish with the replay](docs/screenshots/replay.png) |
| ![A share card](docs/screenshots/card.png) | ![The proof page](docs/screenshots/proof.png) |

## Run it locally

```bash
cd app
cp .env.example .env        # add your CoinGecko API key
npm install
npm run dev                 # http://localhost:3000
npm test                    # 65 tests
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
- Bagday runs the bag you hold now through yesterday. It does not rebuild what you held yesterday, because CoinGecko's trade data misses some legs of routed swaps for active traders (see `docs/spikes/bagday-data.md`). Your swaps get a line only when they trace cleanly.
- Small holdings with no listed pool keep a flat price, and the digest counts them.
- Call stamps are signed by the BAGRUNNER server, so they prove when a call was made, not which person made it. Calls are kept per device.
- The recorder runs when its scheduled job fires and after site traffic. Quiet hours can leave gaps, and the Today card only uses liquidity changes it actually recorded.
- Not financial advice. Verdicts describe past trades only. Today facts describe the last hour, never the future.

## Credits

- **Runner model:** "X Bot" from Mixamo (Adobe), as shipped in the three.js examples (`examples/models/gltf/Xbot.glb`), used under the Mixamo terms. We refinished it in gloss black with gold joints and added a pack that grows and shrinks with your bag value.
- **Other models** (gate arches, SELL bridge, coin) were made in Blender for this project.
- Type: Archivo Expanded (SIL Open Font License) and Anybody. Sound is generated in the browser.

## Sources

- Bitquery flagged 58.4% of Solana DEX volume ($117.7B of $201.4B, Aug 24 to Sep 22 2026) as circular or bot like: [bitquery.io](https://bitquery.io/blog/solana-volume-numbers-are-a-lie)
- 68.67% of 18.67M pump.fun tokens made their last trade on launch day (CoinGecko study): [Crypto Briefing](https://cryptobriefing.com/pump-fun-token-survival-rate-study/)

## Built with

Next.js 16, React Three Fiber, Three.js, drei, postprocessing, Vercel Blob, Privy, Solana web3.js. The gate arches, SELL bridge and coin were made in Blender. The runner is the Mixamo X Bot (see Credits). Type: Archivo Expanded and Anybody. Sound is generated in the browser.

Built for Long Tail by Superteam Earn and CoinGecko API, December 2026.
