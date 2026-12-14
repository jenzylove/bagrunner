import { connection } from "next/server";
import { getPlayer, getWeek, validKey } from "@/data/crowd";
import { getEdges } from "@/data/edges";
import { getLiveRecord } from "@/data/live";
import { pickFor } from "@/data/picks";
import { isoWeek } from "@/pack/moments";
import { profileOf } from "@/pack/profile";

/** A player's Trench Profile: where they stand, their pattern by kind of moment, and the next run that tests their weak spot. */
export async function GET(req: Request) {
  await connection();
  const key = new URL(req.url).searchParams.get("key");
  if (!validKey(key)) return Response.json({ error: "No profile here yet. Play a run first." }, { status: 400 });
  const [player, week, table, live] = await Promise.all([getPlayer(key), getWeek(isoWeek(Date.now() / 1000)), getEdges().catch(() => null), getLiveRecord(key).catch(() => null)]);
  if (!player || !player.runs.length) return Response.json({ empty: true, live }, { headers: { "cache-control": "no-store" } });
  const profile = profileOf(player, week, table?.edges ?? []);
  const next = await pickFor(profile.weak?.kind ?? null, profile.played);
  return Response.json({ profile, next, live }, { headers: { "cache-control": "no-store" } });
}
