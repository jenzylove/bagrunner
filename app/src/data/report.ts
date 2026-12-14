// The Trench Report: the market half from real wallet days, the players half from every verified run. Server only.
// By default it covers the last 7 days, so it is never empty on a Monday; `?week=` reads a calendar week.
import { edgesOf, type Edge } from "@/pack/edge";
import { isoWeek, mergeWeeks, weekRange, type Week } from "@/pack/moments";
import { playersHalf, type PlayersHalf } from "@/pack/profile";
import { headlineOf, marketHalfOf, summarize, type DaySummary, type MarketHalf } from "@/pack/report";
import type { RunPack } from "@/pack/types";
import { getDay, getWeek, isPublicPack } from "./crowd";
import { getLedger } from "./ledger";
import { getPack } from "./scores";

export type Report = {
  /** "7d" for the rolling report, or the ISO week it covers */
  week: string;
  rolling: boolean;
  start: number;
  end: number;
  current: boolean;
  headline: string | null;
  market: MarketHalf | null;
  players: PlayersHalf | null;
  /** what the players half covers, in words: "the last 7 days", "this week" */
  playersSpan: string;
  /** every wallet day on record: how many, since when, and each kind of moment read against the base rate */
  allTime: { wallets: number; moments: number; since: number | null; edges: Edge[]; base: MarketHalf["base"] | null };
  prev: string;
  next: string | null;
};

const DAY = 86400;
const shift = (week: string, days: number) => isoWeek(weekRange(week)!.start + days * DAY + 3600);
const dayKey = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

/** Public days played in a window but missing from the ledger still count. */
async function playedDays(tally: Week | null, have: Set<string>): Promise<DaySummary[]> {
  const ids = (tally?.packs ?? []).filter((id) => isPublicPack(id) && !have.has(id)).slice(0, 20);
  return (await Promise.all(ids.map((id) => getPack(id)))).filter((p): p is RunPack => !!p).map(summarize);
}

export async function getReport(week?: string | null): Promise<Report | null> {
  const nowT = Math.floor(Date.now() / 1000);
  const now = isoWeek(nowT);
  const ledger = await getLedger();
  const all = marketHalfOf(ledger);
  const allTime = { wallets: ledger.length, moments: all?.moments ?? 0, since: ledger.length ? Math.min(...ledger.map((d) => d.start)) : null, edges: edgesOf(all), base: all?.base ?? null };

  if (!week || !weekRange(week)) {
    // rolling: the wallet days that started in the last 7 days, and the runs played in the last 7 UTC days
    const start = nowT - 7 * DAY;
    const days = ledger.filter((d) => d.start >= start);
    const tallies = await Promise.all(Array.from({ length: 7 }, (_, i) => getDay(dayKey(nowT - i * DAY))));
    let tally = mergeWeeks("7d", tallies);
    let playersSpan = "the last 7 days";
    if (!tally) {
      // runs from before daily tallies existed are only in the weekly ones
      tally = mergeWeeks("7d", [await getWeek(now)]);
      playersSpan = "this week";
    }
    const have = new Set(days.map((d) => d.id));
    const market = marketHalfOf([...days, ...(await playedDays(tally, have)).filter((d) => d.start >= start)]);
    const players = playersHalf(tally);
    return { week: "7d", rolling: true, start, end: nowT, current: true, headline: headlineOf(market, players, "in the last 7 days"), market, players, playersSpan, allTime, prev: now, next: null };
  }

  const range = weekRange(week)!;
  const tally = await getWeek(week);
  const days = ledger.filter((d) => d.start >= range.start && d.start < range.end);
  const market = marketHalfOf([...days, ...(await playedDays(tally, new Set(days.map((d) => d.id))))]);
  const players = playersHalf(tally);
  const span = week === now ? "this week" : week === shift(now, -7) ? "last week" : "that week";
  return {
    week,
    rolling: false,
    start: range.start,
    end: range.end,
    current: week === now,
    headline: headlineOf(market, players, span),
    market,
    players,
    playersSpan: span,
    allTime,
    prev: shift(week, -7),
    next: week < now ? shift(week, 7) : "7d",
  };
}
