// The run engine: game clock, gates, the Dump's distance and the result. Pure and deterministic,
// so the server can recompute any submitted score from the lane timeline and the pack.
import { applyLane, bagUsd, priceBefore, round2 } from "@/pack/build";
import type { Bag, Lane, RunPack } from "@/pack/types";

export const RUN_SECONDS = 90; // 24 real hours
export const S0 = 16; // world units per game second at the start
export const S1 = 30; // at the end
export const GRID = 0.1; // the Dump is checked on this fixed grid of game seconds

export const speedAt = (tau: number) => S0 + ((S1 - S0) * Math.min(Math.max(tau, 0), RUN_SECONDS)) / RUN_SECONDS;
export const distAt = (tau: number) => {
  const t = Math.min(Math.max(tau, 0), RUN_SECONDS);
  return S0 * t + ((S1 - S0) * t * t) / (2 * RUN_SECONDS) + (tau > RUN_SECONDS ? S1 * (tau - RUN_SECONDS) : 0);
};

type W = Pick<RunPack, "window">;
export const realT = (p: W, tau: number) => p.window.start + ((p.window.end - p.window.start) * tau) / RUN_SECONDS;
export const tauOf = (p: W, t: number) => ((t - p.window.start) / (p.window.end - p.window.start)) * RUN_SECONDS;

export const DUMP = {
  start: 32, // metres behind at the start
  max: 40,
  right: 6, // a right call pushes it back
  wrongBig: -6, // the wrong lane on a real move
  wrongFlat: -3, // the wrong lane on a flat stretch
  hit: -3, // running into a red candle
  drift: 0.05, // it closes in a little every second
  drawdown: 30, // and much faster while the bag bleeds: metres per 100% drawdown from the peak
};

/** Trenches: the hardest real days, a hungrier Dump, walls that hurt more. Part of the score, so the server replays it. */
export type Mode = "daily" | "trenches";
export const TRENCHES = { ...DUMP, start: 26, wrongBig: -7, hit: -5, drift: 0.09, drawdown: 36 };
export const dumpFor = (mode: Mode) => (mode === "trenches" ? TRENCHES : DUMP);

type P = Pick<RunPack, "id" | "bag" | "gates" | "prices" | "pool" | "rules" | "window">;

/** Lane switches as [game second, lane], in time order. The run starts in HOLD. */
export type Timeline = [number, Lane][];

export function laneAt(tl: Timeline, tau: number): Lane {
  let lane: Lane = 0;
  for (const [t, l] of tl) {
    if (t > tau) break;
    lane = l;
  }
  return lane;
}

/** A timeline that sits in each gate's chosen lane from half a second before it. For tests and tools. */
export function timelineFromLanes(p: Pick<RunPack, "gates" | "window">, lanes: Lane[]): Timeline {
  return p.gates.map((g, i) => [Math.max(0, round2(tauOf(p, g.t) - 0.5)), (lanes[i] ?? 0) as Lane] as [number, Lane]);
}

// ---------- the course between gates, built from the real price path ----------

export type Item = { id: number; tau: number; lane: Lane; kind: "candle" | "coin" };

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const COURSE = { step: 0.9, beforeGate: 3.2, afterGate: 0.8, lookbackMin: 15, coinsPerCharge: 10 };

/**
 * Red candle walls where the price really fell, coin rows where it really rose.
 * Deterministic from the pack, so the server rebuilds the same course.
 * Only past and present prices are used (the move over the 15 minutes up to that moment).
 */
