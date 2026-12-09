import { connection } from "next/server";
import { allow, ipOf } from "@/data/limits";
import { prepareMemo } from "@/data/memo";
import { getScore } from "@/data/scores";

export async function POST(req: Request) {
  await connection();
  if (!allow(`memo:${ipOf(req)}`, 12, 60 * 60_000)) return Response.json({ error: "Too many signing attempts from here. Try again in a while." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const score = body?.scoreId ? await getScore(String(body.scoreId)) : null;
  if (!score) return Response.json({ error: "Score not found." }, { status: 404 });
  if (!score.player || score.player !== body.player) return Response.json({ error: "Only the player who ran it can sign this score." }, { status: 403 });
  if (score.memoTx) return Response.json({ error: "This score is already signed.", memoTx: score.memoTx }, { status: 409 });
  try {
    return Response.json(await prepareMemo(score, score.player));
  } catch (e) {
    console.error("memo prepare failed", (e as Error).message);
    return Response.json({ error: "Signing is not available right now. Try again in a minute." }, { status: 503 });
  }
}
