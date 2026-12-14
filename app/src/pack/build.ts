// Pure Run Pack building blocks. No network. Unit tested.
import type { Bag, Candle, Gate, Lane, Rules, RunPack, Trade } from "./types";

export const shortAddr = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

// ---------- price series ----------

export type Series = RunPack["prices"];

/** Minute close and volume series over [start, end), filled forward from the candles. */
export function priceSeries(candles: Candle[], start: number, end: number): Series {
  const sorted = [...candles].sort((a, b) => a[0] - b[0]);
  const t0 = Math.floor(start / 60) * 60;
  const n = Math.ceil((end - t0) / 60);
  const close = new Array<number>(n);
  const vol = new Array<number>(n).fill(0);
  // price before the window opens: last candle before start, else the first open
  const before = sorted.filter((c) => c[0] < t0);
  let last = before.length ? before[before.length - 1][4] : sorted.length ? sorted[0][1] : 0;
  const byMinute = new Map<number, Candle>();
  for (const c of sorted) byMinute.set(Math.floor(c[0] / 60) * 60, c);
  for (let i = 0; i < n; i++) {
    const c = byMinute.get(t0 + i * 60);
    if (c) {
      last = c[4];
      vol[i] = c[5];
    }
    close[i] = last;
  }
  return { t0, step: 60, close, vol };
}

/** Price known strictly before time t: the close of the last full minute before t. */
export function priceBefore(s: Series, t: number): number {
  const i = Math.floor((t - s.t0) / 60) - 1;
  return s.close[Math.min(Math.max(i, 0), s.close.length - 1)];
}

/** Price at time t (close of the minute containing t). Used for outcomes, never for hints. */
export function priceAt(s: Series, t: number): number {
  const i = Math.floor((t - s.t0) / 60);
  return s.close[Math.min(Math.max(i, 0), s.close.length - 1)];
}

// ---------- wallet trade clusters ----------

export type Cluster = { t: number; end: number; netTokens: number; buyUsd: number; sellUsd: number; trades: Trade[] };

export function clusterTrades(trades: Trade[], minutes: number): Cluster[] {
  const sorted = [...trades].sort((a, b) => a.t - b.t);
  const out: Cluster[] = [];
  for (const tr of sorted) {
    const cur = out[out.length - 1];
    if (cur && tr.t - cur.end <= minutes * 60) {
      cur.end = tr.t;
      cur.trades.push(tr);
    } else {
      out.push({ t: tr.t, end: tr.t, netTokens: 0, buyUsd: 0, sellUsd: 0, trades: [tr] });
    }
    const c = out[out.length - 1];
    if (tr.side === "buy") {
      c.netTokens += tr.tokenAmount;
      c.buyUsd += tr.usd;
    } else {
      c.netTokens -= tr.tokenAmount;
      c.sellUsd += tr.usd;
    }
  }
  return out;
}

export const clusterLane = (c: Cluster): Lane => (c.netTokens > 0 ? 1 : c.netTokens < 0 ? -1 : 0);

/**
 * Choose the 24 hour window that holds the most wallet moments, with room before the first
 * moment and after the last so each gate has an outcome. The window must end before `now`.
 */
export function chooseWindow(
  clusters: Cluster[],
  now: number,
  opts = { lengthSec: 86400, leadSec: 45 * 60, tailSec: 60 * 60 },
): { start: number; end: number; count: number } | null {
  let best: { start: number; end: number; count: number } | null = null;
  for (const c of clusters) {
    let start = c.t - opts.leadSec;
    let end = start + opts.lengthSec;
    if (end > now) {
      end = now;
      start = end - opts.lengthSec;
    }
    const count = clusters.filter((k) => k.t >= start + opts.leadSec - 1 && k.t <= end - opts.tailSec).length;
    if (count > 0 && (!best || count > best.count)) best = { start, end, count };
  }
  return best;
}

// ---------- gates ----------

