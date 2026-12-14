// The Trench Profile and the Trench Report, computed from stored calls. Pure, unit tested.
import { habitTitle, leakOf, type LeakKind } from "./verdict";
import { laneIndex, MOMENT_KINDS, type MomentKind, type MomentTally, type Player, type Week } from "./moments";
import type { Lane } from "./types";
import { edgeFor, type Edge } from "./edge";

export const MIN_CALLS = 2; // a pattern needs at least this many calls at one kind of moment

export type MomentStat = {
  kind: MomentKind;
  calls: number;
  right: number;
  accuracy: number; // 0..100
  lostPct: number; // share of the bag lost at this kind of moment, summed over runs
  usual: Lane; // the lane picked most here
  usualShare: number; // 0..100
  crowdAccuracy: number | null; // everyone this week at the same kind of moment
  crowdCalls: number;
  /** what this kind of moment did next across every wallet day on record, against any moment */
  edge: Edge | null;
};

export type Profile = {
  key: string;
  runs: number;
  finished: number;
  caught: number;
  beatThem: number;
  beatHold: number;
  calls: number;
  right: number;
  accuracy: number;
  crowdAccuracy: number | null;
  moments: MomentStat[];
  weak: MomentStat | null;
  weakEarly: boolean; // true when the weak spot comes from fewer than MIN_CALLS calls: a first read, not yet a pattern
  strong: MomentStat | null;
  habit: { name: string; why: string } | null;
  recent: { packId: string; symbol: string; wallet: string; identity: string; at: number; right: number; calls: number; beatThem: boolean; caught: boolean }[];
  played: string[];
};

const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const mostLane = (lanes: [number, number, number]): Lane => ([-1, 0, 1] as Lane[]).reduce((a, b) => (lanes[laneIndex(b)] > lanes[laneIndex(a)] ? b : a), 0 as Lane);

export function crowdTotals(w: Week | null): { calls: number; right: number } {
  let calls = 0;
  let right = 0;
  for (const t of Object.values(w?.byMoment ?? {})) {
    calls += t?.calls ?? 0;
    right += t?.right ?? 0;
  }
  return { calls, right };
}

/** A miss where the data had a real edge was readable, so it ranks above an equally costly coin flip. */
export const READABLE_WEIGHT = 1.5;

