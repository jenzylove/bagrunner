import { connection } from "next/server";
import { buildPack, busiestToken } from "@/data/runpack";
import { readJSON, writeJSON } from "@/data/store";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Build a Run Pack from the caller's own wallet: its busiest token over the last 3 days. Cached for an hour. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const address = body?.address;
  if (typeof address !== "string" || !ADDR.test(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  const cached = await readJSON<{ id: string; at: number }>(`own/${address}.json`);
  const now = Math.floor(Date.now() / 1000);
  if (cached && now - cached.at < 3600) return Response.json({ id: cached.id, cached: true });
  try {
    const token = await busiestToken(address, now);
    if (!token) return Response.json({ error: "No token trades in your last 3 days, so there is no day to run yet." }, { status: 422 });
    const pack = await buildPack(address, token, { now });
    await writeJSON(`packs/${pack.id}.json`, pack);
    await writeJSON(`own/${address}.json`, { id: pack.id, at: now });
    return Response.json({ id: pack.id });
  } catch (e) {
    const msg = (e as Error).message;
    console.error("own wallet build failed", address.slice(0, 4), msg);
    const friendly = /gates|window|no trades|no wallet trades/.test(msg)
      ? "Your last 3 days do not have enough trading moments for a run yet. Trade a token a few times and come back."
      : "We could not build your run right now. Try again in a minute.";
    return Response.json({ error: friendly }, { status: 422 });
  }
}