/** Minutes where the 10 minute traded volume peaks, biggest first. */
export function volumeSpikes(s: Series, windowMin = 10): { t: number; usd: number }[] {
  const sums: number[] = [];
  let run = 0;
  for (let i = 0; i < s.vol.length; i++) {
    run += s.vol[i];
    if (i >= windowMin) run -= s.vol[i - windowMin];
    sums.push(run);
  }
  const peaks: { t: number; usd: number }[] = [];
  for (let i = windowMin; i < sums.length - 1; i++) {
    if (sums[i] > 0 && sums[i] >= sums[i - 1] && sums[i] > sums[i + 1]) peaks.push({ t: s.t0 + (i + 1) * 60, usd: sums[i] });
  }
  return peaks.sort((a, b) => b.usd - a.usd);
}

export type GatePlan = { t: number; kind: "wallet" | "volume"; ghost: Lane; ghostUsd: number };

/**
 * Pick up to `max` gates: wallet moments first (biggest USD first), then market volume spikes,
 * each at least rules.minGapMinutes from the others and inside the window margins.
 */
export function planGates(
  clusters: Cluster[],
  s: Series,
  window: { start: number; end: number },
  rules: Rules,
  max = 6,
  margins = { lead: 40 * 60, tail: 45 * 60 },
): GatePlan[] {
  const gap = rules.minGapMinutes * 60;
  const lo = window.start + margins.lead;
  const hi = window.end - margins.tail;
  const chosen: GatePlan[] = [];
  const fits = (t: number) => t >= lo && t <= hi && chosen.every((g) => Math.abs(g.t - t) >= gap);
  const wallet = clusters
    .filter((c) => clusterLane(c) !== 0)
    .sort((a, b) => b.buyUsd + b.sellUsd - (a.buyUsd + a.sellUsd));
  for (const c of wallet) {
    if (chosen.length >= max) break;
    if (fits(c.t)) chosen.push({ t: c.t, kind: "wallet", ghost: clusterLane(c), ghostUsd: round2(c.buyUsd + c.sellUsd) });
  }
  // a market moment where the wallet did nothing is a real HOLD for the ghost,
  // but skip spikes that sit on top of a wallet moment we could not use
  const near = (t: number) => clusters.some((c) => Math.abs(c.t - t) < rules.clusterMinutes * 60);
  for (const v of volumeSpikes(s)) {
    if (chosen.length >= max) break;
    if (fits(v.t) && !near(v.t)) chosen.push({ t: v.t, kind: "volume", ghost: 0, ghostUsd: 0 });
  }
  // pacing: the first decision should come within a few seconds of RUN. If no gate falls early in the day,
  // add the biggest real volume spike from that early stretch (it may make a seventh gate).
  const earlyEnd = window.start + EARLY_GATE_MIN * 60;
  const firstT = chosen.length ? Math.min(...chosen.map((g) => g.t)) : Infinity;
  if (firstT > earlyEnd) {
    const early = volumeSpikes(s).find((v) => v.t >= lo && v.t <= earlyEnd && v.t <= firstT - gap && !near(v.t));
    if (early) chosen.push({ t: early.t, kind: "volume", ghost: 0, ghostUsd: 0 });
  }
  return chosen.sort((a, b) => a.t - b.t);
}

/** The first gate should sit within this many real minutes of the day's start (about 6 game seconds). */
export const EARLY_GATE_MIN = 100;

export function laneFromChange(changePct: number, thresholdPct: number): Lane {
  if (changePct <= -thresholdPct) return -1;
  if (changePct >= thresholdPct) return 1;
  return 0;
}

/** Label each gate with what the price did until the next decision (or the window end). */
export function labelGates(plans: GatePlan[], s: Series, window: { start: number; end: number }, rules: Rules) {
  return plans.map((g, i) => {
    const price = priceBefore(s, g.t);
    const nextT = i + 1 < plans.length ? plans[i + 1].t : window.end;
    const nextPrice = priceBefore(s, nextT);
    const changePct = price > 0 ? ((nextPrice - price) / price) * 100 : 0;
    return {
      i,
      t: g.t,
      kind: g.kind,
      price,
      next: { t: nextT, price: nextPrice, changePct: round2(changePct) },
      best: laneFromChange(changePct, rules.laneThresholdPct),
      ghost: g.ghost,
      ghostUsd: g.ghostUsd,
    } satisfies Omit<Gate, "hints">;
  });
}

