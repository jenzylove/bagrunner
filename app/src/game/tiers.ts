// The three hints a runner buys with coins at each moment. Pure, unit tested.
// Clue: the strongest real CoinGecko signal from before the moment (a clue, often wrong).
// Peek: the real price for the 30 minutes after the moment (stronger, can still turn).
// Answer: where the real price stood at the next decision (the right lane).
import { priceBefore } from "@/pack/build";
import type { HintKind, Lane, RunPack } from "@/pack/types";
import { clock, LANE_NAME } from "./format";

export type Tier = 0 | 1 | 2;
export const TIERS: Tier[] = [0, 1, 2];
export const TIER_COST: Record<Tier, number> = { 0: 10, 1: 15, 2: 25 };
export const TIER_NAME: Record<Tier, string> = { 0: "Clue", 1: "Peek", 2: "Answer" };
export const TIER_WHAT: Record<Tier, string> = {
  0: "The strongest real signal from before the moment",
  1: "The real price for the 30 minutes after it",
  2: "Where the price really went by the next moment",
};
export const PEEK_MIN = 30;

export type TierHint = { lean: Lane | null; line: string; source: string };

const KIND_SOURCE: Record<HintKind, string> = {
  whale: "Whale trades",
  crowd: "Trader mix",
  sonar: "Pool liquidity",
  smart: "Smart money",
};

const moveWord = (pct: number) => (Math.abs(pct) < 0.5 ? "flat" : `${pct > 0 ? "up" : "down"} ${Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}%`);

function laneFor(pct: number, threshold: number): Lane {
  return pct > threshold ? 1 : pct < -threshold ? -1 : 0;
}

export function tierHint(pack: Pick<RunPack, "gates" | "prices" | "rules" | "window">, i: number, tier: Tier): TierHint {
  const g = pack.gates[i];
  if (tier === 0) {
    const all = Object.values(g.hints);
    const leaning = all.filter((h) => h.lean !== null).sort((a, b) => b.strength - a.strength);
    const h = leaning[0] ?? g.hints.crowd ?? all[0];
    return { lean: h.lean, line: h.headline, source: `${KIND_SOURCE[h.kind]} up to ${clock(h.inputsUntil)}` };
  }
  if (tier === 1) {
    const end = Math.min(g.t + PEEK_MIN * 60, pack.window.end);
    const now = g.price || priceBefore(pack.prices, g.t);
    const then = priceBefore(pack.prices, end);
    const pct = now > 0 ? (then / now - 1) * 100 : 0;
    return { lean: laneFor(pct, pack.rules.laneThresholdPct), line: `Next ${PEEK_MIN} min: price ${moveWord(pct)}`, source: "Real price after the moment · it can still turn" };
  }
  const pct = g.next.changePct;
  return { lean: g.best, line: `By the next moment: ${moveWord(pct)}. Take ${LANE_NAME[g.best]}`, source: `Real price at ${clock(g.next.t)}` };
}
