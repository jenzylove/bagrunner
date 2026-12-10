import { connection } from "next/server";
import { getCrowd } from "@/data/crowd";

/** How every player called each moment of one wallet day: [SELL, HOLD, BUY MORE] per gate. */
export async function GET(_req: Request, ctx: RouteContext<"/api/crowd/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const c = await getCrowd(id);
  return Response.json(c ?? { packId: id, runs: 0, gates: [] }, { headers: { "cache-control": "no-store" } });
}
