// The run engine: game clock, gates, the Dump's distance and the result. Pure and deterministic,
// so the server can recompute any submitted score from the lane timeline and the pack.
import { applyLane, bagUsd, effectiveLane, gateRights, priceBefore, rightCall, round2 } from "@/pack/build";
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

type W = Pick<RunPack, "window" | "gates">;

/**
 * The game clock is not linear in real time: quiet hours are squeezed so the first moment comes within
 * LEAD seconds and the moments after it arrive at a steady pace. Knots pair game seconds with real times
 * (start, each gate, end). Long stretches shrink and short ones grow (fourth root weights), and the order
 * of everything is kept, so the day is still the real day, just played at an even rhythm.
 */
export const LEAD = 8; // about three seconds to learn the swipe, then "Moment 1 coming up", then the gate
const PACE_POWER = 0.25;
const TAIL_WEIGHT = 0.6;
type Knots = { tau: number[]; t: number[] };
const knotCache = new WeakMap<object, Knots>();
function knots(p: W): Knots {
  const hit = knotCache.get(p.gates);
  if (hit && hit.t[0] === p.window.start && hit.t[hit.t.length - 1] === p.window.end) return hit;
  const { start, end } = p.window;
  const span = end - start;
  const lin = (t: number) => ((t - start) / span) * RUN_SECONDS;
  const ts = [...new Set(p.gates.map((g) => g.t))].filter((t) => t > start && t < end).sort((a, b) => a - b);
  let out: Knots = { tau: [0, RUN_SECONDS], t: [start, end] };
  if (ts.length && span > 0) {
    const lead = Math.min(lin(ts[0]), LEAD);
    const segs = ts.slice(1).map((t, i) => lin(t) - lin(ts[i]));
    segs.push(RUN_SECONDS - lin(ts[ts.length - 1]));
    // a gentle power keeps a hint of the day's own rhythm while evening out the gaps; the tail after the last moment is kept short
    const w = segs.map((x, i) => Math.pow(Math.max(0, x), PACE_POWER) * (i === segs.length - 1 ? TAIL_WEIGHT : 1));
    const sum = w.reduce((a, b) => a + b, 0);
    if (sum > 0) {
      const tau = [0, lead];
      for (const x of w) tau.push(tau[tau.length - 1] + ((RUN_SECONDS - lead) * x) / sum);
      tau[tau.length - 1] = RUN_SECONDS;
      out = { tau, t: [start, ...ts, end] };
    }
  }
  knotCache.set(p.gates, out);
  return out;
}
const interp = (xs: number[], ys: number[], x: number) => {
  const n = xs.length;
  // outside the run, keep the slope of the nearest stretch
  let i = 0;
  if (x >= xs[n - 1]) i = n - 2;
  else while (i < n - 2 && x > xs[i + 1]) i++;
  const dx = xs[i + 1] - xs[i];
  return dx === 0 ? ys[i] : ys[i] + ((ys[i + 1] - ys[i]) * (x - xs[i])) / dx;
};
export const realT = (p: W, tau: number) => {
  const k = knots(p);
  return interp(k.tau, k.t, tau);
};
export const tauOf = (p: W, t: number) => {
  const k = knots(p);
  return interp(k.t, k.tau, t);
};

export const DUMP = {
  start: 34, // metres behind at the start
  max: 40,
  right: 6, // a right call pushes it back
  wrongBig: -6, // the wrong lane on a real move
  wrongFlat: -3, // the wrong lane on a flat stretch
  hazard: 1, // multiplier on the hazard cost (cracks, potholes, debris)
  drift: 0.05, // it closes in a little every second
  drawdown: 30, // and much faster while the bag bleeds: metres per 100% drawdown from the peak
};

/**
 * Trenches: the hardest real days, a hungrier Dump, walls that hurt more. Part of the score, so the server replays it.
 * Read: the same real day played as cards, for browsers that cannot draw 3D. Only the calls count: no road, no coins, no Dump.
 */