export function course(p: Pick<RunPack, "id" | "gates" | "prices" | "window">): Item[] {
  let seed = hash(p.id) || 1;
  const rnd = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)) >>> 0) / 4294967296;
  const gateTaus = p.gates.map((g) => tauOf(p, g.t));
  const slots: { tau: number; move: number }[] = [];
  for (let tau = 3; tau < RUN_SECONDS - 1.5; tau = round2(tau + COURSE.step)) {
    if (gateTaus.some((g) => tau > g - COURSE.beforeGate && tau < g + COURSE.afterGate)) continue;
    const t = realT(p, tau);
    const a = priceBefore(p.prices, t - COURSE.lookbackMin * 60);
    const b = priceBefore(p.prices, t);
    slots.push({ tau, move: a > 0 ? b / a - 1 : 0 });
  }
  const sorted = slots.map((x) => x.move).sort((x, y) => x - y);
  const q = (f: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * f))] ?? 0;
  const lo = Math.min(q(0.3), -0.008);
  const veryLo = Math.min(q(0.1), -0.03);
  const hi = Math.max(q(0.7), 0.008);
  const items: Item[] = [];
  let id = 0;
  const lanes: Lane[] = [-1, 0, 1];
  for (const s of slots) {
    if (s.move <= lo) {
      // fixed number of random draws (never a random sort comparator: engines call it a different
      // number of times, which would give the browser and the server different courses)
      const n = s.move <= veryLo ? 2 : 1;
      const first = lanes[Math.floor(rnd() * 3)];
      const rest = lanes.filter((l) => l !== first);
      const second = rest[Math.floor(rnd() * 2)];
      items.push({ id: id++, tau: s.tau, lane: first, kind: "candle" });
      if (n === 2) items.push({ id: id++, tau: s.tau, lane: second, kind: "candle" });
    } else if (s.move >= hi) {
      const lane = lanes[Math.floor(rnd() * 3)];
      for (let k = 0; k < 4; k++) items.push({ id: id++, tau: round2(s.tau + k * 0.12), lane, kind: "coin" });
    } else if (rnd() < 0.3) {
      items.push({ id: id++, tau: s.tau, lane: lanes[Math.floor(rnd() * 3)], kind: "coin" });
    }
  }
  // keep every item (coin rows included) out of the clear zone around each gate
  const clear = (tau: number) => gateTaus.every((g) => !(tau > g - COURSE.beforeGate && tau < g + COURSE.afterGate));
  return items.filter((i) => clear(i.tau)).sort((a, b) => a.tau - b.tau || a.id - b.id);
}

/** A simple player for tuning and tests: given gate lanes, dodges each red candle wall with probability `dodge`. */
export function botTimeline(p: Pick<RunPack, "id" | "gates" | "prices" | "window">, gateLanes: Lane[], dodge = 0.85, rnd: () => number = Math.random): Timeline {
  const items = course(p).filter((i) => i.kind === "candle");
  const points: { tau: number; gate?: Lane; blocked?: Set<Lane> }[] = timelineFromLanes(p, gateLanes).map(([t, l]) => ({ tau: t, gate: l }));
  const walls = new Map<number, Set<Lane>>();
  for (const it of items) walls.set(it.tau, (walls.get(it.tau) ?? new Set<Lane>()).add(it.lane));
  for (const [tau, blocked] of walls) points.push({ tau, blocked });
  points.sort((a, b) => a.tau - b.tau);
  const tl: Timeline = [];
  let lane: Lane = 0;
  for (const pt of points) {
    if (pt.gate !== undefined) {
      lane = pt.gate;
      tl.push([pt.tau, lane]);
    } else if (pt.blocked!.has(lane) && rnd() < dodge) {
      const free = ([0, -1, 1] as Lane[]).filter((l) => !pt.blocked!.has(l)).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0];
      lane = free;
      tl.push([round2(pt.tau - 0.3), lane]);
    }
  }
  return tl.sort((a, b) => a[0] - b[0]);
}

export const gateDelta = (lane: Lane, best: Lane, d: typeof DUMP = DUMP) => (lane === best ? d.right : best === 0 ? d.wrongFlat : d.wrongBig);

export type Frame = { tau: number; usd: number; peak: number; gap: number; passed: number; hits: number; coins: number };
export type ItemEvent = { item: Item; taken: boolean };

/**
 * Walk the run on the fixed grid. Returns every grid frame up to the end or the catch.
 * Gap = start + gate effects + candle hits - drift - drawdown penalty, capped at max.
 */
export function walk(p: P, tl: Timeline, untilTau = RUN_SECONDS, mode: Mode = "daily"): { frames: Frame[]; caughtAt: number | null; lanes: Lane[] } {
  const s = stepper(p, mode);
  const frames = s.advance(untilTau, tl);
  return { frames, caughtAt: s.caughtAt(), lanes: s.lanes() };
}

/**
 * Incremental version of `walk`, used by the live game loop so the browser and the server
 * evaluate exactly the same grid. Timeline events must never be added in the past.
 */
