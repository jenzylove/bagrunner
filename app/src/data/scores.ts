// Scores, leaderboards and the live "beat the real wallet" counter. Server only.
import { randomUUID } from "node:crypto";
import type { Mode } from "@/game/run";
import { verifyScore } from "@/pack/verdict";
import type { Lane, RunPack } from "@/pack/types";
import { readJSON, writeJSON } from "./store";

export type Index = { daily: string | null; pool: string[]; trenches?: string[]; builtAt: number; history?: { day: string; id: string }[] };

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
  right: number;
  beatThem: boolean;
  at: number;
  mode?: Mode;
  memoTx?: string;
};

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
export const boardId = (packId: string, mode: Mode = "daily") => (mode === "trenches" ? `${packId}--trenches` : packId);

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

export async function submitScore(input: { packId: string; timeline: unknown; claimedUsd: unknown; player?: string | null; mode?: unknown }) {
  const mode: Mode = input.mode === "trenches" ? "trenches" : "daily";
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
    right: checked.right,
    beatThem: !checked.caught && checked.finalUsd > pack.ghost.final.usd,
    mode,
    at: Math.floor(Date.now() / 1000),
  };
  await writeJSON(`scores/${entry.id}.json`, entry);
  const board = await getBoard(boardId(pack.id, mode));
  board.plays++;
  if (entry.beatThem) board.beatThem++;
  if (entry.caught) board.caught++;
  // one best entry per signed in player; guests always listed
  const better = (a: ScoreEntry, b: ScoreEntry) => Number(a.caught) - Number(b.caught) || b.finalUsd - a.finalUsd;
  let entries = board.entries;
  const prev = player ? entries.find((e) => e.player === player) : undefined;
  if (!prev) entries = [...entries, entry];
  else if (better(entry, prev) < 0) entries = [...entries.filter((e) => e.player !== player), entry];
  board.entries = entries.sort(better).slice(0, 100);
  await writeJSON(`boards/${boardId(pack.id, mode)}.json`, board);
  const stats = await getStats();
  stats.plays++;
  if (entry.beatThem) stats.beatThem++;
  if (entry.caught) stats.caught++;
  else stats.finished++;
  await writeJSON("stats.json", stats);
  const rank = board.entries.findIndex((e) => e.id === entry.id) + 1;
  return { ok: true as const, entry, rank: rank || null, board: { plays: board.plays, beatThem: board.beatThem } };
}

export async function attachMemo(scoreId: string, tx: string) {
  const s = await getScore(scoreId);
  if (!s) return;
  s.memoTx = tx;
  await writeJSON(`scores/${s.id}.json`, s);
  const board = await getBoard(boardId(s.packId, s.mode));
  const e = board.entries.find((x) => x.id === s.id);
  if (e) {
    e.memoTx = tx;
    await writeJSON(`boards/${boardId(s.packId, s.mode)}.json`, board);
  }
}
