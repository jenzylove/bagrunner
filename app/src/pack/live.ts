// Live Call: a forward test. A real moment on a trending pool right now, the same signals the game shows,
// and one call before a cutoff. The price after the cutoff grades every call. Pure, unit tested.
import { laneFromChange } from "./build";
import type { MomentKind } from "./moments";
import type { Candle, Hint, HintKind, Lane } from "./types";

/** Calls are taken for this long after the moment is read. */
export const LIVE_OPEN_MIN = 30;
/** The price is measured over this long after the cutoff. */
export const LIVE_GRADE_MIN = 90;
/** A move this big (percent) over the grading window makes SELL or BUY MORE the right call; anything smaller is HOLD. */
export const LIVE_THRESHOLD_PCT = 5;
/** Minute candles can arrive a little late, so grading waits this long after the window ends. */
export const LIVE_SETTLE_SEC = 5 * 60;

export type LiveResult = { startPrice: number; endPrice: number; changePct: number; best: Lane; candles: number; at: number };

export type LiveCall = {
  v: 1;
  id: string;
  /** when the moment was read; no input is at or after it */
  t: number;
  /** calls are refused at or after this time */
  cutoff: number;
  /** the grading window is [cutoff, end) */
  end: number;
  token: { address: string; symbol: string; name: string; image: string | null };
  pool: { address: string; name: string; dex: string; reserveUsd: number };
  price: number;
  /** the price move over the 15 minutes before t, in percent */
  movePct: number;
  /** minute closes for the two hours before t, for the chart */
  path: { t0: number; close: number[] };
  kind: MomentKind;
  hints: Record<HintKind, Hint>;
  /** calls so far: [SELL, HOLD, BUY MORE] */
  tally: [number, number, number];
  result: LiveResult | null;
  sources: string[];
};

/** The short line kept in the index for every call, so records can be read without opening each call. */
export type LiveSummary = { id: string; t: number; symbol: string; kind: MomentKind; best: Lane | null; changePct: number | null; calls: number };

export const liveWindow = (t: number) => {
  const cutoff = t + LIVE_OPEN_MIN * 60;
  return { cutoff, end: cutoff + LIVE_GRADE_MIN * 60 };
};

export type LiveState = "open" | "grading" | "graded";
export function liveState(c: Pick<LiveCall, "cutoff" | "result">, now: number): LiveState {
  if (c.result) return "graded";
  return now < c.cutoff ? "open" : "grading";
}

/** A call counts only if it arrives before the cutoff. */
export const canCall = (c: Pick<LiveCall, "cutoff" | "result">, now: number) => !c.result && now < c.cutoff;

/** Grading is due once the window has closed and the last candles have had time to land. */
export const gradeDue = (c: Pick<LiveCall, "end" | "result">, now: number) => !c.result && now >= c.end + LIVE_SETTLE_SEC;

/**
 * What the price did over [cutoff, end), from minute candles stamped inside that window only.
 * Every call was made before the cutoff, so nothing a caller could have seen is graded.
 * No candle in the window means no trade moved the price: a flat move, so HOLD was right.
 */
export function gradeLive(candles: Candle[], cutoff: number, end: number, now: number): LiveResult {
  const inside = candles.filter((c) => c[0] >= cutoff && c[0] < end && c[1] > 0 && c[4] > 0).sort((a, b) => a[0] - b[0]);
  if (!inside.length) return { startPrice: 0, endPrice: 0, changePct: 0, best: 0, candles: 0, at: now };
  const startPrice = inside[0][1];
  const endPrice = inside[inside.length - 1][4];
  const changePct = Math.round(((endPrice - startPrice) / startPrice) * 1000) / 10;
  return { startPrice, endPrice, changePct, best: laneFromChange(changePct, LIVE_THRESHOLD_PCT), candles: inside.length, at: now };
}

/** A player's calls on live moments, newest first. */
export type LivePlayer = { key: string; calls: { id: string; lane: Lane; at: number }[] };
export const LIVE_PLAYER_CALLS = 200;

export function addLiveCall(p: LivePlayer | null, key: string, id: string, lane: Lane, at: number): { player: LivePlayer; changed: Lane | null } {
  const calls = p?.calls ?? [];
  const old = calls.find((c) => c.id === id);
  const rest = calls.filter((c) => c.id !== id);
  return { player: { key, calls: [{ id, lane, at }, ...rest].slice(0, LIVE_PLAYER_CALLS) }, changed: old ? old.lane : null };
}

/** Move one call in the tally, or add a new one. */
export function retally(t: [number, number, number], lane: Lane, was: Lane | null): [number, number, number] {
  const out = [...t] as [number, number, number];
  if (was !== null) out[was + 1] = Math.max(0, out[was + 1] - 1);
  out[lane + 1]++;
  return out;
}

export type LiveRecord = { calls: number; graded: number; right: number; accuracy: number | null; pending: number; recent: { id: string; symbol: string; kind: MomentKind; lane: Lane; best: Lane | null; changePct: number | null; t: number }[] };

/** A player's live record: calls graded against what the price did after the cutoff. */
export function liveRecord(p: LivePlayer | null, summaries: LiveSummary[]): LiveRecord {
  const by = new Map(summaries.map((s) => [s.id, s]));
  let graded = 0;
  let right = 0;
  let pending = 0;
  const recent: LiveRecord["recent"] = [];
  for (const c of p?.calls ?? []) {
    const s = by.get(c.id);
    if (!s) continue;
    if (s.best === null) pending++;
    else {
      graded++;
      if (s.best === c.lane) right++;
    }
    if (recent.length < 10) recent.push({ id: c.id, symbol: s.symbol, kind: s.kind, lane: c.lane, best: s.best, changePct: s.changePct, t: s.t });
  }
  return { calls: graded + pending, graded, right, accuracy: graded ? Math.round((right / graded) * 100) : null, pending, recent };
}

export type LiveCandidate = { kind: MomentKind; strength: number };

/**
 * Which read to open as the live call. A moment with a signal beats a quiet one, and among those
 * the kind players miss most often (from the tallies) goes first, then the strongest signal.
 */
export function pickLive<T extends LiveCandidate>(cands: T[], missesByKind: Partial<Record<MomentKind, number>>): T | null {
  if (!cands.length) return null;
  const score = (c: T) => [c.kind === "quiet" ? 0 : 1, missesByKind[c.kind] ?? 0, c.strength] as const;
  return [...cands].sort((a, b) => {
    const x = score(a);
    const y = score(b);
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
  })[0];
}

/** How often the crowd got each graded live call right. */
export const crowdRight = (c: Pick<LiveCall, "tally" | "result">) => {
  const n = c.tally[0] + c.tally[1] + c.tally[2];
  if (!c.result || !n) return null;
  return { n, right: c.tally[c.result.best + 1], pct: Math.round((c.tally[c.result.best + 1] / n) * 100) };
};
