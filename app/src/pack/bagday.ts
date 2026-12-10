// Bagday: a whole wallet's real yesterday as one run. Pure: no network. Unit tested.
//
// The road is "your bag as it started, simply held": every risk holding priced minute by minute.
// The ghost ("real you") is your actual bag through the day, every swap applied at its real time.
// The digest splits the day's change exactly: each holding's own move, plus what your swaps did against holding.
import { labelGates, priceSeries, round2, shortAddr, type Series } from "./build";
import { hintsFor } from "./hints";
import type { Candle, Gate, Lane, Rules, RunPack } from "./types";
import { DEFAULT_RULES } from "./types";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const STABLES = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", // USD1
]);

export type Holding = { token: string; symbol: string; amount: number; priceUsd: number; reserveUsd?: number };
/** One swap: `from` tokens left the wallet, `to` tokens arrived. */
export type Swap = { t: number; from: string; fromAmount: number; to: string; toAmount: number; usd: number; tx: string; fromPrice: number; toPrice: number };
export type TokenPrices = { token: string; symbol: string; pool: string | null; reserveUsd: number; candles: Candle[] };

export type BagDayInput = {
  wallet: string;
  label?: string; // "Your bag" or "Practice bag"
  practice?: boolean;
  /** Hold mode: the run holds today's bag through the day (exact for every wallet). Swaps get their own line, added by the caller. */
  holdMode?: boolean;
  window: { start: number; end: number };
  holdingsNow: Holding[]; // at or after window.end
  swaps: Swap[]; // every swap from window.start until holdingsNow was read
  prices: TokenPrices[]; // minute candles per priced token
  builtAt: number;
};

export type Contribution = { token: string; symbol: string; startUsd: number; endUsd: number; changeUsd: number; changePct: number; bigMove: { t: number; pct: number } | null; pool: string | null };

export type DigestLine = { text: string; source: string; t: number | null; usd: number };

export type BagDay = {
  practice: boolean;
  startUsd: number; // real bag value at the window start
  endUsd: number; // real bag value at the window end
  holdUsd: number; // the starting bag, simply held, at the end
  swapEffectUsd: number; // endUsd - holdUsd: what the swaps did against holding
  swapCount: number;
  contributions: Contribution[]; // biggest first by |change|
  unexplainedUsd: number; // value that left or arrived without a swap (transfers, fees), counted at its start price
  lines: DigestLine[];
  tokensPriced: number;
  tokensFlat: number; // small holdings with no minute history, kept at a flat price
  holdMode: boolean; // true: the run holds today's bag through the day
  swapsTraced: boolean; // true when the swaps line comes from a clean trace
  demo?: boolean; // the public demo wallet: its record shows the owner's real calls
};

const isCash = (t: string) => STABLES.has(t);
/** For the direction of a move, SOL counts as cash: most wallets trade tokens against it. Its value still moves with its price. */
const cashLike = (t: string) => STABLES.has(t) || t === SOL_MINT;

/** Rewind today's holdings through the swaps to the bag at the window start. Negative leftovers mean transfers, not swaps. */
export function startHoldings(now: Holding[], swaps: Swap[], start: number): { amounts: Map<string, number>; shortfall: Map<string, number> } {
  const amounts = new Map<string, number>();
  for (const h of now) amounts.set(h.token, (amounts.get(h.token) ?? 0) + h.amount);
  for (const s of swaps) {
    if (s.t < start) continue;
    amounts.set(s.to, (amounts.get(s.to) ?? 0) - s.toAmount);
    amounts.set(s.from, (amounts.get(s.from) ?? 0) + s.fromAmount);
  }
  const shortfall = new Map<string, number>();
  for (const [k, v] of amounts) {
    if (v < 0) {
      shortfall.set(k, -v);
      amounts.set(k, 0);
    }
  }
  return { amounts, shortfall };
}

