import { connection } from "next/server";
import { boardId, getBoard, getScore, publicEntry, rankBoard } from "@/data/scores";
import { writeJSON } from "@/data/store";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Attach a player to a guest score after they sign in. Needs the claim token only the submitting browser holds. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const s = body?.scoreId ? await getScore(String(body.scoreId)) : null;
  if (!s) return Response.json({ error: "Score not found." }, { status: 404 });
  if (typeof body.player !== "string" || !ADDR.test(body.player)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  if (!s.claimToken || body.claimToken !== s.claimToken) return Response.json({ error: "Only the browser that ran this score can claim it." }, { status: 403 });
  if (s.player && s.player !== body.player) return Response.json({ error: "This score belongs to someone else." }, { status: 403 });
  s.player = body.player;
  await writeJSON(`scores/${s.id}.json`, s);
  const b = await getBoard(boardId(s.packId, s.mode));
  b.entries = rankBoard(b.entries, publicEntry(s));
  await writeJSON(`boards/${boardId(s.packId, s.mode)}.json`, b);
  return Response.json({ ok: true, entry: publicEntry(s) });
}
