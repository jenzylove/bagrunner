import { connection } from "next/server";
import { allow, ipOf } from "@/data/limits";
import { submitScore } from "@/data/scores";

/** Submit the lane timeline. The server replays the run and rejects any claimed number that does not match. */
export async function POST(req: Request) {
  await connection();
  if (!allow(`score:${ipOf(req)}`, 30, 10 * 60_000)) return Response.json({ error: "Too many runs from here in a short time. Take a breath and try again soon." }, { status: 429 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.packId !== "string") return Response.json({ error: "Missing run." }, { status: 400 });
  const r = await submitScore({ packId: body.packId, timeline: body.timeline, claimedUsd: body.claimedUsd, player: body.player ?? null, mode: body.mode, device: body.device, hints: body.hints });
  if (!r.ok) return Response.json({ error: r.reason }, { status: r.status });
  return Response.json(r);
}