/** Minute price series per token over the window. Cash is $1; tokens without candles stay flat at their last known price. */
function priceBook(inp: BagDayInput, tokens: string[]): { at: (token: string, i: number) => number; series: Map<string, Series>; n: number; t0: number } {
  const ref = priceSeries([], inp.window.start, inp.window.end);
  const series = new Map<string, Series>();
  for (const p of inp.prices) if (p.candles.length) series.set(p.token, priceSeries(p.candles, inp.window.start, inp.window.end));
  const flat = new Map<string, number>();
  for (const t of tokens) {
    if (isCash(t) || series.has(t)) continue;
    const h = inp.holdingsNow.find((x) => x.token === t);
    const s = [...inp.swaps].reverse().find((x) => x.to === t || x.from === t);
    flat.set(t, h?.priceUsd || (s ? (s.to === t ? s.toPrice : s.fromPrice) : 0));
  }
  return {
    n: ref.close.length,
    t0: ref.t0,
    series,
    at: (token, i) => (isCash(token) ? 1 : series.has(token) ? series.get(token)!.close[Math.min(i, series.get(token)!.close.length - 1)] : (flat.get(token) ?? 0)),
  };
}

/** The largest 30 minute move in a series, for "its biggest jump came at". */
function biggestMove(s: Series, span = 30): { t: number; pct: number } | null {
  let best: { t: number; pct: number } | null = null;
  for (let i = span; i < s.close.length; i++) {
    const a = s.close[i - span];
    const b = s.close[i];
    if (!(a > 0)) continue;
    const pct = (b / a - 1) * 100;
    if (!best || Math.abs(pct) > Math.abs(best.pct)) best = { t: s.t0 + i * 60, pct };
  }
  return best && Math.abs(best.pct) >= 2 ? { t: best.t, pct: round2(best.pct) } : null;
}

