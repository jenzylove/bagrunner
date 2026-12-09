// Google and email sign in leaves the page and comes back. Keep the finished run in this tab so the
// player returns to the same finish screen, signed in, with their score claimed.
import type { Mode } from "./run";
import type { RunResult } from "./Game";

export type Pending = { packId: string; mode: Mode; own: boolean; result: RunResult; scoreId: string; claimToken: string | null; rank: number | null; at: number };

const KEY = "bagrunner.pending";

export function savePending(p: Omit<Pending, "at">) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...p, at: Date.now() }));
  } catch {}
}

export function loadPending(maxAgeMs = 30 * 60_000): Pending | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Pending | null;
    return p && Date.now() - p.at < maxAgeMs ? p : null;
  } catch {
    return null;
  }
}

export function clearPending() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

export const returningFromSignIn = () => typeof window !== "undefined" && /privy_oauth_/.test(window.location.search);
