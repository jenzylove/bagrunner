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
  fx: { shake: number; flash: number; flashRight: boolean; fov: number; signal: number; stumble: number };
  coins: Coin[];
  coinsCollected: number;
  powerupsUsed: number;
  sound: Sound;
  introT: number;
  endT: number;
  roared: Set<number>;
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
    fx: { shake: 0, flash: 0, flashRight: true, fov: 62, signal: 0, stumble: 0 },
    coins: [],
    coinsCollected: 0,
    powerupsUsed: 0,
    sound,
    introT: 0,
    endT: 0,
    roared: new Set(),
  };
}

/** Road height at an absolute distance: real price history behind the runner, recent momentum ahead (never the future). */
export function heightAt(rt: Runtime, d: number): number {
  if (d <= rt.dist) {
    const tau = Math.max(0, tauAtDist(d));
    const p = priceBefore(rt.pack.prices, realT(rt.pack, tau));
    return p > 0 ? HEIGHT_PER_LN * Math.log(p / rt.p0) : 0;
  }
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

/** Charges earned from coins: one for every COURSE.coinsPerCharge coins, usable on any power up. */
export const spareCharges = (rt: Runtime) => Math.floor(rt.frame.coins / COURSE.coinsPerCharge) - rt.spareUsed;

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
  if (i < 0 || (!rt.charges[kind] && spareCharges(rt) <= 0)) return false;
  const used = rt.revealed.get(i) ?? [];
  if (used.includes(kind)) return false;
  rt.revealed.set(i, [...used, kind]);
  if (rt.charges[kind]) rt.charges[kind]--;
  else rt.spareUsed++;
  rt.powerupsUsed++;
  rt.sound.hint();
  return true;
}