const money = (x: number) => `${x < 0 ? "−" : "+"}$${Math.abs(x) >= 100 ? Math.round(Math.abs(x)).toLocaleString("en-US") : Math.abs(x).toFixed(2)}`;
const pctText = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x) >= 10 ? Math.round(Math.abs(x)) : Math.abs(x).toFixed(1)}%`;
const hhmm = (t: number) => new Date(t * 1000).toISOString().slice(11, 16) + " UTC";

/** Swing moments: the biggest 15 minute moves of the held bag, biggest first. */
function swings(close: number[], t0: number, span = 15): { t: number; size: number }[] {
  // every 15 minute move, biggest first; the caller keeps the ones far enough apart. The moment is where the move starts.
  const out: { t: number; size: number }[] = [];
  for (let i = span; i < close.length; i++) {
    const a = close[i - span];
    if (!(a > 0)) continue;
    out.push({ t: t0 + (i - span) * 60, size: Math.abs(close[i] / a - 1) });
  }
  return out.sort((a, b) => b.size - a.size);
}

export function buildBagDay(inp: BagDayInput, rules: Rules = DEFAULT_RULES): { pack: RunPack; day: BagDay } {
  const { start, end } = inp.window;
  const inWin = inp.swaps.filter((s) => s.t >= start && s.t < end).sort((a, b) => a.t - b.t);
  const { amounts: startAmt, shortfall } = startHoldings(inp.holdingsNow, inp.swaps, start);
  const tokens = [...new Set([...startAmt.keys(), ...inp.swaps.flatMap((s) => [s.from, s.to])])];
  const book = priceBook(inp, tokens);
  const n = book.n;

  // the starting bag, simply held
  const risk = [...startAmt].filter(([t, a]) => !isCash(t) && a > 0);
  const cash0 = [...startAmt].filter(([t]) => isCash(t)).reduce((s, [, a]) => s + a, 0);
  const held = new Array<number>(n).fill(0);
  for (const [t, a] of risk) for (let i = 0; i < n; i++) held[i] += a * book.at(t, i);

  // the real bag: swaps applied at the minute they happened
  const live = new Map(startAmt);
  const real = new Array<number>(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const tEnd = book.t0 + (i + 1) * 60;
    while (k < inWin.length && inWin[k].t < tEnd) {
      const s = inWin[k++];
      live.set(s.from, Math.max(0, (live.get(s.from) ?? 0) - s.fromAmount));
      live.set(s.to, (live.get(s.to) ?? 0) + s.toAmount);
    }
    let v = 0;
    for (const [t, a] of live) if (a > 0) v += a * book.at(t, i);
    real[i] = v;
  }

  const startUsd = held[0] + cash0;
  const holdUsd = held[n - 1] + cash0;
  const endUsd = real[n - 1];

  // the road: the held bag as a price that starts at 1, so tokens x price is dollars
  const units = held[0] > 0 ? held[0] : 0;
  const close = units > 0 ? held.map((v) => v / units) : new Array<number>(n).fill(1);
  const vol = new Array<number>(n).fill(0);
  for (const [t, a] of risk) {
    const s = book.series.get(t);
    if (!s || !(held[0] > 0)) continue;
    const w = (a * book.at(t, 0)) / held[0];
    for (let i = 0; i < n; i++) vol[i] += w * s.vol[i];
  }
  const s: Series = { t0: book.t0, step: 60, close, vol };

  // moments: your own swaps first (biggest first), then the bag's biggest swings
  const gap = rules.minGapMinutes * 60;
  const lo = start + 40 * 60;
  const hi = end - 45 * 60;
  type Plan = { t: number; kind: "wallet" | "volume"; ghost: Lane; ghostUsd: number };
  const plans: Plan[] = [];
  const fits = (t: number) => t >= lo && t <= hi && plans.every((g) => Math.abs(g.t - t) >= gap);
  const clusters: { t: number; usd: number; inRisk: number; outRisk: number }[] = [];
  for (const sw of inWin) {
    const c = clusters[clusters.length - 1];
    const intoRisk = cashLike(sw.from) && !cashLike(sw.to) ? sw.usd : 0;
    const outOfRisk = !cashLike(sw.from) && cashLike(sw.to) ? sw.usd : 0;
    if (c && sw.t - c.t <= rules.clusterMinutes * 60) {
      c.usd += sw.usd;
      c.inRisk += intoRisk;
      c.outRisk += outOfRisk;
    } else clusters.push({ t: sw.t, usd: sw.usd, inRisk: intoRisk, outRisk: outOfRisk });
  }
  for (const c of [...clusters].sort((a, b) => b.usd - a.usd)) {
    if (plans.length >= 6) break;
    const ghost: Lane = c.inRisk > c.outRisk * 1.2 ? 1 : c.outRisk > c.inRisk * 1.2 ? -1 : 0;
    if (fits(c.t)) plans.push({ t: c.t, kind: "wallet", ghost, ghostUsd: round2(c.usd) });
  }
  for (const w of swings(close, s.t0)) {
    if (plans.length >= 6) break;
    if (fits(w.t)) plans.push({ t: w.t, kind: "volume", ghost: 0, ghostUsd: 0 });
  }
  plans.sort((a, b) => a.t - b.t);
  if (plans.length < 3) throw new Error(`only ${plans.length} moments in this bag's day`);

  const labelled = labelGates(plans, s, inp.window, rules);
  const gates: Gate[] = labelled.map((g) => ({ ...g, hints: hintsFor({ gateT: g.t, wallet: inp.wallet, trades: [], holders: [], liquidity: null, rules }) }));

  // contributions: each starting holding's own move, then the swaps
  const contributions: Contribution[] = risk
    .map(([t, a]) => {
      const p0 = book.at(t, 0);
      const p1 = book.at(t, n - 1);
      const sym = inp.holdingsNow.find((h) => h.token === t)?.symbol ?? inp.prices.find((p) => p.token === t)?.symbol ?? shortAddr(t);
      const ser = book.series.get(t);
      return {
        token: t,
        symbol: sym,
        startUsd: round2(a * p0),
        endUsd: round2(a * p1),
        changeUsd: round2(a * (p1 - p0)),
        changePct: p0 > 0 ? round2((p1 / p0 - 1) * 100) : 0,
        bigMove: ser ? biggestMove(ser) : null,
        pool: inp.prices.find((p) => p.token === t)?.pool ?? null,
      };
    })
    .filter((c) => c.startUsd >= 0.5)
    .sort((a, b) => Math.abs(b.changeUsd) - Math.abs(a.changeUsd));
  // two different tokens can share a ticker: add a short address so they read apart
  const dup = new Set(contributions.map((c) => c.symbol).filter((s, i, all) => all.indexOf(s) !== i));
  for (const c of contributions) if (dup.has(c.symbol)) c.symbol = `${c.symbol} (${c.token.slice(0, 4)})`;
  const swapEffectUsd = round2(endUsd - holdUsd);
  let unexplainedUsd = 0;
  for (const [t, a] of shortfall) unexplainedUsd += a * book.at(t, 0);

  const lines: DigestLine[] = [];
  for (const c of contributions.slice(0, 2)) {
    if (Math.abs(c.changeUsd) < 0.5) continue;
    const when = c.bigMove ? ` Its biggest move: ${pctText(c.bigMove.pct)} in 30 minutes to ${hhmm(c.bigMove.t)}.` : "";
    lines.push({ text: `${c.symbol} ${pctText(c.changePct)} ${c.changeUsd >= 0 ? "added" : "took"} ${money(c.changeUsd).slice(1)}.${when}`, source: "CoinGecko minute prices", t: c.bigMove?.t ?? null, usd: c.changeUsd });
  }
  if (inp.holdMode) {
    // the caller adds a swaps line only when the swaps trace cleanly
  } else if (inWin.length) {
    lines.push({
      text: `Your ${inWin.length} swap${inWin.length === 1 ? "" : "s"} ${swapEffectUsd >= 0 ? "made" : "cost"} you ${money(swapEffectUsd).slice(1)} against simply holding.`,
      source: "Your trades, CoinGecko wallet trades",
      t: null,
      usd: swapEffectUsd,
    });
  } else {
    lines.push({ text: "You made no swaps. The market did all the moving.", source: "CoinGecko wallet trades", t: null, usd: 0 });
  }

  const day: BagDay = {
    practice: !!inp.practice,
    startUsd: round2(startUsd),
    endUsd: round2(endUsd),
    holdUsd: round2(holdUsd),
    swapEffectUsd,
    swapCount: inWin.length,
    contributions,
    unexplainedUsd: round2(unexplainedUsd),
    lines,
    tokensPriced: risk.filter(([t]) => book.series.has(t)).length,
    tokensFlat: risk.filter(([t, a]) => !book.series.has(t) && a * book.at(t, 0) >= 1).length,
    holdMode: !!inp.holdMode,
    swapsTraced: !inp.holdMode && inWin.length > 0,
  };

  const date = new Date(start * 1000).toISOString().slice(0, 13).replace("T", "-");
  const label = inp.label ?? (inp.practice ? "Practice bag" : "Your bag");
  // pool depth for slippage: the starting bag's value weighted depth across its priced holdings
  let reserve = 0;
  for (const [t, a] of risk) {
    const p = inp.prices.find((x) => x.token === t);
    if (p && held[0] > 0) reserve += ((a * book.at(t, 0)) / held[0]) * p.reserveUsd;
  }
  const pack: RunPack = {
    v: 1,
    id: `${inp.practice ? "prac" : "bag"}-${inp.wallet.slice(0, 6)}-${date}`,
    builtAt: inp.builtAt,
    wallet: { address: inp.wallet, short: shortAddr(inp.wallet) },
    token: { address: "bag", symbol: label.toUpperCase(), name: label, image: null },
    pool: { address: "", dex: "bag", name: label, reserveUsd: reserve || 5_000_000 },
    window: inp.window,
    prices: { ...s, close: s.close.map(sig), vol: s.vol.map((v) => Math.round(v)) },
    bag: { tokens: units, cash: round2(cash0), startPrice: 1, startUsd: round2(startUsd), tokenPct: startUsd > 0 ? Math.round((units / startUsd) * 100) : 0 },
    rules,
    gates,
    ghost: { trades: [], final: { tokens: 0, cash: 0, usd: round2(endUsd) }, path: real.map((v) => round2(v)) },
    identity: { kind: "trader", title: inp.practice ? "Your practice bag" : "The real you", rule: "Your real swaps, replayed on real prices", receipts: [] },
    drama: 0,
    sources: [
      "GET /onchain/wallets/{wallet}/balances",
      "GET /onchain/networks/solana/wallets/{wallet}/trades",
      "GET /onchain/networks/solana/tokens/{token}/pools",
      "GET /onchain/networks/solana/pools/{pool}/ohlcv/minute",
    ],
    bagday: day,
  };
  return { pack, day };
}

