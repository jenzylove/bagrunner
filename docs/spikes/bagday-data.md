# Spike: can CoinGecko data build "your bag's yesterday"?

Date: Dec 10 2026. Script: `app/scripts/bagday.ts` (real API, Analyst key). Eight real wallets: busy traders, routing bots, a small holder and a fresh wallet.

## Questions and answers

| Question | Answer | Evidence |
|---|---|---|
| Can we read a wallet's holdings? | **Yes.** `/onchain/wallets/{address}/balances?networks=solana` returns every holding priced, with 24h change and pool depth. Balances can lag the chain by about an hour (`last_updated_at`). | HfuVaf: 25 holdings, $570. G9gmk9: 123 holdings, $37,952. Fresh wallet: 0 holdings. |
| Minute prices for each holding? | **Yes** for any token with a listed pool: top pool from `/tokens/{t}/pools`, minute candles from `/pools/{p}/ohlcv/minute` (1000 per call, busy pools need 2 calls for 24 hours). | 10 of 10 top holdings priced on 7iRo63. |
| Can we rebuild yesterday's starting bag from the swaps? | **Not reliably for active traders.** Routed swaps list one leg per hop and some legs are missing (they run through pools CoinGecko does not list), so rewinding invents or loses holdings. After collapsing each transaction to its net in and out, 3 of 4 active wallets still had over 15% of the bag unexplained. | HfuVaf: cbBTC received $1,603, sent $874, holds $0. |
| Is every listed holding really worth its price? | **No.** Some holdings show large values on paper but their pool holds cents. | CEtc9Y: STONK and SPCX show $26,381; their pools hold $0.15. |
| Fresh wallet? | Empty, as expected: it needs the practice bag. | 3bpDPk: 0 holdings, 0 trades. |

## Decisions (built into `src/pack/bagday.ts` and `src/data/bagday.ts`)

1. **The run holds the bag you have now through yesterday.** Exact for every wallet, no reconstruction.
2. **Your swaps get one line, only when they trace cleanly** (every transaction collapsed to its net in and out, under 15% of the bag unexplained). Otherwise no swap claim is made.
3. **Paper only holdings are left out and named:** a holding whose pool holds less than half its value (or under $1,000) is not counted, and the digest says so.
4. **Tiny or flat bags** (under $5, or under 0.5% movement all day) go to the practice bag instead of an empty run.
5. **"Real you" comes from the Today calls**, logged and graded the next day against our own recorded prices, not from reconstructed history.

## Sample output (hold mode, real wallet 7iRo63, Dec 10)

- Bag $1,802.58 to $2,413.90.
- POLYBEAR +72% added $506. Its biggest move: +54% in 30 minutes to 03:04 UTC.
- BOBO (2xNq) +23% added $67.24. Its biggest move: +7.7% in 30 minutes to 19:23 UTC.
- Six moments at the bag's biggest 15 minute moves.

API cost: about 4 to 25 calls per wallet, 3 to 6 seconds.
