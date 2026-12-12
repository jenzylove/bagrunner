import { connection } from "next/server";
import { getPack } from "@/data/scores";
import { verdict } from "@/pack/verdict";

export async function GET(_req: Request, ctx: RouteContext<"/api/verdict/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const pack = await getPack(id);
  if (!pack) return Response.json({ error: "Run not found." }, { status: 404 });
  return Response.json(verdict(pack, pack.id.startsWith("own-") ? "you" : "wallet"));
}
