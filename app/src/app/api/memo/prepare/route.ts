import { connection } from "next/server";
import { prepareMemo } from "@/data/memo";
import { getScore } from "@/data/scores";

export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const score = body?.scoreId ? await getScore(String(body.scoreId)) : null;
  if (!score) return Response.json({ error: "Score not found." }, { status: 404 });
  if (!score.player || score.player !== body.player) return Response.json({ error: "Only the player who ran it can sign this score." }, { status: 403 });
  if (score.memoTx) return Response.json({ error: "This score is already signed.", memoTx: score.memoTx }, { status: 409 });
  try {
    return Response.json(await prepareMemo(score, score.player));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 503 });
  }
}
