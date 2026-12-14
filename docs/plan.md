# Plan

## Goal

Make BAGRUNNER useful to a real Solana trader on their first visit, not only fun to play. A trader should leave knowing which of their trades cost them, the habit behind those trades, whether the signal they reacted to has ever predicted anything, and a way to practise until the habit changes. Every number stays traceable to the CoinGecko API.

## Why a game and not a dashboard

CoinGecko and GeckoTerminal already show prices, pools and trades. A dashboard would repeat them. What they don't do is tell one trader what their own behaviour costs at each kind of moment, or let them practise that moment on real past days with the answer hidden. The game is the practice tool; grading, the report and live calls are what make the practice worth doing.

## What ships

| Part | Where | Status |
|---|---|---|
| Quick read: the same real day as cards, for any browser and for players who want the short version | `/play?mode=read`, `src/game/ReadDay.tsx` | Done |
| WebGL fallback: no 3D, a failed context or a crash in the 3D scene falls back to Quick read, and client errors are logged | `src/game/webgl.ts`, `src/game/Game.tsx` | Done |
| Ledger of every wallet day on record, and a backfill of the last 30 days | `src/data/ledger.ts`, `src/data/backfill.ts` | Done |
| Trench Report on the last 7 days by default, calendar weeks on request | `/report`, `src/data/report.ts` | Done |
| Edge table: each kind of moment against the base rate, with the count and a z test | `src/pack/edge.ts` | Done |
| Grade real trades for any wallet, with a curated trader to try | `/mine`, `src/pack/grade.ts`, `src/data/mine.ts` | Done |
| Base rate shown in lessons, Quick read and the profile; the weak spot weighted toward readable moments | `src/game/Edge.tsx`, `src/pack/profile.ts` | Done |
| Live call graded on the next 90 minutes, also a Solana Action | `/live`, `src/pack/live.ts`, `src/data/live.ts` | Done |
| A daily run can't be caught before gate 3 | `src/game/run.ts` (`GRACE_GATES`) | Done |

## Rules kept

- The API key stays on the server. Every page that shows data credits "Data by CoinGecko".
- Signals read only data stamped before their moment. Live calls are graded only on candles after the cutoff.
- No money is held or moved. Signed calls are memos. Not financial advice.
- Every claim on screen states its count; nothing under the minimum is called a finding or an edge.

## Release steps

Pushes to `master` do not deploy (git deploys are off in `app/vercel.json`).

1. From `app/`: `vercel --prod` with the project's Vercel login.
2. Check the env vars are set in Vercel: `COINGECKO_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, `SOLANA_RPC_URL`, `SOLANA_FEE_PAYER_SECRET`, `NEXT_PUBLIC_PRIVY_APP_ID`, `NEXT_PUBLIC_SITE_URL`.
3. Fill the ledger now rather than waiting for 06:30 UTC: `curl -H "Authorization: Bearer $CRON_SECRET" https://bagrunner.jdollar.site/api/cron/backfill` (about 15 wallet days per call, resumable), or locally `npx tsx --env-file=.env scripts/backfill.ts 40`.
4. Open `/live` once to open the first live call. After that a new call opens whenever the last one closes.
5. Check `/play?gl=0`, `/report`, `/mine` (TRY IT ON A REAL TRADER) and `/live` on a phone.

## Checks

`npx next typegen && npx tsc --noEmit`, `npx eslint src` (0 errors), `npx vitest run` (17 files, 97 tests).
