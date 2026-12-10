import { after, connection } from "next/server";
import { recordIfDue } from "@/data/recorder";
import { getPack } from "@/data/scores";

export async function GET(_req: Request, ctx: RouteContext<"/api/pack/[id]">) {
  await connection();
  after(recordIfDue);
  const { id } = await ctx.params;
  const pack = await getPack(id);
  if (!pack) return Response.json({ error: "Run not found." }, { status: 404 });
  return Response.json(pack, { headers: { "cache-control": "public, max-age=300" } });
}
