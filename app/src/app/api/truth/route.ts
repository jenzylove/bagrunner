import { connection } from "next/server";
import { bagUsd, priceBefore } from "@/pack/build";
import { getIndex, getPack } from "@/data/scores";
import type { RunPack } from "@/pack/types";

/**
 * The number on the front screen, recomputed from every curated real wallet day:
 * how often real traders' moves were right, and how many beat simply holding their starting bag.
 */
export async function GET() {
  await connection();
  const idx = await getIndex();
  const ids = [...new Set([...(idx?.pool ?? []), ...(idx?.trenches ?? []), ...(idx?.daily ? [idx.daily] : [])])].filter((id) => !/^(own|bag|prac|demo)-/.test(id));
  const packs = (await Promise.all(ids.map((id) => getPack(id)))).filter((p): p is RunPack => !!p);
  let moves = 0;
  let right = 0;
  let beatHold = 0;
  for (const p of packs) {
    for (const g of p.gates) {
      if (g.kind !== "wallet" || g.ghost === 0) continue;
      moves++;
      if (g.ghost === g.best) right++;
    }
    const hold = bagUsd({ tokens: p.bag.tokens, cash: p.bag.cash }, priceBefore(p.prices, p.window.end));
    if (p.ghost.final.usd > hold) beatHold++;
  }
  return Response.json({ wallets: packs.length, moves, right, beatHold }, { headers: { "cache-control": "public, max-age=3600" } });
}
