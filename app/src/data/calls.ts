// Today's calls: one plain fact per holding about right now, your SELL / HOLD / BUY MORE call on it,
// stamped on Solana when you make it, and graded 24 hours later against the real price (the game's own rule).
import { laneFromChange } from "@/pack/build";
import { DEFAULT_RULES, type Lane } from "@/pack/types";
import { cg } from "./coingecko";
import { readRecord } from "./recorder";
import { readJSON, writeJSON } from "./store";
import { stampMemo } from "./memo";

const NET = "solana";
const HOUR = 3600;
export const GRADE_AFTER = 24 * HOUR;

export type Fact = { token: string; symbol: string; pool: string; priceUsd: number; line: string; source: string };
export type Call = {
  id: string;
  owner: string;
  token: string;
  symbol: string;
  pool: string;
  lane: Lane;
  t: number;
  price: number;
  memoTx: string | null;
  packId: string | null;
  graded: { t: number; price: number; pct: number; best: Lane; right: boolean } | null;
};

type PoolBody = { data: { attributes: { base_token_price_usd: string; quote_token_price_usd: string; price_change_percentage?: { h1?: string } }; relationships: { base_token: { data: { id: string } } } } };
type TradesBody = { data: { attributes: { block_timestamp: string; volume_in_usd: string; to_token_address: string } }[] };

const money = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const pctText = (x: number) => `${x >= 0 ? "up" : "down"} ${Math.abs(x) >= 10 ? Math.round(Math.abs(x)) : Math.abs(x).toFixed(1)}%`;

/** The price of `token` in `pool` right now, plus its change over the last hour. */
export async function poolPrice(pool: string, token: string): Promise<{ price: number; h1: number | null }> {
  const b = await cg<PoolBody>(`/onchain/networks/${NET}/pools/${pool}`, {}, { cacheSec: 60 });
  const a = b.data.attributes;
  const isBase = b.data.relationships.base_token.data.id.endsWith(token);
  const h1 = a.price_change_percentage?.h1;
  return { price: Number(isBase ? a.base_token_price_usd : a.quote_token_price_usd), h1: isBase && h1 != null ? Number(h1) : null };
}

/** One fact about right now for a holding: liquidity leaving, large sellers, large buyers, or the last hour's move. Never a forecast. */
export async function factFor(t: { token: string; symbol: string; pool: string }, now = Math.floor(Date.now() / 1000)): Promise<Fact> {
  const [{ price, h1 }, trades, rec] = await Promise.all([
    poolPrice(t.pool, t.token),
    cg<TradesBody>(`/onchain/networks/${NET}/pools/${t.pool}/trades`, { trade_volume_in_usd_greater_than: 500 }, { cacheSec: 120 }).catch(() => ({ data: [] }) as TradesBody),
    readRecord(t.token).catch(() => null),
  ]);
  const base = { token: t.token, symbol: t.symbol, pool: t.pool, priceUsd: price };
  // liquidity, from our own recorder: needs snapshots at least 45 minutes apart in the last hour and a half
  const snaps = (rec?.snaps ?? []).filter((s) => s.t >= now - 1.5 * HOUR);
  if (snaps.length >= 2 && snaps[snaps.length - 1].t - snaps[0].t >= 45 * 60 && snaps[0].reserveUsd > 0) {
    const ch = (snaps[snaps.length - 1].reserveUsd / snaps[0].reserveUsd - 1) * 100;
    const mins = Math.round((snaps[snaps.length - 1].t - snaps[0].t) / 60);
    if (Math.abs(ch) >= 5) return { ...base, line: `${t.symbol} pool liquidity is ${pctText(ch)} in the last ${mins} minutes.`, source: "Recorded by BAGRUNNER from CoinGecko pool data" };
  }
  // large trades in the last hour (CoinGecko keeps the latest 300)
  const recent = trades.data.map((x) => x.attributes).filter((a) => Date.parse(a.block_timestamp) / 1000 >= now - HOUR);
  const sells = recent.filter((a) => a.to_token_address !== t.token);
  const buys = recent.filter((a) => a.to_token_address === t.token);
  const sellUsd = sells.reduce((s, a) => s + Number(a.volume_in_usd), 0);
  const buyUsd = buys.reduce((s, a) => s + Number(a.volume_in_usd), 0);
  if (sellUsd >= 2000 && sellUsd > buyUsd * 1.5) return { ...base, line: `Large sellers took ${money(sellUsd)} out of ${t.symbol} in the last hour (${sells.length} trades over $500).`, source: "CoinGecko pool trades" };
  if (buyUsd >= 2000 && buyUsd > sellUsd * 1.5) return { ...base, line: `Large buyers put ${money(buyUsd)} into ${t.symbol} in the last hour (${buys.length} trades over $500).`, source: "CoinGecko pool trades" };
  if (h1 !== null) return { ...base, line: `${t.symbol} is ${Math.abs(h1) < 0.5 ? "flat" : pctText(h1)} in the last hour${recent.length ? `, with ${money(sellUsd + buyUsd)} in large trades` : ", with no large trades"}.`, source: "CoinGecko pool data" };
  return { ...base, line: `${t.symbol} has had no large trades in the last hour.`, source: "CoinGecko pool trades" };
}

