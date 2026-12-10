import { connection } from "next/server";
import { allow, dailyCap, ipOf } from "@/data/limits";
import { buildWalletDay } from "@/data/bagday";
import { readJSON, writeJSON } from "@/data/store";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const HOUR = 3600;

/** Plain reasons a wallet gets the practice bag instead of its own run. */
const PRACTICE: Record<string, string> = {
  EMPTY_WALLET: "This wallet is empty, so there is no bag to run yet. Start a practice bag.",
  TINY_BAG: "This bag is under $5, too small to make a real run. Start a practice bag.",
  CALM_BAG: "This bag barely moved yesterday. Start a practice bag on something livelier.",
};

/**
 * Bagday: the bag a wallet holds now, run through yesterday on real CoinGecko prices.
 * Cached for an hour per wallet; builds are rate limited because each one costs many API calls.
 */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const address = body?.address;
  if (typeof address !== "string" || !ADDR.test(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  const now = Math.floor(Date.now() / 1000);
  const cached = await readJSON<{ id?: string; practice?: string; at: number }>(`bag/${address}.json`);
  if (cached && now - cached.at < HOUR) return cached.id ? Response.json({ id: cached.id, cached: true }) : Response.json({ practice: true, reason: cached.practice });
  if (!allow(`bag:${ipOf(req)}`, 6, 60 * 60_000)) return Response.json({ error: "You have built a few bags already. Try again in an hour." }, { status: 429 });
  if (!(await dailyCap("bag-all", 400))) return Response.json({ error: "Bag runs are busy today. Try again tomorrow." }, { status: 429 });
  try {
    const pack = await buildWalletDay(address, now);
    await writeJSON(`packs/${pack.id}.json`, pack);
    await writeJSON(`bag/${address}.json`, { id: pack.id, at: now });
    return Response.json({ id: pack.id });
  } catch (e) {
    const code = (e as Error).message;
    if (PRACTICE[code]) {
      await writeJSON(`bag/${address}.json`, { practice: PRACTICE[code], at: now });
      return Response.json({ practice: true, reason: PRACTICE[code] });
    }
    console.error("bag build failed", address.slice(0, 4), code);
    return Response.json({ error: "We could not build your bag right now. Try again in a minute." }, { status: 502 });
  }
}
