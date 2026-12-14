// Score checks and the own wallet dollar verdict. Pure, unit tested.
import { outcome, type Mode, type Timeline } from "@/game/run";
import { round2, simulate } from "./build";
import type { HintKind, Lane, RunPack } from "./types";

export type Checked = { ok: true; finalUsd: number; caught: boolean; shakes: number[]; right: number; lanes: Lane[]; hits: number; coins: number } | { ok: false; reason: string };

/** The server's recompute: the lane timeline is the only input that counts. A claimed bag that differs is rejected. */
export function verifyScore(pack: RunPack, timeline: unknown, claimedUsd: unknown, mode: Mode = "daily"): Checked {
  const bad = { ok: false as const, reason: "The lane timeline is not valid for this run." };
  if (!Array.isArray(timeline) || timeline.length > 4000) return bad;
  let prev = -1;
  for (const ev of timeline) {
    if (!Array.isArray(ev) || ev.length !== 2) return bad;
    const [t, l] = ev;
    if (typeof t !== "number" || !Number.isFinite(t) || t < prev || t < 0 || t > 200 || (l !== -1 && l !== 0 && l !== 1 && l !== 9)) return bad;
    prev = t;
  }
  const o = outcome(pack, timeline as Timeline, mode);
  if (typeof claimedUsd !== "number" || Math.abs(claimedUsd - o.finalUsd) > 0.011)
    return { ok: false, reason: "The claimed bag does not match the recomputed run." };
  return { ok: true, finalUsd: o.finalUsd, caught: o.caught, shakes: o.shakes, right: o.correct.filter(Boolean).length, lanes: o.lanes, hits: o.hits, coins: o.coins };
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
/** `who` is "you" when the player is the wallet (an own run), "wallet" when it is someone else's real day. */
export function verdict(pack: RunPack, who: "you" | "wallet" = "you"): Verdict {
  const W = who === "you" ? "You" : "This wallet";
  const Its = who === "you" ? "Your" : "Its";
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
    sold_early: `${Its} leak: selling winners too early.`,
    bought_top: `${Its} leak: buying into moves that were about to reverse.`,
    held_drop: `${Its} leak: holding through drops instead of stepping aside.`,
    missed_rise: `${Its} leak: sitting out the runs.`,
  };
  const parts = [...counts].map(([k, n]) => {
    const name = { sold_early: "sold early", bought_top: "bought before a drop", held_drop: "held through a drop", missed_rise: "sat out a run" }[k];
    return `${name} ${n} time${n > 1 ? "s" : ""}`;
  });
  const headline = leaks.length
    ? `${W} ${parts.join(", ")}. Against the best lanes that day, that cost ${usd(cost)}.`
    : `${W} ${who === "you" ? "were" : "was"} on the right side of every big move. The best lanes would have added only ${usd(cost)}.`;
  return { theirUsd, bestUsd: best.finalUsd, cost, leaks, headline, habit: top ? habitText[top[0]] : "No leak found on this day." };
}

// ---------- Mirror and Train ----------

export type LeakKind = Leak["kind"];

/** The habit a single choice shows, against what the price did next (same rules as the verdict). */
export function leakOf(lane: Lane, best: Lane): LeakKind | null {
  if (lane === -1 && best === 1) return "sold_early";
  if (lane === 1 && best === -1) return "bought_top";
  if (lane === 0 && best === -1) return "held_drop";
  if (lane === 0 && best === 1) return "missed_rise";
  return null;
}

export const LEAK_LABEL: Record<LeakKind, string> = {
  sold_early: "Sold early",
  bought_top: "Bought tops",
  held_drop: "Held drops",
  missed_rise: "Missed runs",
};

/** Which way the price has to move at a gate for that gate to test a leak. Used to pick training days. */
export const LEAK_TESTS_BEST: Record<LeakKind, Lane> = { sold_early: 1, missed_rise: 1, bought_top: -1, held_drop: -1 };

/** A habit title from real trades (no five run minimum: one real day is enough to show a habit). */
export function habitTitle(leaks: { kind: LeakKind }[]): { name: string; why: string } {
  if (!leaks.length) return { name: "Canary Whisperer", why: "You were on the right side of every big move." };
  const n = new Map<LeakKind, number>();
  for (const l of leaks) n.set(l.kind, (n.get(l.kind) ?? 0) + 1);
  const [top, count] = [...n].sort((a, b) => b[1] - a[1])[0];
  const names: Record<LeakKind, string> = { sold_early: "Paper Hands", bought_top: "Top Buyer", held_drop: "Diamond Fool", missed_rise: "Bench Warmer" };
  const why: Record<LeakKind, string> = {
    sold_early: `You sold right before the price ran ${count} time${count > 1 ? "s" : ""}.`,
    bought_top: `You bought right before a drop ${count} time${count > 1 ? "s" : ""}.`,
    held_drop: `You stayed in through ${count} drop${count > 1 ? "s" : ""}.`,
    missed_rise: `You sat still while the price ran ${count} time${count > 1 ? "s" : ""}.`,
  };
  return { name: names[top], why: why[top] };
}

export type MirrorLeak = Leak & { t: number; catcher: { kind: HintKind; headline: string } | null };

/** Each real leak, with the power up whose pre gate data leaned the right way (if any did). */
export function mirrorLeaks(pack: RunPack): MirrorLeak[] {
  return verdict(pack).leaks.map((l) => {
    const g = pack.gates[l.gate];
    const kinds: HintKind[] = ["whale", "crowd", "sonar", "smart"];
    const k = kinds.find((h) => g.hints[h].lean === g.best && g.best !== 0);
    return { ...l, t: g.t, catcher: k ? { kind: k, headline: g.hints[k].headline } : null };
  });
}
