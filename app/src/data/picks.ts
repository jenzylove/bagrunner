// Which real wallet day to run next: the one that tests a kind of moment most, among days not played yet. Server only.
import { momentOf, type MomentKind } from "@/pack/moments";
import type { RunPack } from "@/pack/types";
import { isPublicPack } from "./crowd";
import { getIndex, getPack } from "./scores";

export async function publicPacks(): Promise<RunPack[]> {
  const idx = await getIndex();
  const ids = [...new Set([...(idx?.daily ? [idx.daily] : []), ...(idx?.pool ?? []), ...(idx?.trenches ?? [])])].filter(isPublicPack).slice(0, 60);
  return (await Promise.all(ids.map((id) => getPack(id)))).filter((p): p is RunPack => !!p);
}

export async function pickFor(moment: MomentKind | null, played: string[]): Promise<{ id: string; tests: number } | null> {
  const packs = await publicPacks();
  const fresh = packs.filter((p) => !played.includes(p.id));
  const pool = fresh.length ? fresh : packs;
  if (!pool.length) return null;
  const scored = pool.map((p) => ({ id: p.id, tests: moment ? p.gates.filter((g) => momentOf(p, g) === moment).length : 0 })).sort((a, b) => b.tests - a.tests);
  return scored[0];
}
