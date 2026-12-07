# Spike: do the CoinGecko endpoints return real Solana data?

Run 7 Dec 2026, 22:33 UTC, Analyst key, live Solana mainnet data.

**Question:** can every Run Pack input come from CoinGecko, on Solana, for a real wallet day?

| Endpoint | Result | Verdict |
|---|---|---|
| `trending_pools` (solana, 24h) | 200, 20 pools in about 1 s | Works: candidate source |
| `pools/{pool}/ohlcv/minute` | 200, 1000 candles (16.7 h on a busy pool); `before_timestamp` 30 days back also returns 1000 | Works: price path, paginate back with `before_timestamp` |
| `pools/{pool}/trades` | 200, latest 300 trades with wallet, side, amounts, USD volume, `is_anomalous` | Works |
| `pools/{pool}/trades/range` | 200 with `from`/`to` as `YYYY-MM-DDTHH:MM` (seconds are rejected); 100 per page plus `next_cursor` | Works: full window by cursor |
| `tokens/{token}/trades/range` | 200 for windows 7 days and 30 days ago | Works: past days are reachable, so Daily Wallets can come from any recent day |
| `pools/{pool}/liquidity_events` | 200 on **pumpswap** and **meteora-damm-v2**; 400 "not tracked" on orca, meteora DLMM, raydium CLMM, humidifi, hadron, manifest, byreal | Partial: Liquidity Sonar uses events where tracked, and falls back to current pool depth plus trade flow elsewhere. The pack records which source it used |
| `tokens/{token}/top_traders` | 200, 10 traders with realized and unrealized PnL | Works, but it is a "now" snapshot: used only for the identity reveal, never for a hint |
| `tokens/{token}/top_holders` | 200, ranked holders with labels (LP marked) | Works, "now" snapshot: reveal only |
| `tokens/{token}/holders_chart` | 200, holder count every about 15 minutes | Works: Whale Watch trend up to the gate time |
| `networks/solana/wallets/{addr}/trades` | 200, 100 per page, pool, dex, side, amounts, timestamps; supports `from`, `to`, `token`, cursor | Works: the core of every run |
| `wallets/{addr}/pnl?networks=solana` | 200, realized and unrealized PnL totals plus per token stats | Works: identity, and Smart Money from earlier days |

**Gotchas found**
- Time range params take `YYYY-MM-DDTHH:MM` or unix seconds, not ISO with seconds and `Z`.
- Busy bot wallets have over a million tokens in PnL; the curation agent must skip obvious bots for the Daily Wallet (they are still good "A Bot" reveals).
- Trades come newest first; build packs by walking cursors back to the window start.

**Verdict:** green. Every Run Pack input is available from CoinGecko on Solana. Liquidity events are limited to pumpswap and Meteora DAMM v2 pools, which is where most volatile wallet days happen; other pools use the depth fallback.