const sig = (x: number) => (x === 0 ? 0 : Number(x.toPrecision(6)));

/**
 * One transaction can list several legs (a routed swap: A to SOL to B, sometimes with two outputs).
 * Net each token across the transaction: hops cancel out, and only tokens that really left or arrived remain.
 * Each arrival is paired with each departure in proportion to dollars, so every token's net amount is kept exactly.
 */
export function collapseSwaps(legs: Swap[]): Swap[] {
  const byTx = new Map<string, Swap[]>();
  for (const l of legs) byTx.set(l.tx, [...(byTx.get(l.tx) ?? []), l]);
  const out: Swap[] = [];
  for (const [tx, ls] of byTx) {
    if (ls.length === 1) {
      out.push(ls[0]);
      continue;
    }
    const net = new Map<string, { amount: number; price: number }>();
    for (const l of ls) {
      const f = net.get(l.from) ?? { amount: 0, price: l.fromPrice };
      net.set(l.from, { amount: f.amount - l.fromAmount, price: f.price || l.fromPrice });
      const g = net.get(l.to) ?? { amount: 0, price: l.toPrice };
      net.set(l.to, { amount: g.amount + l.toAmount, price: g.price || l.toPrice });
    }
    const usd = Math.max(...ls.map((l) => l.usd));
    const real = [...net].map(([token, v]) => ({ token, ...v, usd: v.amount * v.price })).filter((v) => Math.abs(v.usd) > usd * 0.03);
    const outs = real.filter((v) => v.amount < 0);
    const ins = real.filter((v) => v.amount > 0);
    const outUsd = outs.reduce((a, v) => a - v.usd, 0);
    const inUsd = ins.reduce((a, v) => a + v.usd, 0);
    if (!(outUsd > 0) || !(inUsd > 0)) continue;
    for (const i of ins)
      for (const o of outs) {
        const wi = i.usd / inUsd;
        const wo = -o.usd / outUsd;
        out.push({ t: ls[0].t, from: o.token, fromAmount: -o.amount * wi, to: i.token, toAmount: i.amount * wo, usd: round2(Math.max(-o.usd * wi, i.usd * wo)), tx, fromPrice: o.price, toPrice: i.price });
      }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Add the swaps line to a hold mode digest: what yesterday's swaps did against holding the bag you started with. */
export function addSwapLine(day: BagDay, count: number, effectUsd: number) {
  day.swapCount = count;
  day.swapEffectUsd = round2(effectUsd);
  day.swapsTraced = true;
  day.lines.push({
    text: `Your ${count} swap${count === 1 ? "" : "s"} yesterday ${effectUsd >= 0 ? "made" : "cost"} you ${money(effectUsd).slice(1)} against holding what you started with.`,
    source: "Your trades, CoinGecko wallet trades",
    t: null,
    usd: round2(effectUsd),
  });
}

/** A holding whose pool could not absorb selling it: its price is on paper only. */
export const onPaperOnly = (h: Holding) => h.reserveUsd !== undefined && h.amount * h.priceUsd >= 5 && h.reserveUsd < Math.max(1000, h.amount * h.priceUsd * 0.5);

/** Tell the user about holdings that look valuable but cannot be sold for that, and that we left them out. */
export function addPaperLine(day: BagDay, paper: Holding[]) {
  if (!paper.length) return;
  const onPaper = paper.reduce((s, h) => s + h.amount * h.priceUsd, 0);
  const pool = paper.reduce((s, h) => s + (h.reserveUsd ?? 0), 0);
  const names = paper.slice(0, 3).map((h) => h.symbol).join(", ");
  day.lines.push({
    text: `${names}${paper.length > 3 ? ` and ${paper.length - 3} more` : ""} show ${money(onPaper).slice(1)} on paper, but ${paper.length === 1 ? "its pool holds" : "their pools hold"} only ${money(pool).slice(1)}. They cannot be sold for that, so they are left out of your bag.`,
    source: "CoinGecko wallet balances and pool liquidity",
    t: null,
    usd: 0,
  });
}
