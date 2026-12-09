import { connection } from "next/server";
import { allow, dailyCap, ipOf } from "@/data/limits";
import { buildPack, busiestToken } from "@/data/runpack";
import { readJSON, writeJSON } from "@/data/store";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const HOUR = 3600;

/**
 * Build a Run Pack from the caller's own wallet: its busiest token over the last 3 days.
 * Own packs get their own id space ("own-") so they can never replace a curated or daily pack.
 * Results and failures are cached for an hour; builds are rate limited because each one costs many API calls.
 */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const address = body?.address;
  if (typeof address !== "string" || !ADDR.test(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  const now = Math.floor(Date.now() / 1000);
  const cached = await readJSON<{ id?: string; error?: string; at: number }>(`own/${address}.json`);
  if (cached && now - cached.at < HOUR) return cached.id ? Response.json({ id: cached.id, cached: true }) : Response.json({ error: cached.error }, { status: 422 });
  if (!allow(`own:${ipOf(req)}`, 3, 60 * 60_000)) return Response.json({ error: "You have built a few runs already. Try again in an hour." }, { status: 429 });
  if (!(await dailyCap("own-all", 250))) return Response.json({ error: "Own wallet runs are busy today. Try again tomorrow." }, { status: 429 });
  let friendly = "We could not build your run right now. Try again in a minute.";
  try {
    const token = await busiestToken(address, now);
    if (!token) {
      friendly = "No token trades in your last 3 days, so there is no day to run yet.";
      throw new Error("no token");
    }
    const pack = await buildPack(address, token, { now });
    pack.id = `own-${pack.id}`;
    await writeJSON(`packs/${pack.id}.json`, pack);
    await writeJSON(`own/${address}.json`, { id: pack.id, at: now });
    return Response.json({ id: pack.id });
  } catch (e) {
    const msg = (e as Error).message;
    console.error("own wallet build failed", address.slice(0, 4), msg);
    if (/gates|window|no trades|no wallet trades/.test(msg))
      friendly = "Your last 3 days do not have enough trading moments for a run yet. Trade a token a few times and come back.";
    // remember a real "not enough data" answer for an hour; temporary failures can be retried
    if (friendly !== "We could not build your run right now. Try again in a minute.") await writeJSON(`own/${address}.json`, { error: friendly, at: now });
    return Response.json({ error: friendly }, { status: 422 });
  }
}
