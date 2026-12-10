import { connection } from "next/server";
import { buildPracticeDay, practiceChoices, type PracticeChoice } from "@/data/bagday";
import { allow, dailyCap, ipOf } from "@/data/limits";
import { readJSON, writeJSON } from "@/data/store";

const OWNER = /^([1-9A-HJ-NP-Za-km-z]{32,44}|dev-[a-z0-9]{8,32})$/;
const HOUR = 3600;
type Saved = { choice: PracticeChoice; at: number; packId?: string; builtAt?: number };

/**
 * Start or replay a practice bag: $100 of pretend money in a trending token, run through its real yesterday.
 * The owner is a wallet address, or a device id before a wallet is connected.
 */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const owner = body?.owner;
  if (typeof owner !== "string" || !OWNER.test(owner)) return Response.json({ error: "Missing player." }, { status: 400 });
  const now = Math.floor(Date.now() / 1000);
  const saved = await readJSON<Saved>(`practice/${owner}.json`);
  let choice = saved?.choice ?? null;
  if (typeof body.token === "string" && body.token !== choice?.token) {
    const pick = (await practiceChoices()).find((c) => c.token === body.token);
    if (!pick) return Response.json({ error: "That token is not one of today's choices. Pick another." }, { status: 400 });
    choice = pick;
  }
  if (!choice) return Response.json({ error: "Pick a token for your practice bag first." }, { status: 400 });
  if (saved?.packId && saved.choice.token === choice.token && saved.builtAt && now - saved.builtAt < HOUR) return Response.json({ id: saved.packId, choice, cached: true });
  if (!allow(`prac:${ipOf(req)}`, 8, 60 * 60_000)) return Response.json({ error: "You have built a few bags already. Try again in an hour." }, { status: 429 });
  if (!(await dailyCap("prac-all", 600))) return Response.json({ error: "Practice bags are busy today. Try again tomorrow." }, { status: 429 });
  try {
    const pack = await buildPracticeDay(owner, choice, now);
    await writeJSON(`packs/${pack.id}.json`, pack);
    await writeJSON(`practice/${owner}.json`, { choice, at: saved?.choice.token === choice.token ? saved.at : now, packId: pack.id, builtAt: now } satisfies Saved);
    return Response.json({ id: pack.id, choice });
  } catch (e) {
    console.error("practice build failed", (e as Error).message);
    return Response.json({ error: "We could not build that practice bag right now. Try another token." }, { status: 502 });
  }
}
