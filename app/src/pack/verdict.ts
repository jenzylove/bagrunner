// Score checks and the own wallet dollar verdict. Pure, unit tested.
import { outcome, type Mode, type Timeline } from "@/game/run";
import { round2, simulate } from "./build";
import type { Lane, RunPack } from "./types";

export type Checked = { ok: true; finalUsd: number; caught: boolean; right: number; lanes: Lane[]; hits: number; coins: number } | { ok: false; reason: string };

/** The server's recompute: the lane timeline is the only input that counts. A claimed bag that differs is rejected. */
export function verifyScore(pack: RunPack, timeline: unknown, claimedUsd: unknown, mode: Mode = "daily"): Checked {
  const bad = { ok: false as const, reason: "The lane timeline is not valid for this run." };
  if (!Array.isArray(timeline) || timeline.length > 4000) return bad;
  let prev = -1;
  for (const ev of timeline) {
    if (!Array.isArray(ev) || ev.length !== 2) return bad;
    const [t, l] = ev;
    if (typeof t !== "number" || !Number.isFinite(t) || t < prev || t < 0 || t > 200 || (l !== -1 && l !== 0 && l !== 1)) return bad;
    prev = t;
  }
  const o = outcome(pack, timeline as Timeline, mode);
  if (typeof claimedUsd !== "number" || Math.abs(claimedUsd - o.finalUsd) > 0.011)
    return { ok: false, reason: "The claimed bag does not match the recomputed run." };
  return { ok: true, finalUsd: o.finalUsd, caught: o.caught, right: o.correct.filter(Boolean).length, lanes: o.lanes, hits: o.hits, coins: o.coins };
}

export type Leak = { kind: "sold_early" | "bought_top" | "held_drop" | "missed_rise"; gate: number; text: string };

export type Verdict = {
  theirUsd: number;
  bestUsd: number;
  cost: number; // dollars left on the table against the best lanes
  leaks: Leak[];
  headline: string;
  habit: string;
};

const usd = (x: number) => `$${Math.round(Math.abs(x)).toLocaleString("en-US")}`;

/** What the wallet's own day says about its habits, from its real moves against what the price did next. */
export function verdict(pack: RunPack): Verdict {
  const best = simulate(pack, pack.gates.map((g) => g.best));
  const theirUsd = pack.ghost.final.usd;
  const cost = round2(Math.max(0, best.finalUsd - theirUsd));
  const leaks: Leak[] = [];
  for (const g of pack.gates) {
    const move = `${g.next.changePct >= 0 ? "+" : ""}${g.next.changePct.toFixed(0)}%`;
    if (g.ghost === -1 && g.best === 1) leaks.push({ kind: "sold_early", gate: g.i, text: `Sold before a ${move} run` });
    else if (g.ghost === 1 && g.best === -1) leaks.push({ kind: "bought_top", gate: g.i, text: `Bought before a ${move} drop` });
    else if (g.ghost === 0 && g.best === -1) leaks.push({ kind: "held_drop", gate: g.i, text: `Held through a ${move} drop` });
    else if (g.ghost === 0 && g.best === 1) leaks.push({ kind: "missed_rise", gate: g.i, text: `Sat out a ${move} run` });
  }
  const counts = new Map<Leak["kind"], number>();
  for (const l of leaks) counts.set(l.kind, (counts.get(l.kind) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  const habitText: Record<Leak["kind"], string> = {
    sold_early: "Your leak: selling winners too early.",
    bought_top: "Your leak: buying into moves that were about to reverse.",
    held_drop: "Your leak: holding through drops instead of stepping aside.",
    missed_rise: "Your leak: sitting out the runs.",
  };
  const parts = [...counts].map(([k, n]) => {
    const name = { sold_early: "sold early", bought_top: "bought before a drop", held_drop: "held through a drop", missed_rise: "sat out a run" }[k];
    return `${name} ${n} time${n > 1 ? "s" : ""}`;
  });
  const headline = leaks.length
    ? `You ${parts.join(", ")}. Against the best lanes that day, that cost ${usd(cost)}.`
    : `You were on the right side of every big move. The best lanes would have added only ${usd(cost)}.`;
  return { theirUsd, bestUsd: best.finalUsd, cost, leaks, headline, habit: top ? habitText[top[0]] : "No leak found on this day." };
}