export function stepper(p: P, mode: Mode = "daily") {
  const D = dumpFor(mode);
  const gateTaus = p.gates.map((g) => tauOf(p, g.t));
  const items = course(p);
  let k = 0;
  let next = 0; // next course item
  let peak = 0;
  let bonus = 0;
  let passed = 0;
  let hits = 0;
  let coins = 0;
  let caught: number | null = null;
  const gateLanes: Lane[] = [];
  const events: ItemEvent[] = [];
  let bag: Bag = { tokens: p.bag.tokens, cash: p.bag.cash };
  let last: Frame = { tau: 0, usd: 0, peak: 0, gap: D.start, passed: 0, hits: 0, coins: 0 };
  const maxK = Math.round(RUN_SECONDS / GRID);
  return {
    gateTaus,
    items,
    caughtAt: () => caught,
    last: () => last,
    bag: () => bag,
    lanes: () => gateLanes.slice(),
    /** Course items resolved since the last call (taken = hit for candles, collected for coins). */
    drain: () => events.splice(0, events.length),
    done: () => caught !== null || k > maxK,
    advance(untilTau: number, tl: Timeline): Frame[] {
      const out: Frame[] = [];
      // floor, never round: a grid point after `untilTau` must not be resolved before the player can still switch
      const until = Math.min(Math.floor(Math.min(untilTau, RUN_SECONDS) / GRID + 1e-9), maxK);
      for (; caught === null && k <= until; k++) {
        const tau = round2(k * GRID);
        while (next < items.length && items[next].tau <= tau) {
          const it = items[next++];
          const taken = laneAt(tl, it.tau) === it.lane;
          if (taken && it.kind === "candle") {
            hits++;
            bonus += D.hit;
          }
          if (taken && it.kind === "coin") coins++;
          events.push({ item: it, taken });
        }
        while (passed < p.gates.length && gateTaus[passed] <= tau) {
          const g = p.gates[passed];
          const lane = laneAt(tl, gateTaus[passed]);
          gateLanes.push(lane);
          bag = applyLane(bag, lane, g.price, p.pool.reserveUsd, p.rules);
          bonus += gateDelta(lane, g.best, D);
          passed++;
        }
        const usd = bagUsd(bag, priceBefore(p.prices, realT(p, tau)));
        peak = Math.max(peak, usd);
        const draw = peak > 0 ? Math.max(0, 1 - usd / peak) : 0;
        const gap = Math.min(D.max, D.start + bonus - D.drift * tau - D.drawdown * draw);
        last = { tau, usd, peak, gap, passed, hits, coins };
        out.push(last);
        if (gap <= 0) caught = tau;
      }
      return out;
    },
  };
}

/** Distance in world units back to game time, the inverse of distAt (inside the run). */
export function tauAtDist(d: number): number {
  const a = (S1 - S0) / (2 * RUN_SECONDS);
  if (d <= 0) return d / S0;
  const t = (-S0 + Math.sqrt(S0 * S0 + 4 * a * d)) / (2 * a);
  if (t <= RUN_SECONDS) return t;
  return RUN_SECONDS + (d - distAt(RUN_SECONDS)) / S1;
}

export type Outcome = {
  caught: boolean;
  caughtAt: number | null;
  finalUsd: number;
  ghostUsd: number;
  startUsd: number;
  correct: boolean[];
  lanes: Lane[];
  hits: number;
  coins: number;
};

/** The run's result. Caught runs keep the bag value at the moment of the catch. */
export function outcome(p: P & Pick<RunPack, "ghost">, tl: Timeline, mode: Mode = "daily"): Outcome {
  const { frames, caughtAt, lanes } = walk(p, tl, RUN_SECONDS, mode);
  const last = frames[frames.length - 1];
  return {
    caught: caughtAt !== null,
    caughtAt,
    finalUsd: round2(last.usd),
    ghostUsd: p.ghost.final.usd,
    startUsd: p.bag.startUsd,
    correct: lanes.map((l, i) => l === p.gates[i].best),
    lanes,
    hits: last.hits,
    coins: last.coins,
  };
}

/** Smoothed recent price momentum at game time tau (past data only), as a per-hour fraction. */
export function momentum(p: Pick<RunPack, "prices" | "window">, tau: number, lookbackMin = 30): number {
  const t = realT(p, tau);
  const now = priceBefore(p.prices, t);
  const then = priceBefore(p.prices, t - lookbackMin * 60);
  if (!then) return 0;
  return ((now - then) / then) * (60 / lookbackMin);
}
