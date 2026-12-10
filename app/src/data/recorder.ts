// The recorder: every few minutes, save pool liquidity, price and large trades for watched tokens.
// CoinGecko keeps only the last 300 trades of a pool, so the Today card's "right now" facts come from our own record.
import { cg } from "./coingecko";
import { readJSON, writeJSON } from "./store";

const NET = "solana";
const KEEP_SEC = 48 * 3600;
/** A trade this size or larger is kept as a large trade. */
export const BIG_USD = 500;
const MAX_TOKENS = 60;

export type Watched = { token: string; pool: string; symbol: string; since: number; why: string };
export type Snapshot = { t: number; reserveUsd: number; priceUsd: number };
export type BigTrade = { t: number; side: "buy" | "sell"; usd: number; wallet: string; tx: string };
export type Record = { token: string; pool: string; symbol: string; snaps: Snapshot[]; big: BigTrade[]; updated: number };

const WATCH_KEY = "rec/watch.json";
const recKey = (token: string) => `rec/t/${token}.json`;

export async function watchList(): Promise<Watched[]> {
  return (await readJSON<Watched[]>(WATCH_KEY)) ?? [];
}

/** Add tokens to the watch list (a connected wallet's holdings, a practice bag, the daily wallet). Newest stay when the list is full. */
export async function watch(items: Omit<Watched, "since">[]): Promise<void> {
  if (!items.length) return;
  const now = Math.floor(Date.now() / 1000);
  const cur = await watchList();
  const by = new Map(cur.map((w) => [w.token, w]));
  for (const it of items) if (!by.has(it.token)) by.set(it.token, { ...it, since: now });
  const all = [...by.values()].sort((a, b) => b.since - a.since).slice(0, MAX_TOKENS);
  await writeJSON(WATCH_KEY, all);
}

export async function readRecord(token: string): Promise<Record | null> {
  return readJSON<Record>(recKey(token));
}

type PoolBody = {
  data: {
    attributes: { reserve_in_usd: string; base_token_price_usd: string; quote_token_price_usd: string };
    relationships: { base_token: { data: { id: string } } };
  };
};
type TradeBody = { data: { attributes: { block_timestamp: string; tx_hash: string; tx_from_address: string; kind: string; volume_in_usd: string; from_token_address: string; to_token_address: string } }[] };

/** One snapshot for one watched token: pool state now plus any new large trades. Pure merge, tested. */
export function mergeRecord(prev: Record | null, w: Watched, snap: Snapshot, trades: BigTrade[], now: number): Record {
  const seen = new Set((prev?.big ?? []).map((b) => `${b.tx}:${b.side}`));
  const big = [...(prev?.big ?? []), ...trades.filter((b) => !seen.has(`${b.tx}:${b.side}`))].filter((b) => b.t >= now - KEEP_SEC).sort((a, b) => a.t - b.t);
  const snaps = [...(prev?.snaps ?? []), snap].filter((s) => s.t >= now - KEEP_SEC);
  return { token: w.token, pool: w.pool, symbol: w.symbol, snaps, big, updated: now };
}

async function recordOne(w: Watched, now: number): Promise<"ok" | "skip"> {
  const [pool, tr] = await Promise.all([
    cg<PoolBody>(`/onchain/networks/${NET}/pools/${w.pool}`, {}),
    cg<TradeBody>(`/onchain/networks/${NET}/pools/${w.pool}/trades`, { trade_volume_in_usd_greater_than: BIG_USD }),
  ]);
  const a = pool.data.attributes;
  const isBase = pool.data.relationships.base_token.data.id.endsWith(w.token);
  const priceUsd = Number(isBase ? a.base_token_price_usd : a.quote_token_price_usd);
  const reserveUsd = Number(a.reserve_in_usd);
  if (!(priceUsd > 0) || !(reserveUsd >= 0)) return "skip";
  const trades: BigTrade[] = tr.data.map(({ attributes: x }) => ({
    t: Math.floor(Date.parse(x.block_timestamp) / 1000),
    side: x.to_token_address === w.token ? "buy" : "sell",
    usd: Math.round(Number(x.volume_in_usd)),
    wallet: x.tx_from_address,
    tx: x.tx_hash,
  }));
  const prev = await readRecord(w.token);
  await writeJSON(recKey(w.token), mergeRecord(prev, w, { t: now, reserveUsd: Math.round(reserveUsd), priceUsd }, trades, now));
  return "ok";
}

/** Run one recording pass over the watch list, a few tokens at a time. */
export async function recordAll(): Promise<{ watched: number; ok: number; failed: number }> {
  const now = Math.floor(Date.now() / 1000);
  const list = await watchList();
  let ok = 0;
  let failed = 0;
  for (let i = 0; i < list.length; i += 6) {
    const rs = await Promise.allSettled(list.slice(i, i + 6).map((w) => recordOne(w, now)));
    for (const r of rs) if (r.status === "fulfilled" && r.value === "ok") ok++;
    else failed++;
  }
  return { watched: list.length, ok, failed };
}

/** One full pass: keep the tokens trending now on the watch list (practice bags pick from them), then record every watched token. */
export async function recordPass() {
  const { trendingPools } = await import("./coingecko");
  const trending = await trendingPools(1).catch(() => []);
  await watch(trending.slice(0, 10).map((p) => ({ token: p.token, pool: p.pool, symbol: p.name.split(" / ")[0], why: "trending" })));
  return recordAll();
}

const LAST_KEY = "rec/last.json";
const EVERY_SEC = 300;

/**
 * Record if the last pass is more than 5 minutes old. Called after responses on busy routes,
 * so the record keeps going whenever anyone plays, even when the scheduled job is late.
 */
export async function recordIfDue(): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const last = await readJSON<{ t: number }>(LAST_KEY);
  if (last && now - last.t < EVERY_SEC) return;
  await writeJSON(LAST_KEY, { t: now });
  await recordPass().catch((e) => console.error("record pass failed", (e as Error).message));
}
