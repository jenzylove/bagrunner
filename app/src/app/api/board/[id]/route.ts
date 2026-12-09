import { connection } from "next/server";
import { getBoard, publicEntry, rankBoard } from "@/data/scores";

export async function GET(_req: Request, ctx: RouteContext<"/api/board/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const b = await getBoard(id);
  return Response.json({ ...b, entries: rankBoard(b.entries).slice(0, 25).map(publicEntry) }, { headers: { "cache-control": "no-store" } });
}
