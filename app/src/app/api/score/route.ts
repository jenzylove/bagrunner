import { connection } from "next/server";
import { submitScore } from "@/data/scores";

/** Submit the lane timeline. The server recomputes the bag and rejects any claimed number that does not match. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  if (!body || typeof body.packId !== "string") return Response.json({ error: "Missing run." }, { status: 400 });
  const r = await submitScore({ packId: body.packId, timeline: body.timeline, claimedUsd: body.claimedUsd, player: body.player ?? null, mode: body.mode });
  if (!r.ok) return Response.json({ error: r.reason }, { status: r.status });
  return Response.json(r);
}
