// The weekly Trench Report: the market half from the week's real wallet days, the players half from every verified run. Server only.
import { isoWeek, weekRange } from "@/pack/moments";
import { playersHalf, type PlayersHalf } from "@/pack/profile";
import { headlineOf, marketHalf, type MarketHalf } from "@/pack/report";
import type { RunPack } from "@/pack/types";
import { getWeek, isPublicPack } from "./crowd";
import { publicPacks } from "./picks";
import { getPack } from "./scores";

export type Report = { week: string; start: number; end: number; current: boolean; headline: string | null; market: MarketHalf | null; players: PlayersHalf | null; prev: string; next: string | null };

const shift = (week: string, days: number) => isoWeek(weekRange(week)!.start + days * 86400 + 3600);

export async function getReport(week?: string | null): Promise<Report | null> {
  const now = isoWeek(Date.now() / 1000);
  const w = week && weekRange(week) ? week : now;
  const range = weekRange(w)!;
  const tally = await getWeek(w);
  // the week's wallet days: curated days that fall in it, plus any public day played during it
  const curated = (await publicPacks()).filter((p) => p.window.start >= range.start && p.window.start < range.end);
  const have = new Set(curated.map((p) => p.id));
  const played = (await Promise.all((tally?.packs ?? []).filter((id) => isPublicPack(id) && !have.has(id)).map((id) => getPack(id)))).filter((p): p is RunPack => !!p);
  const market = marketHalf([...curated, ...played]);
  const players = playersHalf(tally);
  const next = w < now ? shift(w, 7) : null;
  // a past week's finding says when it happened
  const headline = w === now ? headlineOf(market, players) : (headlineOf(market, players)?.replace(/ this week\.$/, w === shift(now, -7) ? " last week." : " that week.") ?? null);
  // early in a new week there is no finding yet: the default report shows last week's, and links forward to this one
  if (!week && !headline) {
    const last = await getReport(shift(w, -7));
    if (last?.headline) return last;
  }
  return { week: w, start: range.start, end: range.end, current: w === now, headline, market, players, prev: shift(w, -7), next };
}
