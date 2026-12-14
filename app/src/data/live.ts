// Live Call storage and the two jobs behind it: open a new call from a live moment, and grade calls whose window closed.
// Both run lazily when someone reads /api/live (and from the daily cron), so no extra schedule is needed.
import { priceSeries } from "@/pack/build";
import { hintsFor } from "@/pack/hints";
import {
  addLiveCall,
  canCall,
  gradeDue,
  gradeLive,
  liveRecord,
  liveWindow,
  pickLive,
  retally,
  type LiveCall,
  type LivePlayer,
  type LiveRecord,
  type LiveSummary,
} from "@/pack/live";
import { isoWeek, mergeWeeks, momentOf, moveInto, type MomentKind } from "@/pack/moments";
import { DEFAULT_RULES, type Lane, type Trade } from "@/pack/types";
import { holdersChart, liquidityEvents, minuteCandles, tokenInfo, tokenTradesRange, trendingPools } from "./coingecko";
import { getWeek } from "./crowd";
import { dailyCap } from "./limits";
import { MAJORS } from "./runpack";
import { readJSON, writeJSON } from "./store";

type LiveIndex = { current: string | null; recent: LiveSummary[]; openingAt?: number };
const INDEX = "live/index.json";
const callKey = (id: string) => `live/calls/${id}.json`;
const playerKey = (k: string) => `live/players/${k}.json`;
const RECENT = 300;
const OPENS_PER_DAY = 40;
const SCAN = 4; // trending pools read per open