// ---------- bags ----------

/**
 * The smallest starting bag that can pay for every trade the wallet made in the window:
 * enough tokens to cover every sell and enough cash to cover every buy, in order.
 */
export function startBag(trades: Trade[]): Bag {
  let tok = 0,
    cash = 0,
    minTok = 0,
    minCash = 0;
  for (const tr of [...trades].sort((a, b) => a.t - b.t)) {
    if (tr.side === "buy") {
      tok += tr.tokenAmount;
      cash -= tr.usd;
    } else {
      tok -= tr.tokenAmount;
      cash += tr.usd;
    }
    minTok = Math.min(minTok, tok);
    minCash = Math.min(minCash, cash);
  }
  return { tokens: -minTok, cash: -minCash };
}

/** The real wallet's day: its actual trades replayed on the starting bag. */
export function replayTrades(bag: Bag, trades: Trade[]): Bag {
  let { tokens, cash } = bag;
  for (const tr of trades) {
    if (tr.side === "buy") {
      tokens += tr.tokenAmount;
      cash -= tr.usd;
    } else {
      tokens -= tr.tokenAmount;
      cash += tr.usd;
    }
  }
  // float dust from rebuilt bags
  return { tokens: Math.max(0, tokens), cash: Math.max(0, cash) };
}

/** Price impact share for a trade of `usd` against a pool holding `reserveUsd` (constant product). */
export function impact(usd: number, reserveUsd: number): number {
  if (reserveUsd <= 0) return 0;
  return usd / (usd + reserveUsd / 2);
}

/** Apply a lane choice to a bag at a price, with slippage from pool depth. */
export function applyLane(bag: Bag, lane: Lane, price: number, reserveUsd: number, rules: Rules): Bag {
  if (lane === -1 && bag.tokens > 0) {
    const sellTok = bag.tokens * rules.sellFraction;
    const gross = sellTok * price;
    const got = gross * (1 - impact(gross, reserveUsd));
    return { tokens: bag.tokens - sellTok, cash: bag.cash + got };
  }
  if (lane === 1 && bag.cash > 0) {
    const spend = bag.cash * rules.buyFraction;
    const tok = (spend * (1 - impact(spend, reserveUsd))) / price;
    return { tokens: bag.tokens + tok, cash: bag.cash - spend };
  }
  return bag;
}

export const bagUsd = (b: Bag, price: number) => b.tokens * price + b.cash;

/** The real wallet's bag in dollars at time t: the recorded path for a whole bag (Bagday), else its trades replayed on this token. */
export function ghostUsdAt(p: Pick<RunPack, "bag" | "ghost" | "prices">, t: number): number {
  if (p.ghost.path?.length) {
    const i = Math.floor((t - p.prices.t0) / 60) - 1;
    return p.ghost.path[Math.min(Math.max(i, 0), p.ghost.path.length - 1)];
  }
  return bagUsd(replayTrades({ tokens: p.bag.tokens, cash: p.bag.cash }, p.ghost.trades.filter((x) => x.t <= t)), priceBefore(p.prices, t));
}

/** A lane that cannot trade (sell with no tokens, buy with no cash) plays exactly like HOLD. */
export function effectiveLane(bag: Bag, lane: Lane, price: number): Lane {
  if (lane === -1 && bag.tokens * price < 0.01) return 0;
  if (lane === 1 && bag.cash < 0.01) return 0;
  return lane;
}

/** Right call: the lane leaves the bag where the best lane would, given what the bag holds now. */
export const rightCall = (bag: Bag, lane: Lane, best: Lane, price: number) => effectiveLane(bag, lane, price) === effectiveLane(bag, best, price);

