// The market half of the weekly Trench Report: what the real wallet days of the week show, from CoinGecko data only. Pure, unit tested.
import { bagUsd, priceBefore } from "./build";
import { MOMENT_KINDS, momentOf, type MomentKind } from "./moments";
import type { PlayersHalf } from "./profile";
import type { IdentityKind, Lane, RunPack } from "./types";

export type SignalRead = { kind: MomentKind; moments: number; fell: number; rose: number; flat: number; medianMovePct: number };
/** Fewer moments than this and a signal is shown faded, as too few to read. */
export const MIN_SIGNAL_MOMENTS = 8;

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export type MarketHalf = {
  wallets: number;
  identities: Partial<Record<IdentityKind, number>>;
  holdWon: number; // wallet days where doing nothing (keeping the starting bag, often all cash) beat the real trades
  traderMoves: number;
  traderRight: number;
  signals: SignalRead[];
  base: { moments: number; fell: number; rose: number; flat: number }; // every moment of the week, to read each signal against
  horizonMin: number; // median minutes from a moment to the next decision, the window "next" covers
  worst: { packId: string; symbol: string; wallet: string; identity: string; lostUsd: number; lostPct: number } | null;
  moments: number;
};

/** One wallet day boiled down to what the report reads: a few hundred bytes instead of a 50 KB pack. */
export type DaySummary = {
  id: string;
  start: number;
  symbol: string;
  wallet: string;
  /** the full wallet address, so the backfill can read the same wallet's other days */
  address: string;
  identity: { kind: IdentityKind; title: string };
  startUsd: number;
  holdUsd: number;
  theirUsd: number;
  /** per moment: time, kind, best lane, the move to the next decision, the wallet's lane (null for a market moment), minutes to the next decision */
  moments: { t: number; kind: MomentKind; best: Lane; chg: number; ghost: Lane | null; horizonMin: number }[];
};

export function summarize(p: RunPack): DaySummary {
  return {
    id: p.id,
    start: p.window.start,
    symbol: p.token.symbol,
    wallet: p.wallet.short,
    address: p.wallet.address,
    identity: { kind: p.identity.kind, title: p.identity.title },
    startUsd: p.bag.startUsd,
    holdUsd: bagUsd({ tokens: p.bag.tokens, cash: p.bag.cash }, priceBefore(p.prices, p.window.end)),
    theirUsd: p.ghost.final.usd,
    moments: p.gates.map((g) => ({
      t: g.t,
      kind: momentOf(p, g),
      best: g.best,
      chg: Math.round(g.next.changePct * 10) / 10,
      ghost: g.kind === "wallet" ? g.ghost : null,
      horizonMin: Math.round(((p.gates[g.i + 1]?.t ?? p.window.end) - g.t) / 60),
    })),
  };
}

export const marketHalf = (packs: RunPack[]) => marketHalfOf(packs.map(summarize));

export function marketHalfOf(days: DaySummary[]): MarketHalf | null {
  if (!days.length) return null;
  const identities: Partial<Record<IdentityKind, number>> = {};
  const sig = new Map<MomentKind, { n: number; fell: number; rose: number; flat: number; moves: number[] }>();
  const base = { moments: 0, fell: 0, rose: 0, flat: 0 };
  const horizons: number[] = [];
  let holdWon = 0;
  let traderMoves = 0;
  let traderRight = 0;
  let moments = 0;
  let worst: MarketHalf["worst"] = null;
  for (const d of days) {
    identities[d.identity.kind] = (identities[d.identity.kind] ?? 0) + 1;
    if (d.holdUsd > d.theirUsd) holdWon++;
    const lost = d.holdUsd - d.theirUsd;
    if (lost > 0 && (!worst || lost / (d.startUsd || 1) > worst.lostPct / 100))
      worst = { packId: d.id, symbol: d.symbol, wallet: d.wallet, identity: d.identity.title, lostUsd: Math.round(lost), lostPct: Math.round((lost / (d.startUsd || 1)) * 100) };
    for (const g of d.moments) {
      moments++;
      horizons.push(g.horizonMin);
      if (g.ghost !== null && g.ghost !== 0) {
        traderMoves++;
        if (g.ghost === g.best) traderRight++;
      }
      const s = sig.get(g.kind) ?? { n: 0, fell: 0, rose: 0, flat: 0, moves: [] };
      s.n++;
      base.moments++;
      if (g.best === -1) (s.fell++, base.fell++);
      else if (g.best === 1) (s.rose++, base.rose++);
      else (s.flat++, base.flat++);
      s.moves.push(g.chg);
      sig.set(g.kind, s);
    }
  }
  const signals: SignalRead[] = MOMENT_KINDS.filter((k) => sig.has(k)).map((k) => {
    const s = sig.get(k)!;
    return { kind: k, moments: s.n, fell: s.fell, rose: s.rose, flat: s.flat, medianMovePct: Math.round(median(s.moves) * 10) / 10 };
  });
  return { wallets: days.length, identities, holdWon, traderMoves, traderRight, signals: signals.sort((a, b) => b.moments - a.moments), base, horizonMin: Math.round(median(horizons)), worst, moments };
}

/** The players' trap leads the report only with this many calls behind it: fewer is noise, not a finding. */
export const HEADLINE_MIN_CALLS = 30;

/** The one line the report leads with: the strongest finding with enough data behind it. `span` ends each line, e.g. "this week" or "in the last 7 days". */
export function headlineOf(m: MarketHalf | null, pl: PlayersHalf | null, span = "this week"): string | null {
  const lines: { score: number; text: string }[] = [];
  if (pl?.trap && pl.trap.accuracy < 50 && pl.trap.calls >= HEADLINE_MIN_CALLS)
    lines.push({ score: 100 - pl.trap.accuracy, text: `Players got "${TRAP_NAME[pl.trap.kind]}" right only ${pl.trap.accuracy}% of the time ${span}, across ${pl.trap.calls} calls.` });
  if (m && m.wallets >= 3 && m.holdWon / m.wallets >= 0.5) lines.push({ score: Math.round((m.holdWon / m.wallets) * 100), text: `Trading left ${m.holdWon} of ${m.wallets} wallets in hot Solana tokens worse off than doing nothing ${span}.` });
  if (m && m.traderMoves >= 10) lines.push({ score: 100 - Math.round((m.traderRight / m.traderMoves) * 100), text: `Real wallets called ${m.traderRight} of ${m.traderMoves} moves right ${span}.` });
  return lines.sort((a, b) => b.score - a.score)[0]?.text ?? null;
}

const TRAP_NAME: Record<MomentKind, string> = {
  whales_selling: "whales selling",
  whales_buying: "whales buying",
  bot_pump: "bot pumps",
  real_buyers: "real buyers piling in",
  sellers_rush: "sellers rushing out",
  exit_thinning: "liquidity being pulled",
  smart_selling: "winners selling",
  smart_buying: "winners buying",
  after_drop: "a fresh drop",
  after_pump: "a fresh pump",
  quiet: "quiet moments",
};
