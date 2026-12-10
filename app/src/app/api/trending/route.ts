import { after, connection } from "next/server";
import { recordIfDue } from "@/data/recorder";
import { trendingPools } from "@/data/coingecko";

// Live trending Solana tokens for the city billboards. Cached per server instance for ten minutes.
let cache: { at: number; items: { symbol: string; h24: number }[] } | null = null;

export async function GET() {
  await connection();
  after(recordIfDue);
  if (!cache || Date.now() - cache.at > 600_000) {
    try {
      const pools = await trendingPools(1);
      const seen = new Set<string>();
      const items = pools
        .map((p) => ({ symbol: p.name.split(" / ")[0].slice(0, 10), h24: Math.round(p.h24 * 10) / 10 }))
        .filter((x) => !seen.has(x.symbol) && seen.add(x.symbol))
        .slice(0, 8);
      cache = { at: Date.now(), items };
    } catch {
      if (!cache) return Response.json({ items: [] }, { headers: { "cache-control": "no-store" } });
    }
  }
  return Response.json({ items: cache.items, at: Math.floor(cache.at / 1000) }, { headers: { "cache-control": "public, max-age=300" } });
}