export type Mode = "daily" | "trenches" | "read";
export const MODES: Mode[] = ["daily", "trenches", "read"];
export const modeOf = (x: unknown): Mode => (x === "trenches" || x === "read" ? x : "daily");
export const TRENCHES = { ...DUMP, start: 26, wrongBig: -7, hazard: 1.4, drift: 0.09, drawdown: 36 };
/**
 * The Dump cannot catch a daily run before this many gates are passed: a first run on a new device should reach
 * a few real calls before it can end. The server replays the same rule, so scores stay verifiable. Trenches keep no grace.
 */
export const GRACE_GATES = 3;
export const GRACE_GAP = 3; // metres the Dump stays back during the grace
/**
 * The Dump never ends a run. When it reaches you it shakes you out: the whole bag is sold to cash at that
 * moment (price impact included), and it drops back to this many metres. You run on, and the bag decides who won.
 */
export const SHAKE_GAP = 18;
export const dumpFor = (mode: Mode) => (mode === "trenches" ? TRENCHES : DUMP);

type P = Pick<RunPack, "id" | "bag" | "gates" | "prices" | "pool" | "rules" | "window">;

/** A jump in the timeline: [game second, JUMP]. Lane switches are [game second, lane]. */
export const JUMP = 9;
/** Game seconds the runner is in the air after a jump: any hazard under it is cleared. */
export const JUMP_AIR = 0.62;
export type Mark = Lane | typeof JUMP;

/** Lane switches and jumps as [game second, lane or JUMP], in time order. The run starts in HOLD. */
export type Timeline = [number, Mark][];

export function laneAt(tl: Timeline, tau: number): Lane {
  let lane: Lane = 0;
  for (const [t, l] of tl) {
    if (t > tau) break;
    if (l !== JUMP) lane = l;
  }
  return lane;
}

/** True while the runner is in the air at game time tau. */
export function airborne(tl: Timeline, tau: number): boolean {
  for (const [t, l] of tl) {
    if (t > tau) break;
    if (l === JUMP && tau - t <= JUMP_AIR) return true;
  }
  return false;
}

/** Hazards a jump clears: cracks, lava holes and the concrete slabs (the runner clears them on screen, so the rule does too). */
export const jumpable = (kind: HazardKind | "coin") => kind !== "coin";

/** A timeline that sits in each gate's chosen lane from half a second before it. For tests and tools. */
export function timelineFromLanes(p: Pick<RunPack, "gates" | "window">, lanes: Lane[]): Timeline {
  return p.gates.map((g, i) => [Math.max(0, round2(tauOf(p, g.t) - 0.5)), (lanes[i] ?? 0) as Lane] as [number, Lane]);
}

// ---------- the course between gates: the road is the market ----------

export type HazardKind = "crack" | "pothole" | "debris";
export type Item = { id: number; tau: number; lane: Lane; kind: HazardKind | "coin"; level: number; value: number };

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const seeded = (seed0: number) => {
  let seed = seed0 || 1;
  return () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)) >>> 0) / 4294967296;
};

export const COURSE = { step: 0.9, beforeGate: 3.2, afterGate: 0.8, lookbackMin: 15, coinsPerCharge: 10, coinCap: 0.05 };

/** What each hazard costs in Dump metres, by damage level 1, 2, 3. */
export const HAZARD = { crack: 2, pothole: 3, debris: 5 } as const;
/** Three hits inside this many game seconds and the Dump catches you. */
export const HIT_STREAK = { count: 3, within: 5 };
const KIND_FOR_LEVEL: HazardKind[] = ["crack", "crack", "pothole", "debris"];

export type Slot = { i: number; tau: number; move: number; base: number; stretch: number };

/**
 * The course slots and each one's base road damage (0 clean, 1 cracked, 2 broken, 3 trench), from how hard
 * the real price fell over the 15 minutes up to that moment. Past and present prices only.
 */
