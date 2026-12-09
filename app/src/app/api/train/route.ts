import { connection } from "next/server";
import { getIndex, getPack } from "@/data/scores";
import { LEAK_TESTS_BEST, type LeakKind } from "@/pack/verdict";

const LEAKS = Object.keys(LEAK_TESTS_BEST) as LeakKind[];

/**
 * Train your weak spot: a real day from the pool whose gates test this leak the most
 * (drops for held drops and bought tops, runs for sold early and missed runs).
 */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const leak = url.searchParams.get("leak") as LeakKind;
  const not = url.searchParams.get("not") ?? "";
  if (!LEAKS.includes(leak)) return Response.json({ error: "Pick a habit to train." }, { status: 400 });
  const idx = await getIndex();
  const ids = [...new Set([...(idx?.pool ?? []), ...(idx?.trenches ?? [])])].filter((id) => id !== not && !id.startsWith("own-")).slice(0, 40);
  const packs = (await Promise.all(ids.map((id) => getPack(id)))).filter((p) => p !== null);
  const want = LEAK_TESTS_BEST[leak];
  const scored = packs
    .map((p) => ({ id: p.id, tests: p.gates.filter((g) => g.best === want).length }))
    .filter((x) => x.tests > 0)
    .sort((a, b) => b.tests - a.tests);
  if (!scored.length) return Response.json({ error: "No training day is ready for this habit yet. Try again tomorrow." }, { status: 404 });
  // among the best few, pick one at random so training does not repeat the same day
  const top = scored.slice(0, 4);
  const pick = top[Math.floor(Math.random() * top.length)];
  return Response.json({ id: pick.id, tests: pick.tests, leak }, { headers: { "cache-control": "no-store" } });
}
