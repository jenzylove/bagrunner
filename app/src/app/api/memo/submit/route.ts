import { connection } from "next/server";
import { allow, dailyCap, ipOf } from "@/data/limits";
import { submitMemo } from "@/data/memo";
import { attachMemo, getScore } from "@/data/scores";
import { writeJSON } from "@/data/store";

/** Co sign and send a score memo. The server pays the fee, so it is capped per wallet and per day. */
export async function POST(req: Request) {
  await connection();
  if (!allow(`memo:${ipOf(req)}`, 12, 60 * 60_000)) return Response.json({ error: "Too many signing attempts from here. Try again in a while." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const score = body?.scoreId ? await getScore(String(body.scoreId)) : null;
  if (!score) return Response.json({ error: "Score not found." }, { status: 404 });
  if (!score.player || score.player !== body.player) return Response.json({ error: "Only the player who ran it can sign this score." }, { status: 403 });
  if (score.memoTx) return Response.json({ memoTx: score.memoTx });
  if (score.memoPendingAt && Date.now() - score.memoPendingAt < 90_000) return Response.json({ error: "This score is already being signed. Give it a moment." }, { status: 409 });
  if (!(await dailyCap(`memo-${score.player}`, 3))) return Response.json({ error: "You have signed 3 scores today. Come back tomorrow." }, { status: 429 });
  if (!(await dailyCap("memo-all", 400))) return Response.json({ error: "Signing is paused for today. Your score is still on the board." }, { status: 429 });
  // lock before sending so two parallel submits cannot both be paid for
  score.memoPendingAt = Date.now();
  await writeJSON(`scores/${score.id}.json`, score);
  try {
    const tx = await submitMemo(score, score.player, String(body.tx ?? ""));
    await attachMemo(score.id, tx);
    return Response.json({ memoTx: tx });
  } catch (e) {
    console.error("memo submit failed", (e as Error).message);
    score.memoPendingAt = undefined;
    await writeJSON(`scores/${score.id}.json`, score);
    return Response.json({ error: "The signature could not be sent. Try again." }, { status: 422 });
  }
}
