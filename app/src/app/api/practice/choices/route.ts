import { connection } from "next/server";
import { practiceChoices } from "@/data/bagday";

/** Tokens a practice bag can start on, trending now on Solana (CoinGecko). */
export async function GET() {
  await connection();
  try {
    return Response.json({ choices: await practiceChoices() }, { headers: { "cache-control": "public, max-age=300" } });
  } catch {
    return Response.json({ error: "We could not load trending tokens right now. Try again in a minute." }, { status: 502 });
  }
}