export function profileOf(p: Player, week: Week | null, edges: Edge[] = []): Profile {
  const by = new Map<MomentKind, MomentTally>();
  const leaks: { kind: LeakKind }[] = [];
  let calls = 0;
  let right = 0;
  for (const r of p.runs)
    for (const c of r.calls) {
      if (c.hinted) continue; // only blind calls show how you read a moment
      calls++;
      if (c.right) right++;
      const t = by.get(c.moment) ?? { calls: 0, right: 0, lanes: [0, 0, 0], impactPct: 0 };
      t.calls++;
      if (c.right) t.right++;
      t.lanes[laneIndex(c.lane)]++;
      t.impactPct += c.impactPct;
      by.set(c.moment, t);
      const leak = c.right ? null : leakOf(c.lane, c.best);
      if (leak) leaks.push({ kind: leak });
    }
  const moments: MomentStat[] = MOMENT_KINDS.filter((k) => by.has(k)).map((k) => {
    const t = by.get(k)!;
    const cw = week?.byMoment[k];
    const usual = mostLane(t.lanes);
    return {
      kind: k,
      calls: t.calls,
      right: t.right,
      accuracy: pctOf(t.right, t.calls),
      lostPct: Math.round(t.impactPct * 10) / 10,
      usual,
      usualShare: pctOf(t.lanes[laneIndex(usual)], t.calls),
      crowdAccuracy: cw && cw.calls >= 5 ? pctOf(cw.right, cw.calls) : null,
      crowdCalls: cw?.calls ?? 0,
      edge: edgeFor(edges, k),
    };
  });
  const ranked = moments.filter((m) => m.calls >= MIN_CALLS);
  const weight = (m: MomentStat) => m.lostPct * (m.edge?.real ? READABLE_WEIGHT : 1);
  const costliest = (list: MomentStat[]) => [...list].filter((m) => m.right < m.calls).sort((a, b) => weight(b) - weight(a) || a.accuracy - b.accuracy)[0] ?? null;
  // a pattern needs MIN_CALLS; until then the costliest single miss is shown as a first read, so one run already has a lesson
  const settled = costliest(ranked);
  const weak = settled ?? costliest(moments);
  const weakEarly = !settled && !!weak;
  const strong = [...ranked].filter((m) => m !== weak && m.accuracy >= 50).sort((a, b) => b.accuracy - a.accuracy || b.calls - a.calls)[0] ?? null;
  const ct = crowdTotals(week);
  const finished = p.runs.filter((r) => !r.caught);
  return {
    key: p.key,
    runs: p.runs.length,
    finished: finished.length,
    caught: p.runs.length - finished.length,
    beatThem: p.runs.filter((r) => r.beatThem).length,
    beatHold: p.runs.filter((r) => r.beatHold).length,
    calls,
    right,
    accuracy: pctOf(right, calls),
    crowdAccuracy: ct.calls >= 10 ? pctOf(ct.right, ct.calls) : null,
    moments: moments.sort((a, b) => b.calls - a.calls),
    weak,
    weakEarly,
    strong,
    habit: calls >= 3 ? habitTitle(leaks) : null,
    recent: [...p.runs]
      .reverse()
      .slice(0, 8)
      .map((r) => ({ packId: r.packId, symbol: r.symbol, wallet: r.wallet, identity: r.identity, at: r.at, right: r.calls.filter((c) => c.right).length, calls: r.calls.length, beatThem: r.beatThem, caught: r.caught })),
    played: [...new Set(p.runs.map((r) => r.packId))],
  };
}

// ---------- the weekly report ----------

export type ReportMoment = { kind: MomentKind; calls: number; accuracy: number; usual: Lane; usualShare: number; lostPct: number };

export type PlayersHalf = {
  runs: number;
  players: number;
  wallets: number;
  calls: number;
  accuracy: number;
  beatThem: number;
  beatHold: number;
  caught: number;
  moments: ReportMoment[];
  trap: ReportMoment | null; // the kind of moment players get most wrong
  edge: ReportMoment | null; // the kind of moment players read best
};

export const REPORT_MIN_CALLS = 5;

export function playersHalf(w: Week | null): PlayersHalf | null {
  if (!w || !w.runs) return null;
  const moments: ReportMoment[] = MOMENT_KINDS.flatMap((k) => {
    const t = w.byMoment[k];
    if (!t || !t.calls) return [];
    const usual = mostLane(t.lanes);
    return [{ kind: k, calls: t.calls, accuracy: pctOf(t.right, t.calls), usual, usualShare: pctOf(t.lanes[laneIndex(usual)], t.calls), lostPct: Math.round((t.impactPct / t.calls) * 10) / 10 }];
  }).sort((a, b) => b.calls - a.calls);
  const solid = moments.filter((m) => m.calls >= REPORT_MIN_CALLS);
  const trap = [...solid].sort((a, b) => a.accuracy - b.accuracy || b.calls - a.calls)[0] ?? null;
  const edge = [...solid].filter((m) => m !== trap).sort((a, b) => b.accuracy - a.accuracy || b.calls - a.calls)[0] ?? null;
  const ct = crowdTotals(w);
  return {
    runs: w.runs,
    players: w.players.length,
    wallets: w.packs.length,
    calls: ct.calls,
    accuracy: pctOf(ct.right, ct.calls),
    beatThem: w.beatThem,
    beatHold: w.beatHold,
    caught: w.caught,
    moments,
    trap,
    edge,
  };
}
