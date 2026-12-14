import { connection } from "next/server";
import { allow, dailyCap, ipOf } from "@/data/limits";
import { ADDR, buildMine, MINE_TTL, readMine, sampleTrader } from "@/data/mine";

/** GET ?address=: a wallet's graded trades if they are already built. GET ?sample=1: a real curated trader to try. */
export async function GET(req: Request) {
  await connection();
  const sp = new URL(req.url).searchParams;
  if (sp.get("sample")) {
    const address = await sampleTrader(sp.getAll("skip"));
    return address ? Response.json({ address }) : Response.json({ error: "No curated traders yet." }, { status: 404 });
  }
  const address = sp.get("address") ?? "";
  if (!ADDR.test(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  const m = await readMine(address);
  return m ? Response.json(m) : Response.json({ address, pending: true }, { status: 404 });
}

/**
 * Build the grade for any wallet. Each build reads a few token days from CoinGecko, so results are kept for
 * 6 hours and builds are rate limited by IP and capped per day.
 */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  const address = body?.address;
  if (typeof address !== "string" || !ADDR.test(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  const now = Math.floor(Date.now() / 1000);
  const cached = await readMine(address);
  if (cached && now - cached.at < MINE_TTL) return Response.json(cached);
  if (!allow(`mine:${ipOf(req)}`, 5, 60 * 60_000)) return Response.json({ error: "You have graded a few wallets already. Try again in an hour." }, { status: 429 });
  if (!(await dailyCap("mine-all", 300))) return Response.json({ error: "The grader is busy today. Try again tomorrow." }, { status: 429 });
  try {
    return Response.json(await buildMine(address));
  } catch (e) {
    console.error("mine build failed", address.slice(0, 4), (e as Error).message);
    return Response.json({ error: "We could not read this wallet right now. Try again in a minute." }, { status: 502 });
  }
}
