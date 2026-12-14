// Scores, leaderboards and the live "beat the real wallet" counter. Server only.
import { randomBytes, randomUUID } from "node:crypto";
import { modeOf, type Mode } from "@/game/run";
import { verifyScore } from "@/pack/verdict";
import type { Lane, RunPack } from "@/pack/types";
import { readJSON, writeJSON } from "./store";
import { recordRun, validKey } from "./crowd";

export type Index = { daily: string | null; pool: string[]; trenches?: string[]; builtAt: number; history?: { day: string; id: string }[]; /** older wallet days from the backfill: in the report, not in the daily pool */ archive?: string[] };

export type ScoreEntry = {
  id: string;
  packId: string;
  player: string | null; // Solana address, when signed in
  name: string;
  lanes: Lane[];
  timeline?: [number, Lane][];
  hits?: number;
  coins?: number;
  finalUsd: number;
  caught: boolean;
  /** Game seconds the Dump shook the runner out (runs from Dec 14 2026 on). */
  shakes?: number[];
  right: number;
  beatThem: boolean;
  at: number;
  mode?: Mode;
  memoTx?: string;
  perfect?: boolean; // every lane right and no wall hit: the best possible run
  claimToken?: string; // secret, only ever returned to the browser that submitted the score
  memoPendingAt?: number;
};

/** What a leaderboard shows: no timeline, no secrets, and no name until the score is signed on Solana. */
export function publicEntry(e: ScoreEntry): ScoreEntry {
  const { timeline: _t, claimToken: _c, memoPendingAt: _m, ...rest } = e;
  return { ...rest, name: e.memoTx && e.player ? shortName(e.player) : "unsigned" };
}

export type Board = { packId: string; plays: number; beatThem: number; caught: number; entries: ScoreEntry[] };
export type Stats = { plays: number; beatThem: number; caught: number; finished: number };

const shortName = (a: string | null) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : "guest");

export async function getIndex(): Promise<Index | null> {
  return readJSON<Index>("packs/index.json");
}

export async function getPack(id: string): Promise<RunPack | null> {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(id)) return null;
  return readJSON<RunPack>(`packs/${id}.json`);
}

/** Daily and Trenches runs of the same wallet day rank on separate boards. */
export const boardId = (packId: string, mode: Mode = "daily") => (mode === "daily" ? packId : `${packId}--${mode}`);

export async function getBoard(id: string): Promise<Board> {
  if (!/^[A-Za-z0-9-]{3,100}$/.test(id)) return { packId: id, plays: 0, beatThem: 0, caught: 0, entries: [] };
  return (await readJSON<Board>(`boards/${id}.json`)) ?? { packId: id, plays: 0, beatThem: 0, caught: 0, entries: [] };
}

export async function getStats(): Promise<Stats> {
  return (await readJSON<Stats>("stats.json")) ?? { plays: 0, beatThem: 0, caught: 0, finished: 0 };
}

export async function getScore(id: string): Promise<ScoreEntry | null> {
  if (!/^[a-f0-9-]{36}$/.test(id)) return null;
  return readJSON<ScoreEntry>(`scores/${id}.json`);
}

export async function submitScore(input: { packId: string; timeline: unknown; claimedUsd: unknown; player?: string | null; mode?: unknown; device?: unknown; hints?: unknown }) {
  const mode: Mode = modeOf(input.mode);
  const pack = await getPack(input.packId);
  if (!pack) return { ok: false as const, status: 404, reason: "Unknown run." };
  const checked = verifyScore(pack, input.timeline, input.claimedUsd, mode);
  if (!checked.ok) return { ok: false as const, status: 422, reason: checked.reason };
  const player = typeof input.player === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(input.player) ? input.player : null;
  const entry: ScoreEntry = {
    id: randomUUID(),
    packId: pack.id,
    player,
    name: shortName(player),
    lanes: checked.lanes,
    timeline: input.timeline as [number, Lane][],
    hits: checked.hits,
    coins: checked.coins,
    finalUsd: checked.finalUsd,
    caught: checked.caught,
    shakes: checked.shakes,
    right: checked.right,
    beatThem: !checked.caught && checked.finalUsd > pack.ghost.final.usd,
    mode,
    at: Math.floor(Date.now() / 1000),
  };
  entry.perfect = !entry.caught && entry.right === pack.gates.length && (entry.hits ?? 0) === 0;
  entry.claimToken = randomBytes(18).toString("base64url");
  await writeJSON(`scores/${entry.id}.json`, entry);
  const board = await getBoard(boardId(pack.id, mode));
  board.plays++;
  if (entry.beatThem) board.beatThem++;
  if (entry.caught) board.caught++;
  board.entries = rankBoard(board.entries, publicEntry(entry));
  await writeJSON(`boards/${boardId(pack.id, mode)}.json`, board);
  const stats = await getStats();
  stats.plays++;
  if (entry.beatThem) stats.beatThem++;
  if (entry.caught) stats.caught++;
  else stats.finished++;
  await writeJSON("stats.json", stats);
  // the crowd, the player's profile and the week's report learn from every verified run
  const key = typeof input.device === "string" && input.device.startsWith("dev-") && validKey(input.device) ? input.device : player;
  const hints = Array.isArray(input.hints) ? input.hints.slice(0, entry.lanes.length).map((h) => (Number.isInteger(h) && h >= -1 && h <= 2 ? (h as number) : -1)) : [];
  await recordRun({ pack, scoreId: entry.id, lanes: entry.lanes, hints, finalUsd: entry.finalUsd, caught: entry.caught, shakes: entry.shakes, key, at: entry.at }).catch((e) => console.error("recordRun", e));
  const rank = board.entries.findIndex((e) => e.id === entry.id) + 1;
  return { ok: true as const, entry: publicEntry(entry), claimToken: entry.claimToken, rank: rank || null, board: { plays: board.plays, beatThem: board.beatThem } };
}

/**
 * Signed scores rank above unsigned ones (a signature proves which wallet played). One entry per signed wallet.
 * Unsigned entries are capped and identical runs are listed once, so a script cannot flood the board.
 */
export function rankBoard(entries: ScoreEntry[], add?: ScoreEntry): ScoreEntry[] {
  const better = (a: ScoreEntry, b: ScoreEntry) => Number(!a.memoTx) - Number(!b.memoTx) || Number(a.caught) - Number(b.caught) || b.finalUsd - a.finalUsd;
  let list = add ? [...entries.filter((e) => e.id !== add.id), add] : [...entries];
  const signedBest = new Map<string, ScoreEntry>();
  const unsigned: ScoreEntry[] = [];
  const seen = new Set<string>();
  for (const e of list.sort(better)) {
    if (e.memoTx && e.player) {
      if (!signedBest.has(e.player)) signedBest.set(e.player, e);
      continue;
    }
    const k = `${e.finalUsd}|${e.caught}|${e.lanes.join("")}`;
    if (seen.has(k) || unsigned.length >= 30) continue;
    seen.add(k);
    unsigned.push(e);
  }
  list = [...signedBest.values(), ...unsigned].sort(better);
  return list.slice(0, 100);
}

export async function attachMemo(scoreId: string, tx: string) {
  const s = await getScore(scoreId);
  if (!s) return;
  s.memoTx = tx;
  s.memoPendingAt = undefined;
  await writeJSON(`scores/${s.id}.json`, s);
  const board = await getBoard(boardId(s.packId, s.mode));
  board.entries = rankBoard(board.entries, publicEntry(s));
  await writeJSON(`boards/${boardId(s.packId, s.mode)}.json`, board);
}
