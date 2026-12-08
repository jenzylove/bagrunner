// Runner titles, earned after 5 runs from how you actually choose lanes. Pure, unit tested.
import type { Lane } from "@/pack/types";

export type RunHistory = { at: number; picks: { lane: Lane; best: Lane }[] };

export type Title = { name: string; why: string };

export const TITLE_AFTER = 5;

export function runnerTitle(history: RunHistory[]): Title | null {
  if (history.length < TITLE_AFTER) return null;
  const picks = history.flatMap((h) => h.picks);
  const n = picks.length || 1;
  const right = picks.filter((p) => p.lane === p.best).length;
  const sells = picks.filter((p) => p.lane === -1);
  const sellRight = sells.filter((p) => p.best === -1).length;
  const soldBeforeRise = picks.filter((p) => p.lane === -1 && p.best === 1).length;
  const heldThroughDrop = picks.filter((p) => p.lane !== -1 && p.best === -1).length;
  const pct = (x: number) => `${Math.round((x / n) * 100)}%`;
  if (right / n >= 0.65) return { name: "Canary Whisperer", why: `Right lane at ${pct(right)} of moments.` };
  if (sells.length >= 3 && sellRight / sells.length >= 0.6) return { name: "Exit Sniper", why: `${sellRight} of your ${sells.length} sells beat a drop.` };
  if (soldBeforeRise >= heldThroughDrop && soldBeforeRise >= 3) return { name: "Paper Hands", why: `You sold before a run ${soldBeforeRise} times.` };
  if (heldThroughDrop >= 3) return { name: "Diamond Fool", why: `You stayed in through ${heldThroughDrop} drops.` };
  return { name: "Runner", why: `Right lane at ${pct(right)} of moments. Keep running.` };
}

const KEY = "bagrunner.history";

export function loadHistory(): RunHistory[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveRun(picks: RunHistory["picks"]): RunHistory[] {
  const h = [...loadHistory(), { at: Date.now(), picks }].slice(-50);
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
  } catch {}
  return h;
}
