// Grade a wallet's real trades: each buy and sell against what the price did next, named by the kind of
// moment it was made in, and summed into the one habit that cost the most. Pure, unit tested.
import { edgeFor, type Edge } from "./edge";
import { MOMENT_LABEL, momentOf, type MomentKind } from "./moments";
import type { Lane, RunPack } from "./types";
import { leakOf, type LeakKind } from "./verdict";

export type GradedTrade = {
  packId: string;
  symbol: string;
  t: number;
  /** -1 sold, 1 bought */
  lane: -1 | 1;
  usd: number; // dollars the wallet traded at this moment
  kind: MomentKind;
  best: Lane;
  chg: number; // the price move from this trade to the next decision, percent
  nextT: number;
  right: boolean;
  leak: LeakKind | null;
  /** dollars this trade's size gained or missed on that move: a wrong trade's cost is positive */
  costUsd: number;
};

export type KindGrade = { kind: MomentKind; trades: number; right: number; sold: number; bought: number; costUsd: number };

export type Habit = { kind: MomentKind; lane: -1 | 1; trades: number; wrong: number; costUsd: number; edge: Edge | null };

export type Grade = {
  trades: GradedTrade[];
  days: { packId: string; symbol: string; start: number }[];
  total: number;
  right: number;
  /** trades the price moved 5% or more against; the rest of the wrong ones met a move too small to matter, where holding did as well */
  against: number;
  costUsd: number; // dollars the wrong trades cost on the moves that followed
  byKind: KindGrade[];
  habit: Habit | null; // the costliest (kind of moment, side) pair with at least two wrong trades, or the costliest one
  worst: GradedTrade[]; // up to 3 costliest wrong trades
  leak: LeakKind | null; // the leak to train first
  weeks: { thisWeek: { trades: number; right: number }; lastWeek: { trades: number; right: number } };
};

const WEEK = 7 * 86400;

export function gradeTrades(packs: RunPack[], now: number, edges: Edge[] = []): Grade {
  const trades: GradedTrade[] = [];
  for (const p of packs)
    for (const g of p.gates) {
      if (g.kind !== "wallet" || g.ghost === 0) continue;
      const lane = g.ghost as -1 | 1;
      const right = lane === g.best;
      const move = Math.abs(g.next.changePct) / 100;
      // selling before a rise misses the rise on what was sold; buying before a fall loses the fall on what was bought.
      // A sell before a fall or a buy before a rise saved or made that much. A flat move costs nothing either way.
      const signed = g.best === 0 ? 0 : right ? -g.ghostUsd * move : g.ghostUsd * move;
      trades.push({
        packId: p.id,
        symbol: p.token.symbol,
        t: g.t,
        lane,
        usd: Math.round(g.ghostUsd),
        kind: momentOf(p, g),
        best: g.best,
        chg: Math.round(g.next.changePct * 10) / 10,
        nextT: g.next.t,
        right,
        leak: leakOf(lane, g.best),
        costUsd: Math.round(signed * 100) / 100,
      });
    }
  trades.sort((a, b) => b.t - a.t);

  const kinds = new Map<MomentKind, KindGrade>();
  const pairs = new Map<string, Habit>();
  for (const x of trades) {
    const k = kinds.get(x.kind) ?? { kind: x.kind, trades: 0, right: 0, sold: 0, bought: 0, costUsd: 0 };
    k.trades++;
    if (x.right) k.right++;
    if (x.lane === -1) k.sold++;
    else k.bought++;
    k.costUsd += Math.max(0, x.costUsd);
    kinds.set(x.kind, k);
    const key = `${x.kind}:${x.lane}`;
    const h = pairs.get(key) ?? { kind: x.kind, lane: x.lane, trades: 0, wrong: 0, costUsd: 0, edge: edgeFor(edges, x.kind) };
    h.trades++;
    if (!x.right && x.best !== 0) h.wrong++;
    h.costUsd += Math.max(0, x.costUsd);
    pairs.set(key, h);
  }
  const habits = [...pairs.values()].filter((h) => h.wrong > 0).map((h) => ({ ...h, costUsd: Math.round(h.costUsd) }));
  const habit = habits.filter((h) => h.wrong >= 2).sort((a, b) => b.costUsd - a.costUsd)[0] ?? habits.sort((a, b) => b.costUsd - a.costUsd)[0] ?? null;

  const leaks = new Map<LeakKind, number>();
  for (const x of trades) if (x.leak && x.costUsd > 0) leaks.set(x.leak, (leaks.get(x.leak) ?? 0) + x.costUsd);
  const leak = [...leaks].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const week = (from: number, to: number) => {
    const xs = trades.filter((x) => x.t >= from && x.t < to);
    return { trades: xs.length, right: xs.filter((x) => x.right).length };
  };
  return {
    trades,
    days: packs.map((p) => ({ packId: p.id, symbol: p.token.symbol, start: p.window.start })),
    total: trades.length,
    right: trades.filter((x) => x.right).length,
    against: trades.filter((x) => !x.right && x.best !== 0).length,
    costUsd: Math.round(trades.reduce((s, x) => s + Math.max(0, x.costUsd), 0)),
    byKind: [...kinds.values()].map((k) => ({ ...k, costUsd: Math.round(k.costUsd) })).sort((a, b) => b.costUsd - a.costUsd || b.trades - a.trades),
    habit,
    worst: trades.filter((x) => x.costUsd > 0).sort((a, b) => b.costUsd - a.costUsd).slice(0, 3),
    leak,
    weeks: { thisWeek: week(now - WEEK, now + 1), lastWeek: week(now - 2 * WEEK, now - WEEK) },
  };
}

/** The habit in one plain sentence, with the count and the dollars. One wrong trade is a call, not a habit, and reads as one. */
export function habitSentence(h: Habit, who: "you" | "they" = "you"): string {
  const did = h.lane === -1 ? "sold" : "bought";
  const usd = `$${Math.round(h.costUsd).toLocaleString("en-US")}`;
  if (h.trades === 1) return `When ${MOMENT_LABEL[h.kind]}, ${who} ${did}, and the price went the other way, costing about ${usd} on the move that followed.`;
  return `When ${MOMENT_LABEL[h.kind]}, ${who} ${did} ${h.trades} times, and ${h.wrong} of those went the wrong way, costing about ${usd} on the moves that followed.`;
}

/** The card's label: a habit needs at least two wrong trades of the same kind. */
export function habitLabel(h: Habit, who: "you" | "they" = "you"): string {
  return `${who === "you" ? "Your" : "Their"} costliest ${h.wrong >= 2 ? "habit" : "call"}`;
}
