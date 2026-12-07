// Pure lane and motion logic. No rendering, no network, unit tested.

export const LANES = [-1, 0, 1] as const; // SELL, HOLD, BUY MORE
export type Lane = (typeof LANES)[number];
export const LANE_WIDTH = 2.4;
export const LANE_SWITCH_MS = 150;

export type LaneState = {
  lane: Lane; // target lane
  from: number; // x at start of the current switch
  startedAt: number; // ms timestamp of the current switch
};

export function initialLane(): LaneState {
  return { lane: 0, from: 0, startedAt: -Infinity };
}

export function laneX(lane: Lane): number {
  return lane * LANE_WIDTH;
}

// Ease out cubic: fast start, soft landing.
export function easeOut(t: number): number {
  const c = Math.min(Math.max(t, 0), 1);
  return 1 - Math.pow(1 - c, 3);
}

export function currentX(s: LaneState, now: number): number {
  const t = (now - s.startedAt) / LANE_SWITCH_MS;
  return s.from + (laneX(s.lane) - s.from) * easeOut(t);
}

// Signed horizontal velocity sign while switching, used for lean and camera tilt.
export function switchProgress(s: LaneState, now: number): number {
  return Math.min(Math.max((now - s.startedAt) / LANE_SWITCH_MS, 0), 1);
}

export function steer(s: LaneState, dir: -1 | 1, now: number): LaneState {
  const next = Math.min(1, Math.max(-1, s.lane + dir)) as Lane;
  if (next === s.lane) return s;
  return { lane: next, from: currentX(s, now), startedAt: now };
}

// Swipe detection: returns -1 / 1 for a horizontal swipe, 0 otherwise.
export function swipeDir(dx: number, dy: number, minPx = 30): -1 | 0 | 1 {
  if (Math.abs(dx) < minPx || Math.abs(dx) < Math.abs(dy)) return 0;
  return dx < 0 ? -1 : 1;
}

export function laneName(lane: Lane): "SELL" | "HOLD" | "BUY MORE" {
  return lane === -1 ? "SELL" : lane === 0 ? "HOLD" : "BUY MORE";
}
