// Live run state shared between the 3D loop and the HUD. Mutated every frame, read by the HUD at a low rate.
import { priceBefore } from "@/pack/build";
import type { HintKind, Lane, RunPack } from "@/pack/types";
import { Sound } from "./audio";
import { initialLane, type LaneState } from "./lanes";
import { COURSE, distAt, realT, stepper, tauAtDist, type Frame, type Mode, type Timeline } from "./run";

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
  itemState: Map<number, "hit" | "got" | "missed">;
  spareUsed: number;
  frame: Frame;
  gateTaus: number[];
  gateDists: number[];
  mom: number; // smoothed momentum, past data only
  p0: number;
  hNow: number;
  dist: number;
  picked: HintKind[];
  charges: Record<HintKind, number>;
  revealed: Map<number, HintKind[]>;
  events: GateEvent[];
  fx: { shake: number; flash: number; flashRight: boolean; fov: number; signal: number; stumble: number; lookBack: number };
  coins: Coin[];
  coinsCollected: number;
  powerupsUsed: number;
  sound: Sound;
  introT: number;
  endT: number;
  roared: Set<number>;
  idle: number; // distance covered by the title glide
  teach: "pending" | "active" | "done"; // first run only: the first gate teaches power ups
  coinFx: { at: number; usd: number; n: number }; // the latest coin pickups, for the floating +$ tag
  waveAt: number; // game time of the last gate, for the crack or heal wave rolling down the road
  lnSum: Float64Array; // prefix sums of ln(price) per minute, for a smooth road
};

export const CHARGES = 1;
export const HEIGHT_PER_LN = 5;

export function createRuntime(pack: RunPack, picked: HintKind[], sound: Sound, mode: Mode = "daily"): Runtime {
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
    spareUsed: 0,
    frame: step.advance(0, [])[0],
    gateTaus: step.gateTaus,
    gateDists: step.gateTaus.map(distAt),
    mom: 0,
    p0,
    hNow: 0,
    dist: 0,
    picked,
    charges: Object.fromEntries(picked.map((k) => [k, CHARGES])) as Record<HintKind, number>,
    revealed: new Map(),
    events: [],
    fx: { shake: 0, flash: 0, flashRight: true, fov: 62, signal: 0, stumble: 0, lookBack: 0 },
    coins: [],
    coinsCollected: 0,
    powerupsUsed: 0,
    sound,
    introT: 0,
    endT: 0,
    roared: new Set(),
    idle: 0,
    coinFx: { at: -10, usd: 0, n: 0 },
    waveAt: -10,
    teach: typeof localStorage !== "undefined" && localStorage.getItem("bagrunner.taught") ? "done" : "pending",
    lnSum: prefixLn(pack.prices.close),
  };
}

/** Road height at an absolute distance: real price history behind the runner, recent momentum ahead (never the future). */
export function heightAt(rt: Runtime, d: number): number {
  if (rt.status === "brief") return 0; // the title and mission show a calm flat road: no hint of the day's shape
  if (d <= rt.dist) return HEIGHT_PER_LN * (smoothLnAt(rt, realT(rt.pack, Math.max(0, tauAtDist(d)))) - Math.log(rt.p0));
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

/** Charges earned from coins: one for every COURSE.coinsPerCharge coins, not yet given to a power up. */
export const spareCharges = (rt: Runtime) => Math.floor(rt.frame.coins / COURSE.coinsPerCharge) - rt.spareUsed;

/** Each power up holds at most one charge. Coins refill whichever one is empty. */
export function refillFromCoins(rt: Runtime) {
  for (const k of rt.picked) {
    if (spareCharges(rt) <= 0) return;
    if (!rt.charges[k]) {
      rt.charges[k] = 1;
      rt.spareUsed++;
    }
  }
}

/** Record a lane switch at the current game time. Never adds an event in the past. */
export function recordLane(rt: Runtime, lane: Lane) {
  const tl = rt.timeline;
  // strictly after the current moment, so it can never change an item or gate already resolved this frame
  const t = (Math.floor(rt.tau * 1000) + 1) / 1000;
  if (tl.length && tl[tl.length - 1][0] === t) tl[tl.length - 1] = [t, lane];
  else tl.push([t, lane]);
}

export function firePowerup(rt: Runtime, kind: HintKind): boolean {
  const i = powerWindow(rt);
  if (i < 0 || !rt.charges[kind]) return false;
  const used = rt.revealed.get(i) ?? [];
  if (used.includes(kind)) return false;
  rt.revealed.set(i, [...used, kind]);
  rt.charges[kind]--;
  refillFromCoins(rt);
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
export function smoothLnAt(rt: Runtime, t: number): number {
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
  const lo = Math.max(hi - SMOOTH_MIN * 60, first);
  const span = (hi - lo) / 60;
  return (at(hi) - at(lo)) / span;
}

export function endTeach(rt: Runtime) {
  if (rt.teach !== "active") return;
  rt.teach = "done";
  try {
    localStorage.setItem("bagrunner.taught", "1");
  } catch {}
}
