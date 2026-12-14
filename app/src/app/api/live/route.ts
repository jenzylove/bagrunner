import { connection } from "next/server";
import { validKey } from "@/data/crowd";
import { allow, ipOf } from "@/data/limits";
import { currentLive, getLiveIndex, getLiveRecord, gradeOpen, takeLiveCall } from "@/data/live";
import type { Lane } from "@/pack/types";

/**
 * GET: the live call open now (opened on demand), the last one with its grade, the record of every live call so far,
 * and with ?key= the player's own live record.
 */
export async function GET(req: Request) {
  await connection();
  const key = new URL(req.url).searchParams.get("key");
  await gradeOpen().catch((e) => console.error("live grading failed", (e as Error).message));
  const { current, previous } = await currentLive();
  const idx = await getLiveIndex();
  const graded = idx.recent.filter((s) => s.best !== null);
  const me = validKey(key) ? await getLiveRecord(key) : null;
  return Response.json(
    { now: Math.floor(Date.now() / 1000), current, previous, history: { graded: graded.length, recent: idx.recent.slice(0, 12) }, me },
    { headers: { "cache-control": "no-store" } },
  );
}

/** POST { key, id, lane }: take a call. Refused after the cutoff. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const lane = body?.lane;
  if (!validKey(body?.key) || typeof body?.id !== "string" || (lane !== -1 && lane !== 0 && lane !== 1)) return Response.json({ error: "That call is not valid." }, { status: 400 });
  if (!allow(`live:${ipOf(req)}`, 30, 60 * 60_000)) return Response.json({ error: "Too many calls from here. Try again later." }, { status: 429 });
  const r = await takeLiveCall(body.key, body.id, lane as Lane);
  if (!r.ok) return Response.json({ error: r.error }, { status: r.status });
  return Response.json({ call: r.call, me: await getLiveRecord(body.key) });
}
