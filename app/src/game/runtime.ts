// Live run state shared between the 3D loop and the HUD. Mutated every frame, read by the HUD at a low rate.
import { priceBefore } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import { Sound } from "./audio";
import { initialLane, type LaneState } from "./lanes";
import { airborne, distAt, JUMP, realT, RUN_SECONDS, stepper, tauAtDist, type Frame, type HazardKind, type Mode, type Timeline } from "./run";
import { TIER_COST, type Tier } from "./tiers";

export type Status = "brief" | "intro" | "running" | "caught" | "finished";

export type GateEvent = { i: number; lane: Lane; right: boolean; at: number };

export type Coin = { d: number; lane: Lane; alive: boolean; born: number };

export type Runtime = {
  pack: RunPack;
  mode: Mode;
  status: Status;
  tau: number;
  timeScale: number;
  slow: number; // real seconds of slow motion left
  lane: LaneState;
  timeline: Timeline;
  step: ReturnType<typeof stepper>;
  itemState: Map<number, "hit" | "got" | "missed" | "jumped">;
  frame: Frame;
  gateTaus: number[];
  gateDists: number[];
  mom: number; // smoothed momentum, past data only
  p0: number;
  hNow: number;
  dist: number;
  wallet: number; // coins to spend on hints: earned in the run, lost when you hit something
  revealed: Map<number, Tier[]>; // hints bought at each moment
  jumpAt: number; // game time of the last jump
  paused: boolean;
  hitFx: { at: number; metres: number; coins: number; n: number }; // the latest hit, for the HUD
  events: GateEvent[];
  fx: { shake: number; flash: number; flashRight: boolean; fov: number; signal: number; stumble: number; lookBack: number; surge: number };
  coins: Coin[];
  coinsCollected: number;
  shakes: number; // shake outs already played on screen
  powerupsUsed: number; // hints bought this run
  sound: Sound;
  introT: number;
  endT: number;
  roared: Set<number>;
  idle: number; // distance covered by the title glide
  waveAt: number; // game time of the last gate, for the crack or heal wave rolling down the road
  lnSum: Float64Array; // prefix sums of ln(price) per minute, for a smooth road
};

/** Every run starts with enough for one Clue, so the first moment teaches hints. */
export const START_COINS = 15;

/** Coins a hit knocks out of your bag, by hazard. */
export const SPILL: Record<HazardKind, number> = { crack: 2, pothole: 3, debris: 5 };
export const HEIGHT_PER_LN = 5;

export function createRuntime(pack: RunPack, sound: Sound, mode: Mode = "daily"): Runtime {
  const step = stepper(pack, mode);
  const p0 = priceBefore(pack.prices, pack.window.start + 60) || 1;
  return {
    pack,
    mode,
    status: "brief",
    tau: 0,
    timeScale: 1,
    slow: 0,
    lane: initialLane(),
    timeline: [],
    step,
    itemState: new Map(),
    frame: step.advance(0, [])[0],
    gateTaus: step.gateTaus,
    gateDists: step.gateTaus.map(distAt),
    mom: 0,
    p0,
    hNow: 0,
    dist: 0,
    wallet: START_COINS,
    revealed: new Map(),
    jumpAt: -10,
    paused: false,
    hitFx: { at: -10, metres: 0, coins: 0, n: 0 },
    events: [],
    fx: { shake: 0, flash: 0, flashRight: true, fov: 62, signal: 0, stumble: 0, lookBack: 0, surge: 0 },
    coins: [],
    coinsCollected: 0,
    shakes: 0,
    powerupsUsed: 0,
    sound,
    introT: 0,
    endT: 0,
    roared: new Set(),
    idle: 0,
    waveAt: -10,
    lnSum: prefixLn(pack.prices.close),
  };
}

/**
 * The road's log price at game time tau. Where quiet hours are squeezed into a few game seconds, the smoothing
 * window widens by the same factor, so the road never steps between frames.
 */
export function roadLnAt(rt: Pick<Runtime, "pack" | "lnSum">, tau: number): number {
  const p = rt.pack;
  const t = realT(p, tau);
  const linear = (p.window.end - p.window.start) / RUN_SECONDS;
  const rate = linear > 0 ? (realT(p, tau + 0.4) - realT(p, tau - 0.4)) / 0.8 / linear : 1;
  return smoothLnAt(rt as Runtime, t, SMOOTH_MIN * Math.max(1, rate));
}

