// Every verified run feeds four records: the crowd on that wallet day, the player's profile, the week's tally and the day's. Server only.
import { bagUsd, priceBefore } from "@/pack/build";
import { realT } from "@/game/run";
import { addToCrowd, addToPlayer, addToWeek, callsOf, isoWeek, type Crowd, type Player, type RunRecord, type Week } from "@/pack/moments";
import type { Lane, RunPack } from "@/pack/types";
import { readJSON, writeJSON } from "./store";

const KEY_RE = /^(dev-[a-z0-9]{6,24}|[1-9A-HJ-NP-Za-km-z]{32,44})$/;
export const validKey = (k: unknown): k is string => typeof k === "string" && KEY_RE.test(k);

/** Packs built from someone's own bag or wallet never join the crowd or the weekly report. */
export const isPublicPack = (id: string) => !/^(own|bag|prac|demo|mine)-/.test(id);

export const holdUsdOf = (p: RunPack) => bagUsd({ tokens: p.bag.tokens, cash: p.bag.cash }, priceBefore(p.prices, p.window.end));

export async function getCrowd(packId: string): Promise<Crowd | null> {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(packId)) return null;
  return readJSON<Crowd>(`crowd/${packId}.json`);
}

export async function getPlayer(key: string): Promise<Player | null> {
  if (!validKey(key)) return null;
  return readJSON<Player>(`players/${key}.json`);
}

export async function getWeek(week: string): Promise<Week | null> {
  if (!/^\d{4}-W\d{2}$/.test(week)) return null;
  return readJSON<Week>(`weeks/${week}.json`);
}

/** A single UTC day's tally of runs, the same shape as a week's, so the report can sum any 7 days. */
export async function getDay(day: string): Promise<Week | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  return readJSON<Week>(`days/${day}.json`);
}

export async function recordRun(input: { pack: RunPack; scoreId: string; lanes: Lane[]; hints?: number[]; shakes?: number[]; finalUsd: number; caught: boolean; key: string | null; at: number }) {
  const { pack, lanes } = input;
  const run: RunRecord = {
    scoreId: input.scoreId,
    packId: pack.id,
    at: input.at,
    symbol: pack.token.symbol,
    wallet: pack.wallet.short,
    identity: pack.identity.kind,
    caught: input.caught,
    beatThem: !input.caught && input.finalUsd > pack.ghost.final.usd,
    beatHold: !input.caught && input.finalUsd > holdUsdOf(pack),
    calls: callsOf(pack, lanes, input.hints, (input.shakes ?? []).map((s) => realT(pack, s))),
  };
  const jobs: Promise<void>[] = [];
  if (input.key) jobs.push(getPlayer(input.key).then((p) => writeJSON(`players/${input.key}.json`, addToPlayer(p, input.key!, run))));
  if (isPublicPack(pack.id)) {
    jobs.push(getCrowd(pack.id).then((c) => writeJSON(`crowd/${pack.id}.json`, addToCrowd(c, pack, lanes))));
    const week = isoWeek(input.at);
    jobs.push(getWeek(week).then((w) => writeJSON(`weeks/${week}.json`, addToWeek(w, week, input.key ?? `anon-${input.scoreId}`, run))));
    const day = new Date(input.at * 1000).toISOString().slice(0, 10);
    jobs.push(getDay(day).then((w) => writeJSON(`days/${day}.json`, addToWeek(w, day, input.key ?? `anon-${input.scoreId}`, run))));
  }
  await Promise.all(jobs);
  return run;
}
