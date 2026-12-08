// The run engine: game clock, gates, the Dump's distance and the result. Pure and deterministic,
// so the server can recompute any submitted score from the lane choices and the pack.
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
  start: 30, // metres behind at the start
  max: 40,
  right: 6, // a right call pushes it back
  wrongBig: -7, // the wrong lane on a real move
  wrongFlat: -3, // the wrong lane on a flat stretch
  drift: 0.05, // it closes in a little every second
  drawdown: 30, // and much faster while the bag bleeds: metres per 100% drawdown from the peak
};

type P = Pick<RunPack, "bag" | "gates" | "prices" | "pool" | "rules" | "window">;

/** Bag after the gates passed before game time tau. */
export function bagAt(p: P, lanes: Lane[], tau: number): Bag {
  let bag: Bag = { tokens: p.bag.tokens, cash: p.bag.cash };
  for (let i = 0; i < p.gates.length; i++) {
    if (tauOf(p, p.gates[i].t) > tau) break;
    bag = applyLane(bag, (lanes[i] ?? 0) as Lane, p.gates[i].price, p.pool.reserveUsd, p.rules);
  }
  return bag;
}

export const gateDelta = (lane: Lane, best: Lane) => (lane === best ? DUMP.right : best === 0 ? DUMP.wrongFlat : DUMP.wrongBig);

export type Frame = { tau: number; usd: number; peak: number; gap: number; passed: number };

/**
 * Walk the run on the fixed grid. Returns every grid frame up to the end or the catch.
 * Gap = start + gate effects - drift - drawdown penalty, capped at max.
 */
export function walk(p: P, lanes: Lane[], untilTau = RUN_SECONDS): { frames: Frame[]; caughtAt: number | null } {
  const s = stepper(p);
  const frames = s.advance(untilTau, lanes);
  return { frames, caughtAt: s.caughtAt() };
}

/**
 * Incremental version of `walk`, used by the live game loop so the browser and the server
 * evaluate exactly the same grid. Lanes for a gate must be recorded before advancing past it.
 */
export function stepper(p: P) {
  const gateTaus = p.gates.map((g) => tauOf(p, g.t));
  let k = 0;
  let peak = 0;
  let bonus = 0;
  let passed = 0;
  let caught: number | null = null;
  let bag: Bag = { tokens: p.bag.tokens, cash: p.bag.cash };
  let last: Frame = { tau: 0, usd: 0, peak: 0, gap: DUMP.start, passed: 0 };
  const maxK = Math.round(RUN_SECONDS / GRID);
  return {
    gateTaus,
    caughtAt: () => caught,
    last: () => last,
    bag: () => bag,
    done: () => caught !== null || k > maxK,
    advance(untilTau: number, lanes: Lane[]): Frame[] {
      const out: Frame[] = [];
      const until = Math.min(Math.round(Math.min(untilTau, RUN_SECONDS) / GRID + 1e-9), maxK);
      for (; caught === null && k <= until; k++) {
        const tau = round2(k * GRID);
        while (passed < p.gates.length && gateTaus[passed] <= tau) {
          const g = p.gates[passed];
          const lane = (lanes[passed] ?? 0) as Lane;
          bag = applyLane(bag, lane, g.price, p.pool.reserveUsd, p.rules);
          bonus += gateDelta(lane, g.best);
          passed++;
        }
        const usd = bagUsd(bag, priceBefore(p.prices, realT(p, tau)));
        peak = Math.max(peak, usd);
        const draw = peak > 0 ? Math.max(0, 1 - usd / peak) : 0;
        const gap = Math.min(DUMP.max, DUMP.start + bonus - DUMP.drift * tau - DUMP.drawdown * draw);
        last = { tau, usd, peak, gap, passed };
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
};

/** The run's result. Caught runs keep the bag value at the moment of the catch. */
export function outcome(p: P & Pick<RunPack, "ghost">, lanes: Lane[]): Outcome {
  const { frames, caughtAt } = walk(p, lanes);
  const last = frames[frames.length - 1];
  const played = caughtAt === null ? p.gates.length : last.passed;
  const used = lanes.slice(0, played) as Lane[];
  return {
    caught: caughtAt !== null,
    caughtAt,
    finalUsd: round2(last.usd),
    ghostUsd: p.ghost.final.usd,
    startUsd: p.bag.startUsd,
    correct: p.gates.slice(0, played).map((g, i) => used[i] === g.best),
    lanes: used,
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
