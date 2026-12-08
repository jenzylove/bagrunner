import { connection } from "next/server";
import { getIndex } from "@/data/scores";

/** Today's Daily Wallet and the pool of extra runs. */
export async function GET() {
  await connection();
  const idx = await getIndex();
  if (!idx?.daily) return Response.json({ error: "No daily wallet yet." }, { status: 503 });
  return Response.json(idx, { headers: { "cache-control": "no-store" } });
}
