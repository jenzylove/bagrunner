// Builds Run Packs from live CoinGecko data: one wallet's real day on one token.
import { chooseWindow, clusterTrades } from "@/pack/build";
import { assemble, planDay, type RawDay } from "@/pack/assemble";
import { DEFAULT_RULES, type RunPack, type Trade } from "@/pack/types";
import {
  holdersChart,
  liquidityEvents,
  minuteCandles,
  poolInfo,
  poolTrades,
  tokenInfo,
  tokenTradesRange,
  trendingPools,
  walletPnl,
  walletRecentTimes,
  walletAnyTrades,
  walletTokenTrades,
} from "./coingecko";

const DAY = 86400;
export const MAJORS = new Set([
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",
  "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
]);

/** Everything about one wallet day, fetched and assembled into a pack. */
export async function buildPack(wallet: string, token: string, opts: { now?: number; lookbackDays?: number; log?: (s: string) => void } = {}): Promise<RunPack> {
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const log = opts.log ?? (() => {});
  const rules = DEFAULT_RULES;
  const all = await walletTokenTrades(wallet, token, now - (opts.lookbackDays ?? 3) * DAY, now, 6);
  if (!all.length) throw new Error("this wallet has no trades on this token in the lookback");
  const win = chooseWindow(clusterTrades(all, rules.clusterMinutes), now);
  if (!win) throw new Error("no 24 hour window fits this wallet's trades");
  const window = { start: win.start, end: win.end };
  const inWin = all.filter((x) => x.t >= window.start && x.t < window.end);

  // price from the pool where the wallet traded this token most
  const byPool = new Map<string, number>();
  for (const x of inWin) byPool.set(x.pool, (byPool.get(x.pool) ?? 0) + x.usd);
  const mainPool = [...byPool].sort((a, b) => b[1] - a[1])[0][0];
  const [tok, pool] = await Promise.all([tokenInfo(token), poolInfo(mainPool)]);
  log(`window ${iso(window.start)} to ${iso(window.end)}, ${inWin.length} wallet trades, pool ${pool.name} (${pool.dex})`);

  const candles = await minuteCandles(mainPool, token, window.start - 2 * 3600, window.end);
  const { plans } = planDay({ walletTrades: all, candles, window }, rules);
  log(`${plans.length} gates planned`);
  if (plans.length < 3) throw new Error(`only ${plans.length} gates in this day`);

  // market trades for each gate's hint window (all before the gate)
  const H = rules.hintWindowMinutes * 60;
  const seen = new Set<string>();
  const marketTrades: Trade[] = [];
  for (const g of plans) {
    const xs = await tokenTradesRange(token, g.t - H, g.t, 4);
    for (const x of xs) {
      const k = `${x.tx}:${x.wallet}:${x.side}:${x.tokenAmount}`;
      if (!seen.has(k)) {
        seen.add(k);
        marketTrades.push(x);
      }
    }
  }
  log(`${marketTrades.length} market trades read for hints`);

  const ageDays = Math.ceil((now - window.start) / DAY) + 1;
  const [holders, liquidity, pnl, recentTradeTimes] = await Promise.all([
    holdersChart(token, ageDays <= 7 ? 7 : 30),
    liquidityEvents(mainPool, window.start - 6 * 3600),
    walletPnl(wallet),
    walletRecentTimes(wallet),
  ]);

  const raw: RawDay = { wallet, token: tok, pool, window, candles, walletTrades: all, marketTrades, holders, liquidity, pnl, recentTradeTimes, builtAt: now };
  return assemble(raw, rules);
}

/** For an own wallet run: the non major token this wallet traded most (by USD) in its latest trades. */
export async function busiestToken(wallet: string, now = Math.floor(Date.now() / 1000)): Promise<string | null> {
  const page = await walletAnyTrades(wallet, now - 3 * DAY, now);
  const by = new Map<string, { usd: number; n: number }>();
  for (const a of page) {
    for (const tok of [a.from_token_address, a.to_token_address]) {
      if (MAJORS.has(tok)) continue;
      const cur = by.get(tok) ?? { usd: 0, n: 0 };
      by.set(tok, { usd: cur.usd + Number(a.volume_in_usd), n: cur.n + 1 });
    }
  }
  const best = [...by].filter(([, v]) => v.n >= 2).sort((a, b) => b[1].usd - a[1].usd)[0];
  return best ? best[0] : null;
}

export type Candidate ={ wallet: string; token: string; symbol: string; dex: string; moments: number; trades: number };

/** The curation agent's first pass: dramatic tokens, then wallets with several real moments on them. */
export async function findCandidates(opts: { pools?: number; walletsPerPool?: number; now?: number; log?: (s: string) => void } = {}): Promise<Candidate[]> {
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const log = opts.log ?? (() => {});
  const pools = (await trendingPools(2))
    .filter((p) => !MAJORS.has(p.token) && p.reserveUsd > 15000)
    .sort((a, b) => Math.abs(b.h24) - Math.abs(a.h24))
    .slice(0, opts.pools ?? 10);
  const out: Candidate[] = [];
  for (const p of pools) {
    const trades = await poolTrades(p.pool);
    const by = new Map<string, { n: number; usd: number }>();
    for (const r of trades) {
      const w = r.attributes.tx_from_address;
      const cur = by.get(w) ?? { n: 0, usd: 0 };
      by.set(w, { n: cur.n + 1, usd: cur.usd + Number(r.attributes.volume_in_usd) });
    }
    const wallets = [...by]
      .filter(([, v]) => v.n <= 12 && v.usd >= 50)
      .sort((a, b) => b[1].usd - a[1].usd)
      .slice(0, opts.walletsPerPool ?? 6)
      .map(([w]) => w);
    for (const w of wallets) {
      try {
        const xs = await walletTokenTrades(w, p.token, now - 2 * DAY, now, 2);
        if (xs.length < 3 || xs.length > 80) continue;
        const cl = clusterTrades(xs, DEFAULT_RULES.clusterMinutes);
        const win = chooseWindow(cl, now);
        if (!win || win.count < 3) continue;
        out.push({ wallet: w, token: p.token, symbol: p.name.split(" / ")[0], dex: p.dex, moments: win.count, trades: xs.length });
        log(`candidate ${w.slice(0, 6)} on ${p.name}: ${win.count} moments, ${xs.length} trades`);
      } catch (e) {
        log(`skip ${w.slice(0, 6)}: ${(e as Error).message}`);
      }
    }
  }
  return out.sort((a, b) => b.moments - a.moments);
}

const iso = (t: number) => new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ");
