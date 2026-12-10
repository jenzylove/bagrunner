import { connection } from "next/server";
import { makeCall } from "@/data/calls";
import { allow, ipOf } from "@/data/limits";
import { getPack } from "@/data/scores";
import type { Lane } from "@/pack/types";

const OWNER = /^dev-[a-z0-9]{8,32}$/;

/** Make today's call on one holding of a bag. Stamped on Solana, graded 24 hours later. */
export async function POST(req: Request) {
  await connection();
  const b = await req.json().catch(() => null);
  if (!b || ![-1, 0, 1].includes(b.lane)) return Response.json({ error: "Pick SELL, HOLD or BUY MORE." }, { status: 400 });
  // the demo wallet's calls are made by the owner with a private key; everyone else calls from their own device
  const demo = typeof b.key === "string" && !!process.env.DEMO_CALL_KEY && b.key === process.env.DEMO_CALL_KEY;
  const owner = demo ? "demo" : b.owner;
  if (!demo && (typeof owner !== "string" || !OWNER.test(owner))) return Response.json({ error: "Missing player." }, { status: 400 });
  const pack = typeof b.packId === "string" ? await getPack(b.packId) : null;
  const c = pack?.bagday?.contributions.find((x) => x.token === b.token && x.pool);
  if (!c) return Response.json({ error: "That token is not in this bag." }, { status: 400 });
  if (!allow(`call:${ipOf(req)}`, 20, 60 * 60_000)) return Response.json({ error: "That is a lot of calls. Try again in an hour." }, { status: 429 });
  try {
    const call = await makeCall(owner, { token: c.token, symbol: c.symbol, pool: c.pool! }, b.lane as Lane, pack!.id);
    return Response.json({ call });
  } catch (e) {
    const m = (e as Error).message;
    return Response.json({ error: m.startsWith("You already") || m.startsWith("We could not") ? m : "We could not save your call right now. Try again in a minute." }, { status: 409 });
  }
}