const now = () => Math.floor(Date.now() / 1000);
const idOf = (t: number) => `live-${new Date(t * 1000).toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;

export const getLiveIndex = async (): Promise<LiveIndex> => (await readJSON<LiveIndex>(INDEX)) ?? { current: null, recent: [] };
export const getLiveCall = (id: string) => (/^live-\d{12}$/.test(id) ? readJSON<LiveCall>(callKey(id)) : Promise.resolve(null));

const summaryOf = (c: LiveCall): LiveSummary => ({
  id: c.id,
  t: c.t,
  symbol: c.token.symbol,
  kind: c.kind,
  best: c.result?.best ?? null,
  changePct: c.result?.changePct ?? null,
  calls: c.tally[0] + c.tally[1] + c.tally[2],
});

async function saveSummary(c: LiveCall) {
  const idx = await getLiveIndex();
  const recent = [summaryOf(c), ...idx.recent.filter((s) => s.id !== c.id)].sort((a, b) => b.t - a.t).slice(0, RECENT);
  await writeJSON(INDEX, { ...idx, recent });
}

/** Kinds of moment players got wrong most often over the last two weeks, from the weekly tallies. */
async function missesByKind(): Promise<Partial<Record<MomentKind, number>>> {
  const t = now();
  const w = mergeWeeks("2w", await Promise.all([getWeek(isoWeek(t)), getWeek(isoWeek(t - 7 * 86400))]));
  const out: Partial<Record<MomentKind, number>> = {};
  for (const [k, v] of Object.entries(w?.byMoment ?? {})) if (v) out[k as MomentKind] = v.calls - v.right;
  return out;
}

/** Read one trending pool as a moment at time t: the same signals the game shows, from data stamped before t. */
async function readMoment(p: { pool: string; token: string; name: string; dex: string; reserveUsd: number }, t: number) {
  const rules = DEFAULT_RULES;
  const H = rules.hintWindowMinutes * 60;
  const [candles, trades, holders, liquidity] = await Promise.all([
    minuteCandles(p.pool, p.token, t - 2 * 3600, t),
    tokenTradesRange(p.token, t - H, t, 2).catch(() => [] as Trade[]),
    holdersChart(p.token, 7),
    liquidityEvents(p.pool, t - 6 * 3600).catch(() => null),
  ]);
  const past = candles.filter((c) => c[0] + 60 <= t); // whole minutes that closed before t
  if (past.length < 20) return null;
  const prices = priceSeries(past, t - 2 * 3600, t);
  const hints = hintsFor({ gateT: t, wallet: "", trades: trades.filter((x) => x.t < t), holders, liquidity, rules });
  const kind = momentOf({ prices }, { t, hints });
  const strength = Math.max(0, ...Object.values(hints).map((h) => (h.lean === 1 || h.lean === -1 ? h.strength : 0)));
  return { p, t, prices, hints, kind, strength, price: past[past.length - 1][4], movePct: Math.round(moveInto({ prices }, t) * 10) / 10 };
}

/** Open a new live call from the trending pools. Returns null when nothing readable was found or today's cap is used. */
export async function openLive(t = now(), log: (s: string) => void = () => {}): Promise<LiveCall | null> {
  if (!(await dailyCap("live-open", OPENS_PER_DAY))) return null;
  const pools = (await trendingPools(1)).filter((x) => !MAJORS.has(x.token) && x.reserveUsd >= 30_000);
  const seen = new Set<string>();
  const reads: NonNullable<Awaited<ReturnType<typeof readMoment>>>[] = [];
  const misses = await missesByKind();
  for (const p of pools) {
    if (reads.length >= SCAN || seen.has(p.token)) continue;
    seen.add(p.token);
    try {
      const r = await readMoment(p, t);
      if (r) reads.push(r);
      log(`${p.name}: ${r ? r.kind : "too few candles"}`);
      // stop early once a signal at a kind players miss is found
      if (r && r.kind !== "quiet" && (misses[r.kind] ?? 0) > 0) break;
    } catch (e) {
      log(`${p.name}: ${(e as Error).message}`);
    }
  }
  const pick = pickLive(reads, misses);
  if (!pick) return null;
  const tok = await tokenInfo(pick.p.token);
  const w = liveWindow(t);
  const call: LiveCall = {
    v: 1,
    id: idOf(t),
    t,
    ...w,
    token: { address: tok.address, symbol: tok.symbol, name: tok.name, image: tok.image },
    pool: { address: pick.p.pool, name: pick.p.name, dex: pick.p.dex, reserveUsd: pick.p.reserveUsd },
    price: pick.price,
    movePct: pick.movePct,
    path: { t0: pick.prices.t0, close: pick.prices.close },
    kind: pick.kind,
    hints: pick.hints,
    tally: [0, 0, 0],
    result: null,
    sources: [
      "/onchain/networks/solana/trending_pools",
      "/onchain/networks/solana/pools/{pool}/ohlcv/minute",
      "/onchain/networks/solana/tokens/{token}/trades/range",
      "/onchain/networks/solana/tokens/{token}/holders_chart",
      "/onchain/networks/solana/pools/{pool}/liquidity_events",
      "/onchain/networks/solana/tokens/{token}/info",
    ],
  };
  await writeJSON(callKey(call.id), call);
  const idx = await getLiveIndex();
  await writeJSON(INDEX, { current: call.id, recent: [summaryOf(call), ...idx.recent.filter((s) => s.id !== call.id)].slice(0, RECENT) });
  log(`opened ${call.id}: ${call.token.symbol}, ${call.kind}`);
  return call;
}

/** Grade one call if its window has closed. */
export async function gradeCall(c: LiveCall, t = now()): Promise<LiveCall> {
  if (!gradeDue(c, t)) return c;
  const candles = await minuteCandles(c.pool.address, c.token.address, c.cutoff, c.end + 60);
  const graded: LiveCall = { ...c, result: gradeLive(candles, c.cutoff, c.end, t) };
  await writeJSON(callKey(c.id), graded);
  await saveSummary(graded);
  return graded;
}

/** Grade every ungraded call in the index whose window has closed (a few per read). */
export async function gradeOpen(t = now(), max = 4) {
  const idx = await getLiveIndex();
  const due = idx.recent.filter((s) => s.best === null && t >= liveWindow(s.t).end + 300).slice(0, max);
  for (const s of due) {
    const c = await getLiveCall(s.id);
    if (c) await gradeCall(c, t).catch((e) => console.error("live grade failed", s.id, (e as Error).message));
  }
}

/**
 * The call to show now. If the current one has stopped taking calls, open the next one.
 * A short lock stops two readers opening two calls at once.
 */
export async function currentLive(opts: { open?: boolean } = {}): Promise<{ current: LiveCall | null; previous: LiveCall | null }> {
  const t = now();
  const idx = await getLiveIndex();
  let current = idx.current ? await getLiveCall(idx.current) : null;
  let previous: LiveCall | null = null;
  if (current && !canCall(current, t)) {
    previous = current;
    current = null;
  }
  if (!current && opts.open !== false && (!idx.openingAt || t - idx.openingAt > 90)) {
    await writeJSON(INDEX, { ...idx, openingAt: t });
    try {
      current = await openLive(t);
    } catch (e) {
      console.error("live open failed", (e as Error).message);
    }
    if (!current) await writeJSON(INDEX, { ...(await getLiveIndex()), openingAt: undefined });
  }
  if (previous) previous = await gradeCall(previous, t).catch(() => previous);
  if (!previous) {
    const last = (await getLiveIndex()).recent.find((s) => s.id !== current?.id);
    previous = last ? await getLiveCall(last.id) : null;
  }
  return { current, previous };
}

export async function getLivePlayer(key: string) {
  return readJSON<LivePlayer>(playerKey(key));
}

/** Take a call. Refused after the cutoff. A second call on the same moment replaces the first. */
export async function takeLiveCall(key: string, id: string, lane: Lane): Promise<{ ok: true; call: LiveCall } | { ok: false; error: string; status: number }> {
  const c = await getLiveCall(id);
  if (!c) return { ok: false, error: "That live call was not found.", status: 404 };
  if (!canCall(c, now())) return { ok: false, error: "Calls on this moment are closed. The next one is open now.", status: 409 };
  const { player, changed } = addLiveCall(await getLivePlayer(key), key, id, lane, now());
  const next: LiveCall = { ...c, tally: retally(c.tally, lane, changed) };
  await Promise.all([writeJSON(playerKey(key), player), writeJSON(callKey(id), next)]);
  await saveSummary(next);
  return { ok: true, call: next };
}

export async function getLiveRecord(key: string): Promise<LiveRecord> {
  const [p, idx] = await Promise.all([getLivePlayer(key), getLiveIndex()]);
  return liveRecord(p, idx.recent);
}
