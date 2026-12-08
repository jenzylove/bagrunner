import { connection } from "next/server";
import { submitScore } from "@/data/scores";

/** Submit lane choices. The server recomputes the bag and rejects any claimed number that does not match. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  if (!body || typeof body.packId !== "string") return Response.json({ error: "Missing run." }, { status: 400 });
  const r = await submitScore({ packId: body.packId, lanes: body.lanes, claimedUsd: body.claimedUsd, player: body.player ?? null });
  if (!r.ok) return Response.json({ error: r.reason }, { status: r.status });
  return Response.json(r);
}
