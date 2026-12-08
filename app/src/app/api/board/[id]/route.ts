import { connection } from "next/server";
import { getBoard } from "@/data/scores";

export async function GET(_req: Request, ctx: RouteContext<"/api/board/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const b = await getBoard(id);
  return Response.json({ ...b, entries: b.entries.slice(0, 25) }, { headers: { "cache-control": "no-store" } });
}