/** Road height at an absolute distance: real price history behind the runner, recent momentum ahead (never the future). */
export function heightAt(rt: Runtime, d: number): number {
  if (rt.status === "brief") return 0; // the title and mission show a calm flat road: no hint of the day's shape
  if (d <= rt.dist) return HEIGHT_PER_LN * (roadLnAt(rt, Math.max(0, tauAtDist(d))) - Math.log(rt.p0));
  const slope = Math.max(-0.09, Math.min(0.09, rt.mom * 0.12));
  const ahead = d - rt.dist;
  return rt.hNow + slope * ahead * Math.max(0, 1 - ahead / 360);
}

/** The next gate the runner has not reached yet, or -1. */
export function nextGate(rt: Runtime): number {
  for (let i = 0; i < rt.gateTaus.length; i++) if (rt.gateTaus[i] > rt.tau) return i;
  return -1;
}

/** Power ups can be used from 7 to 0.6 game seconds before a gate. */
export function powerWindow(rt: Runtime): number {
  const i = nextGate(rt);
  if (i < 0) return -1;
  const dt = rt.gateTaus[i] - rt.tau;
  return dt <= 7 && dt >= 0.6 ? i : -1;
}

/** Record a lane switch at the current game time. Never adds an event in the past. */
export function recordLane(rt: Runtime, lane: Lane) {
  const tl = rt.timeline;
  // strictly after the current moment, so it can never change an item or gate already resolved this frame
  const t = (Math.floor(rt.tau * 1000) + 1) / 1000;
  const last = tl[tl.length - 1];
  if (last && last[0] === t && last[1] !== JUMP) tl[tl.length - 1] = [t, lane];
  else tl.push([Math.max(t, last ? last[0] : 0), lane]);
}

/** Jump now. The jump is part of the timeline, so the server replays it. */
export function recordJump(rt: Runtime): boolean {
  if (rt.status !== "running" || airborne(rt.timeline, rt.tau)) return false;
  const t = (Math.floor(rt.tau * 1000) + 1) / 1000;
  const tl = rt.timeline;
  tl.push([Math.max(t, tl.length ? tl[tl.length - 1][0] : 0), JUMP]);
  rt.jumpAt = rt.tau;
  return true;
}

/** Spend coins on a hint for the moment ahead. Each hint once per moment. */
export function buyHint(rt: Runtime, tier: Tier): boolean {
  const i = powerWindow(rt);
  if (i < 0 || rt.wallet < TIER_COST[tier]) return false;
  const used = rt.revealed.get(i) ?? [];
  if (used.includes(tier)) return false;
  rt.revealed.set(i, [...used, tier]);
  rt.wallet -= TIER_COST[tier];
  rt.powerupsUsed++;
  rt.sound.hint();
  return true;
}

function prefixLn(close: number[]): Float64Array {
  const out = new Float64Array(close.length + 1);
  let last = close.find((x) => x > 0) ?? 1;
  for (let i = 0; i < close.length; i++) {
    if (close[i] > 0) last = close[i];
    out[i + 1] = out[i] + Math.log(last);
  }
  return out;
}

/**
 * Mean ln(price) over the 20 minutes up to time t (past only), with fractional minutes, so the road
 * is one continuous surface instead of stepping at every candle.
 */
export const SMOOTH_MIN = 20;
export function smoothLnAt(rt: Runtime, t: number, minutes = SMOOTH_MIN): number {
  const { t0, close } = rt.pack.prices;
  const n = close.length;
  const S = rt.lnSum;
  const at = (x: number) => {
    // integral of the step function ln(close) from t0 up to x (in minutes)
    const m = Math.max(0, Math.min(n, (x - t0) / 60));
    const i = Math.floor(m);
    const frac = m - i;
    return S[i] + (i < n ? frac * (S[i + 1] - S[i]) : 0);
  };
  // average only over minutes that have data: before the first candle there is nothing to average,
  // and counting those minutes as zero lifted the road start ~36 m into the air
  const first = t0;
  const last = t0 + n * 60;
  const hi = Math.min(Math.max(t, first + 60), last);
  const lo = Math.max(hi - minutes * 60, first);
  const span = (hi - lo) / 60;
  return (at(hi) - at(lo)) / span;
}

