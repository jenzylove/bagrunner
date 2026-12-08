import { connection } from "next/server";
import { getBoard, getScore } from "@/data/scores";
import { writeJSON } from "@/data/store";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Attach a player to a guest score after they sign in. Only unclaimed scores; signing the memo proves ownership. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const s = body?.scoreId ? await getScore(String(body.scoreId)) : null;
  if (!s) return Response.json({ error: "Score not found." }, { status: 404 });
  if (typeof body.player !== "string" || !ADDR.test(body.player)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  if (s.player && s.player !== body.player) return Response.json({ error: "This score belongs to someone else." }, { status: 403 });
  s.player = body.player;
  s.name = `${s.player!.slice(0, 4)}…${s.player!.slice(-4)}`;
  await writeJSON(`scores/${s.id}.json`, s);
  const b = await getBoard(s.packId);
  const e = b.entries.find((x) => x.id === s.id);
  if (e) {
    e.player = s.player;
    e.name = s.name;
    await writeJSON(`boards/${s.packId}.json`, b);
  }
  return Response.json({ ok: true, entry: s });
}
