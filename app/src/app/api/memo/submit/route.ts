import { connection } from "next/server";
import { submitMemo } from "@/data/memo";
import { attachMemo, getScore } from "@/data/scores";

export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const score = body?.scoreId ? await getScore(String(body.scoreId)) : null;
  if (!score) return Response.json({ error: "Score not found." }, { status: 404 });
  if (!score.player || score.player !== body.player) return Response.json({ error: "Only the player who ran it can sign this score." }, { status: 403 });
  if (score.memoTx) return Response.json({ memoTx: score.memoTx });
  try {
    const tx = await submitMemo(score, score.player, String(body.tx ?? ""));
    await attachMemo(score.id, tx);
    return Response.json({ memoTx: tx });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
