import { after, connection } from "next/server";
import { recordIfDue } from "@/data/recorder";
import { factFor } from "@/data/calls";
import { getPack } from "@/data/scores";

/** Today card: one plain fact about right now for each of a bag's biggest holdings (never a forecast). */
export async function GET(req: Request) {
  await connection();
  after(recordIfDue);
  const id = new URL(req.url).searchParams.get("pack") ?? "";
  const pack = id ? await getPack(id) : null;
  if (!pack?.bagday) return Response.json({ error: "Run not found." }, { status: 404 });
  const tokens = pack.bagday.contributions
    .filter((c) => c.pool)
    .sort((a, b) => b.endUsd - a.endUsd)
    .slice(0, 3)
    .map((c) => ({ token: c.token, symbol: c.symbol, pool: c.pool! }));
  const facts = (await Promise.allSettled(tokens.map((t) => factFor(t)))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  if (!facts.length) return Response.json({ error: "We could not read today's market right now. Try again in a minute." }, { status: 502 });
  return Response.json({ facts }, { headers: { "cache-control": "public, max-age=120" } });
}