const callsKey = (owner: string) => `calls/${owner}.json`;
export const readCalls = async (owner: string) => (await readJSON<Call[]>(callsKey(owner))) ?? [];

/** Make a call at today's real price and stamp it on Solana, so it can never be backdated. */
export async function makeCall(owner: string, t: { token: string; symbol: string; pool: string }, lane: Lane, packId: string | null, now = Math.floor(Date.now() / 1000)): Promise<Call> {
  const calls = await readCalls(owner);
  const open = calls.find((c) => c.token === t.token && !c.graded && now - c.t < 12 * HOUR);
  if (open) throw new Error(`You already called ${t.symbol} today. It is graded ${new Date((open.t + GRADE_AFTER) * 1000).toISOString().slice(11, 16)} UTC tomorrow.`);
  const { price } = await poolPrice(t.pool, t.token);
  if (!(price > 0)) throw new Error("We could not read the price right now. Try again in a minute.");
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const word = lane === -1 ? "SELL" : lane === 1 ? "BUY_MORE" : "HOLD";
  let memoTx: string | null = null;
  try {
    memoTx = await stampMemo(`BAGRUNNER call v1 id=${id} token=${t.token} lane=${word} price=${price.toPrecision(6)} t=${now}`);
  } catch (e) {
    console.error("call stamp failed", (e as Error).message);
  }
  const call: Call = { id, owner, token: t.token, symbol: t.symbol, pool: t.pool, lane, t: now, price, memoTx, packId, graded: null };
  await writeJSON(callsKey(owner), [...calls, call].slice(-200));
  return call;
}

type OhlcvBody = { data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } } };

/** The token's price at time t (close of the minute candle at or just before it). */
async function priceAt(pool: string, token: string, t: number): Promise<number | null> {
  const b = await cg<OhlcvBody>(`/onchain/networks/${NET}/pools/${pool}/ohlcv/minute`, { aggregate: 1, limit: 30, before_timestamp: t + 60, token, currency: "usd" }, { cacheSec: 86400 });
  const list = b.data.attributes.ohlcv_list.filter((c) => c[0] <= t).sort((a, z) => z[0] - a[0]);
  return list.length ? Number(list[0][4]) : null;
}

/** Grade every call that is at least 24 hours old: the game's rule, a 5% move picks SELL or BUY MORE, smaller means HOLD. */
export async function gradeCalls(owner: string, now = Math.floor(Date.now() / 1000)): Promise<Call[]> {
  const calls = await readCalls(owner);
  let changed = false;
  for (const c of calls) {
    if (c.graded || now - c.t < GRADE_AFTER) continue;
    const at = c.t + GRADE_AFTER;
    const p = await priceAt(c.pool, c.token, at).catch(() => null);
    if (!p) continue;
    const pct = (p / c.price - 1) * 100;
    const best = laneFromChange(pct, DEFAULT_RULES.laneThresholdPct);
    c.graded = { t: at, price: p, pct: Math.round(pct * 10) / 10, best, right: c.lane === best };
    changed = true;
  }
  if (changed) await writeJSON(callsKey(owner), calls);
  return calls;
}

export function record(calls: Call[]) {
  const graded = calls.filter((c) => c.graded);
  return { graded: graded.length, right: graded.filter((c) => c.graded!.right).length, waiting: calls.length - graded.length };
}