/** The Dump's shake out: the whole bag sold to cash at real time t. */
export function shakeOut(bag: Bag, pack: Pick<RunPack, "prices" | "pool" | "rules">, t: number): Bag {
  return applyLane(bag, -1, priceBefore(pack.prices, t), pack.pool.reserveUsd, { ...pack.rules, sellFraction: 1 });
}

/** The bag just before gate i, after the calls before it and any shake outs (real times) before it. */
export function bagAt(pack: Pick<RunPack, "bag" | "gates" | "pool" | "rules"> & Partial<Pick<RunPack, "prices">>, i: number, lanes: Lane[], shakes: number[] = []): Bag {
  let bag: Bag = { tokens: pack.bag.tokens, cash: pack.bag.cash };
  let s = 0;
  for (let k = 0; k <= i && k < pack.gates.length; k++) {
    for (; s < shakes.length && shakes[s] < pack.gates[k].t; s++) if (pack.prices) bag = shakeOut(bag, pack as Pick<RunPack, "prices" | "pool" | "rules">, shakes[s]);
    if (k === i) break;
    bag = applyLane(bag, (lanes[k] ?? 0) as Lane, pack.gates[k].price, pack.pool.reserveUsd, pack.rules);
  }
  return bag;
}

/**
 * Right or wrong for every played gate, walking the bag so each call is judged on what it could actually do.
 * `shakes` are the real times the Dump shook the runner out; each sells the bag before any later gate.
 */
export function gateRights(pack: Pick<RunPack, "bag" | "gates" | "pool" | "rules"> & Partial<Pick<RunPack, "prices">>, lanes: Lane[], shakes: number[] = []): boolean[] {
  let bag: Bag = { tokens: pack.bag.tokens, cash: pack.bag.cash };
  let s = 0;
  return lanes.map((l, i) => {
    const g = pack.gates[i];
    for (; s < shakes.length && shakes[s] < g.t; s++) if (pack.prices) bag = shakeOut(bag, pack as Pick<RunPack, "prices" | "pool" | "rules">, shakes[s]);
    const lane = (l ?? 0) as Lane;
    const right = rightCall(bag, lane, g.best, g.price);
    bag = applyLane(bag, lane, g.price, pack.pool.reserveUsd, pack.rules);
    return right;
  });
}

export type SimResult = { bags: Bag[]; final: Bag; finalUsd: number; correct: boolean[] };

/** Deterministic run result from lane choices. The server recomputes scores with this. */
export function simulate(pack: Pick<RunPack, "bag" | "gates" | "prices" | "pool" | "rules" | "window">, lanes: Lane[]): SimResult {
  let bag: Bag = { tokens: pack.bag.tokens, cash: pack.bag.cash };
  const bags: Bag[] = [];
  const correct: boolean[] = [];
  pack.gates.forEach((g, i) => {
    const lane = (lanes[i] ?? 0) as Lane;
    correct.push(rightCall(bag, lane, g.best, g.price));
    bag = applyLane(bag, lane, g.price, pack.pool.reserveUsd, pack.rules);
    bags.push(bag);
  });
  const endPrice = priceBefore(pack.prices, pack.window.end);
  return { bags, final: bag, finalUsd: round2(bagUsd(bag, endPrice)), correct };
}

export function drama(p: { gates: Omit<Gate, "hints">[]; startUsd: number; ghostUsd: number; s: Series }): number {
  const moves = p.gates.filter((g) => g.best !== 0).length;
  const walletGates = p.gates.filter((g) => g.kind === "wallet").length;
  const lo = Math.min(...p.s.close.filter((x) => x > 0));
  const hi = Math.max(...p.s.close);
  const range = lo > 0 ? Math.log2(hi / lo) : 0;
  const ghostRet = p.startUsd > 0 ? Math.abs(p.ghostUsd / p.startUsd - 1) : 0;
  return round2(moves * 1.5 + walletGates + Math.min(3, range) * 1.5 + Math.min(2, ghostRet * 2));
}

export const round2 = (x: number) => Math.round(x * 100) / 100;
