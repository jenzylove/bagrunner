import { connection } from "next/server";
import { buildWalletDay } from "@/data/bagday";
import { readJSON, writeJSON } from "@/data/store";

/** The demo wallet: a real, busy Solana wallet anyone can try without connecting. Its calls are the owner's real calls. */
const DEMO_WALLET = process.env.DEMO_WALLET || "7iRo63BzGA3BoXyNhrhR3WNzBzRN1WP4bDik4Q5t9fDR";
const HOUR = 3600;

export async function POST() {
  await connection();
  const now = Math.floor(Date.now() / 1000);
  const cached = await readJSON<{ id: string; at: number }>("demo/latest.json");
  if (cached && now - cached.at < HOUR) return Response.json({ id: cached.id, cached: true });
  try {
    const pack = await buildWalletDay(DEMO_WALLET, now);
    pack.id = `demo-${pack.id}`;
    pack.bagday!.demo = true;
    await writeJSON(`packs/${pack.id}.json`, pack);
    await writeJSON("demo/latest.json", { id: pack.id, at: now });
    return Response.json({ id: pack.id });
  } catch (e) {
    console.error("demo build failed", (e as Error).message);
    if (cached) return Response.json({ id: cached.id, cached: true });
    return Response.json({ error: "The demo wallet is not ready right now. Try again in a minute." }, { status: 502 });
  }
}
