import { connection } from "next/server";
import { pickFor } from "@/data/picks";
import { MOMENT_KINDS, type MomentKind } from "@/pack/moments";

/** The next real wallet day to train one kind of moment: the unplayed day with the most of it. */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") as MomentKind | null;
  const not = (url.searchParams.get("not") ?? "").split(",").filter(Boolean).slice(0, 50);
  if (kind && !MOMENT_KINDS.includes(kind)) return Response.json({ error: "Pick a kind of moment to train." }, { status: 400 });
  const next = await pickFor(kind, not);
  if (!next) return Response.json({ error: "No other wallet day is ready yet. Try again tomorrow." }, { status: 404 });
  return Response.json(next, { headers: { "cache-control": "no-store" } });
}
