// The three hints a runner buys with coins at each moment. Pure, unit tested.
// Clue: rules out one lane that really is wrong for the bag you hold (always true, half the answer).
// Peek: the real price for the 30 minutes after the moment (stronger, can still turn).
// Answer: where the real price stood at the next decision (the right lane).
import { applyLane, effectiveLane, priceBefore } from "@/pack/build";
import type { Bag, Lane, RunPack } from "@/pack/types";
import { clock } from "./format";

export type Tier = 0 | 1 | 2;
export const TIERS: Tier[] = [0, 1, 2];
export const TIER_COST: Record<Tier, number> = { 0: 15, 1: 25, 2: 40 };
export const TIER_NAME: Record<Tier, string> = { 0: "Clue", 1: "Peek", 2: "Answer" };
export const TIER_WHAT: Record<Tier, string> = {
  0: "Rules out one wrong lane",
  1: "The real price for the 30 minutes after it",
  2: "Where the price really went by the next moment",
};
export const PEEK_MIN = 30;

/** lean: the lane the hint points to. out: a lane the hint rules out (Clue only). */
export type TierHint = { lean: Lane | null; out?: Lane; line: string; source: string };

const LANE_WORD: Record<Lane, string> = { [-1]: "SELL", 0: "HOLD", 1: "BUY MORE" };

/** The bag on arrival at gate i, after the lanes already played. */
function bagAt(pack: Pick<RunPack, "bag" | "gates" | "pool" | "rules">, i: number, lanes: Lane[]): Bag {
  let bag: Bag = { tokens: pack.bag.tokens, cash: pack.bag.cash };
  for (let k = 0; k < i; k++) bag = applyLane(bag, (lanes[k] ?? 0) as Lane, pack.gates[k].price, pack.pool.reserveUsd, pack.rules);
  return bag;
}

/** A lane that is truly wrong at gate i for this bag, preferring the one furthest from the real move. Null when every lane plays the same. */
export function wrongLane(pack: Pick<RunPack, "bag" | "gates" | "pool" | "rules">, i: number, lanes: Lane[] = []): Lane | null {
  const g = pack.gates[i];
  const bag = bagAt(pack, i, lanes);
  const best = effectiveLane(bag, g.best, g.price);
  const wrong = ([-1, 0, 1] as Lane[]).filter((l) => effectiveLane(bag, l, g.price) !== best);
  if (!wrong.length) return null;
  const away: Lane = g.next.changePct >= 0 ? -1 : 1;
  return wrong.includes(away) ? away : wrong.sort((a, b) => Math.abs(b - best) - Math.abs(a - best))[0];
}

const moveWord = (pct: number) => (Math.abs(pct) < 0.5 ? "flat" : `${pct > 0 ? "up" : "down"} ${Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}%`);

function laneFor(pct: number, threshold: number): Lane {
  return pct > threshold ? 1 : pct < -threshold ? -1 : 0;
}

export function tierHint(pack: Pick<RunPack, "bag" | "gates" | "pool" | "prices" | "rules" | "window">, i: number, tier: Tier, lanes: Lane[] = []): TierHint {
  const g = pack.gates[i];
  if (tier === 0) {
    const out = wrongLane(pack, i, lanes);
    if (out === null) return { lean: null, line: "Every lane plays the same here", source: "Your bag cannot trade at this moment" };
    return { lean: null, out, line: `Not ${LANE_WORD[out]}`, source: `Real price at ${clock(g.next.t)} · one wrong lane ruled out` };
  }
  if (tier === 1) {
    const end = Math.min(g.t + PEEK_MIN * 60, pack.window.end);
    const now = g.price || priceBefore(pack.prices, g.t);
    const then = priceBefore(pack.prices, end);
    const pct = now > 0 ? (then / now - 1) * 100 : 0;
    return { lean: laneFor(pct, pack.rules.laneThresholdPct), line: `Next ${PEEK_MIN} min: price ${moveWord(pct)}`, source: "Real price after the moment · it can still turn" };
  }
  const pct = g.next.changePct;
  return { lean: g.best, line: `Price ${moveWord(pct)} by the next moment`, source: `Real price at ${clock(g.next.t)}` };
}