export function slots(p: Pick<RunPack, "gates" | "prices" | "window">): Slot[] {
  const gateTaus = p.gates.map((g) => tauOf(p, g.t));
  const raw: Omit<Slot, "base">[] = [];
  let i = 0;
  for (let tau = 3; tau < RUN_SECONDS - 1.5; tau = round2(tau + COURSE.step)) {
    if (gateTaus.some((g) => tau > g - COURSE.beforeGate && tau < g + COURSE.afterGate)) continue;
    const t = realT(p, tau);
    const a = priceBefore(p.prices, t - COURSE.lookbackMin * 60);
    const b = priceBefore(p.prices, t);
    raw.push({ i: i++, tau, move: a > 0 ? b / a - 1 : 0, stretch: gateTaus.filter((g) => g <= tau).length });
  }
  const sorted = raw.map((x) => x.move).sort((x, y) => x - y);
  const q = (f: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * f))] ?? 0;
  const l3 = Math.min(q(0.06), -0.04);
  const l2 = Math.min(q(0.16), -0.015);
  const l1 = Math.min(q(0.32), -0.006);
  return raw.map((s) => ({ ...s, base: s.move <= l3 ? 3 : s.move <= l2 ? 2 : s.move <= l1 ? 1 : 0 }));
}

/**
 * The course for a run, given the outcome of each gate so far (true right, false wrong, missing unknown).
 * A wrong call makes the next stretch one damage level rougher, a right call one level smoother.
 * Deterministic from the pack and the outcomes, so the server rebuilds exactly what the player saw.
 */
export function courseFor(p: Pick<RunPack, "id" | "gates" | "prices" | "window" | "bag">, outcomes: boolean[] = []): Item[] {
  const base = hash(p.id);
  const items: Item[] = [];
  const lanes: Lane[] = [-1, 0, 1];
  const coinUnit = p.bag.startUsd * 0.001;
  for (const s of slots(p)) {
    const o = s.stretch > 0 ? outcomes[s.stretch - 1] : undefined;
    const mod = o === undefined ? 0 : o ? -1 : 1;
    const level = Math.max(0, Math.min(3, s.base + mod));
    // a fixed number of draws per slot (never a random sort comparator), seeded by slot and level
    const rnd = seeded(base ^ Math.imul(s.i + 1, 2654435761) ^ Math.imul(level + 1, 40503));
    const id0 = s.i * 10;
    if (level === 0) {
      if (s.move > 0.008) {
        const lane = lanes[Math.floor(rnd() * 3)];
        const value = round2(coinUnit * (1 + Math.min(4, s.move * 60)));
        for (let k = 0; k < 4; k++) items.push({ id: id0 + k, tau: round2(s.tau + k * 0.12), lane, kind: "coin", level: 0, value });
      } else if (rnd() < 0.3) {
        items.push({ id: id0, tau: s.tau, lane: lanes[Math.floor(rnd() * 3)], kind: "coin", level: 0, value: round2(coinUnit) });
      }
      continue;
    }
    const kind = KIND_FOR_LEVEL[level];
    const first = lanes[Math.floor(rnd() * 3)];
    const rest = lanes.filter((l) => l !== first);
    const second = rest[Math.floor(rnd() * 2)];
    const two = level === 3 || (level === 2 && rnd() < 0.5);
    items.push({ id: id0, tau: s.tau, lane: first, kind, level, value: 0 });
    if (two) items.push({ id: id0 + 1, tau: s.tau, lane: second, kind, level, value: 0 });
    // a coin pair in a clear lane rewards the dodge (drawn after the hazards, so their draws never change)
    const free = lanes.filter((l) => l !== first && (!two || l !== second));
    if (rnd() < 0.25 && free.length) {
      const lane = free[Math.floor(rnd() * free.length)];
      for (let k = 0; k < 1; k++) items.push({ id: id0 + 5 + k, tau: round2(s.tau + 0.25 + k * 0.12), lane, kind: "coin", level: 0, value: round2(coinUnit) });
    }
  }
  // keep every item (coin rows included) out of the clear zone around each gate
  const gateTaus = p.gates.map((g) => tauOf(p, g.t));
  const clear = (tau: number) => gateTaus.every((g) => !(tau > g - COURSE.beforeGate && tau < g + COURSE.afterGate));
  return items.filter((i) => clear(i.tau)).sort((a, b) => a.tau - b.tau || a.id - b.id);
}

/** The course before any gate is played (every stretch at its base damage). */
export const course = (p: Pick<RunPack, "id" | "gates" | "prices" | "window" | "bag">) => courseFor(p);

const isHazard = (i: Item) => i.kind !== "coin";

