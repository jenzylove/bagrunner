import { connection } from "next/server";
import { trendingPools } from "@/data/coingecko";
import { recordAll, watch } from "@/data/recorder";

/**
 * Every few minutes (a scheduled GitHub Action calls this with the shared secret):
 * keep the tokens trending now on the watch list (practice bags pick from them), then record every watched token.
 */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });
  const trending = await trendingPools(1).catch(() => []);
  await watch(trending.slice(0, 10).map((p) => ({ token: p.token, pool: p.pool, symbol: p.name.split(" / ")[0], why: "trending" })));
  const r = await recordAll();
  return Response.json(r);
}