/** A simple player for tuning and tests: given gate lanes, dodges each hazard with probability `dodge`. */
export function botTimeline(p: P, gateLanes: Lane[], dodge = 0.85, rnd: () => number = Math.random): Timeline {
  const outcomes = gateRights(p, p.gates.map((_, i) => (gateLanes[i] ?? 0) as Lane));
  const items = courseFor(p, outcomes).filter(isHazard);
  const points: { tau: number; gate?: Lane; blocked?: Set<Lane> }[] = timelineFromLanes(p, gateLanes).map(([t, l]) => ({ tau: t, gate: l as Lane }));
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

export type Frame = { tau: number; usd: number; peak: number; gap: number; passed: number; hits: number; coins: number; coinUsd: number };
export type ItemEvent = { item: Item; taken: boolean; jumped: boolean };

/**
 * Walk the run on the fixed grid. Returns every grid frame up to the end or the catch.
 * Gap = start + gate effects + candle hits - drift - drawdown penalty, capped at max.
 */
export function walk(p: P, tl: Timeline, untilTau = RUN_SECONDS, mode: Mode = "daily"): { frames: Frame[]; caughtAt: number | null; lanes: Lane[]; rights: boolean[]; shakes: number[] } {
  const s = stepper(p, mode);
  const frames = s.advance(untilTau, tl);
  return { frames, caughtAt: s.caughtAt(), lanes: s.lanes(), rights: s.rights(), shakes: s.shakes() };
}

/**
 * Incremental version of `walk`, used by the live game loop so the browser and the server
 * evaluate exactly the same grid. Timeline events must never be added in the past.
 */
export function stepper(p: P, mode: Mode = "daily") {
  const D = dumpFor(mode);
  const read = mode === "read";
  const courseNow = (o: boolean[]) => (read ? [] : courseFor(p, o));
  const gateTaus = p.gates.map((g) => tauOf(p, g.t));
  const outcomes: boolean[] = [];
  let items = courseNow(outcomes);
  const coinCap = p.bag.startUsd * COURSE.coinCap;
  let coinUsd = 0;
  let k = 0;
  let next = 0; // next course item
  let peak = 0;
  let bonus = 0;
  let passed = 0;
  let hits = 0;
  let coins = 0;
  const hitTaus: number[] = [];
  const caught: number | null = null; // kept for old scores: the Dump no longer ends a run
  const shakes: number[] = [];
  const gateLanes: Lane[] = [];
  const events: ItemEvent[] = [];
  let bag: Bag = { tokens: p.bag.tokens, cash: p.bag.cash };
  let last: Frame = { tau: 0, usd: 0, peak: 0, gap: D.start, passed: 0, hits: 0, coins: 0, coinUsd: 0 };
  const maxK = Math.round(RUN_SECONDS / GRID);
  return {
    gateTaus,
    /** The course as it stands: stretches after a played gate already carry its right or wrong effect. */
    items: () => items,
    caughtAt: () => caught,
    /** Game seconds at which the Dump shook the runner out (sold the whole bag to cash). */
    shakes: () => shakes.slice(),
    last: () => last,
    bag: () => bag,
    lanes: () => gateLanes.slice(),
    /** Right or wrong for each played gate, judged on what the bag could actually do there. */
    rights: () => outcomes.slice(),
    /** Course items resolved since the last call (taken = hit for candles, collected for coins). */
    drain: () => events.splice(0, events.length),
    done: () => k > maxK,
    advance(untilTau: number, tl: Timeline): Frame[] {
      const out: Frame[] = [];
      // floor, never round: a grid point after `untilTau` must not be resolved before the player can still switch
      const until = Math.min(Math.floor(Math.min(untilTau, RUN_SECONDS) / GRID + 1e-9), maxK);
      for (; k <= until; k++) {
        const tau = round2(k * GRID);
        while (next < items.length && items[next].tau <= tau) {
          const it = items[next++];
          const inLane = laneAt(tl, it.tau) === it.lane;
          const jumped = inLane && jumpable(it.kind) && airborne(tl, it.tau);
          const taken = inLane && !jumped;
          if (taken && it.kind !== "coin") {
            hits++;
            bonus -= HAZARD[it.kind] * D.hazard;
            hitTaus.push(it.tau);
          }
          if (taken && it.kind === "coin") {
            coins++;
            // coins are real gains while the price rose: added to the bag, capped so they never decide a run
            coinUsd = Math.min(coinCap, coinUsd + it.value);
          }
          events.push({ item: it, taken, jumped });
        }
        while (passed < p.gates.length && gateTaus[passed] <= tau) {
          const g = p.gates[passed];
          const lane = laneAt(tl, gateTaus[passed]);
          gateLanes.push(lane);
          const right = rightCall(bag, lane, g.best, g.price);
          // a lane that cannot trade plays as HOLD, so judge both sides on what they would actually do
          bonus += right ? D.right : gateDelta(effectiveLane(bag, lane, g.price), effectiveLane(bag, g.best, g.price), D);
          bag = applyLane(bag, lane, g.price, p.pool.reserveUsd, p.rules);
          passed++;
          // the road ahead reacts to the call: rebuild the later stretches, keep everything already passed
          outcomes.push(right);
          const done = items.slice(0, next);
          items = [...done, ...courseNow(outcomes).filter((x) => x.tau > (done.length ? done[done.length - 1].tau : -1) && x.tau > tau)];
          next = done.length;
        }
        const usd = bagUsd(bag, priceBefore(p.prices, realT(p, tau))) + coinUsd;
        peak = Math.max(peak, usd);
        const draw = peak > 0 ? Math.max(0, 1 - usd / peak) : 0;
        const gap = Math.min(D.max, D.start + bonus - D.drift * tau - D.drawdown * draw);
        // a run of hits close together: the Dump catches you
        const streak = hitTaus.filter((h) => tau - h <= HIT_STREAK.within).length >= HIT_STREAK.count;
        const raw = read ? D.max : streak ? Math.min(gap, 0) : gap;
        const grace = mode === "daily" && passed < GRACE_GATES;
        last = { tau, usd, peak, gap: grace ? Math.max(raw, GRACE_GAP) : raw, passed, hits, coins, coinUsd };
        if (!read && last.gap <= 0) {
          // shaken out: sell everything at this moment's price, and the Dump falls back
          const price = priceBefore(p.prices, realT(p, tau));
          bag = applyLane(bag, -1, price, p.pool.reserveUsd, { ...p.rules, sellFraction: 1 });
          const after = bagUsd(bag, price) + coinUsd;
          peak = after;
          bonus = SHAKE_GAP - D.start + D.drift * tau;
          hitTaus.length = 0;
          shakes.push(tau);
          last = { ...last, usd: after, peak, gap: SHAKE_GAP };
        }
        out.push(last);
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
  /** Game seconds of each shake out. */
  shakes: number[];
  caughtAt: number | null;
  finalUsd: number;
  ghostUsd: number;
  startUsd: number;
  correct: boolean[];
  lanes: Lane[];
  hits: number;
  coins: number;
  coinUsd: number;
};

/** The run's result: the bag at the end of the day, after any shake outs. */
export function outcome(p: P & Pick<RunPack, "ghost">, tl: Timeline, mode: Mode = "daily"): Outcome {
  const { frames, caughtAt, lanes, rights, shakes } = walk(p, tl, RUN_SECONDS, mode);
  const last = frames[frames.length - 1];
  return {
    caught: caughtAt !== null,
    caughtAt,
    shakes,
    finalUsd: round2(last.usd),
    ghostUsd: p.ghost.final.usd,
    startUsd: p.bag.startUsd,
    correct: rights,
    lanes,
    hits: last.hits,
    coins: last.coins,
    coinUsd: round2(last.coinUsd),
  };
}

/** Smoothed recent price momentum at game time tau (past data only), as a per-hour fraction. */
export function momentum(p: Pick<RunPack, "prices" | "window" | "gates">, tau: number, lookbackMin = 30): number {
  const t = realT(p, tau);
  const now = priceBefore(p.prices, t);
  const then = priceBefore(p.prices, t - lookbackMin * 60);
  if (!then) return 0;
  return ((now - then) / then) * (60 / lookbackMin);
}
