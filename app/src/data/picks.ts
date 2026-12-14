// Which real wallet day to run next: the one that tests a kind of moment most, among days not played yet. Server only.
import { momentOf, type MomentKind } from "@/pack/moments";
import type { RunPack } from "@/pack/types";
import { isPublicPack } from "./crowd";
import { getLedger } from "./ledger";
import { getIndex, getPack } from "./scores";

export async function publicPacks(): Promise<RunPack[]> {
  const idx = await getIndex();
  const ids = [...new Set([...(idx?.daily ? [idx.daily] : []), ...(idx?.pool ?? []), ...(idx?.trenches ?? [])])].filter(isPublicPack).slice(0, 60);
  return (await Promise.all(ids.map((id) => getPack(id)))).filter((p): p is RunPack => !!p);
}

export async function pickFor(moment: MomentKind | null, played: string[]): Promise<{ id: string; tests: number } | null> {
  // every wallet day on record, older backfilled days included, read from the ledger rather than 50 KB packs
  const days = (await getLedger({ fill: 20 })).filter((d) => isPublicPack(d.id));
  if (!days.length) {
    const packs = await publicPacks();
    const pool = packs.filter((p) => !played.includes(p.id));
    const from = pool.length ? pool : packs;
    if (!from.length) return null;
    return from.map((p) => ({ id: p.id, tests: moment ? p.gates.filter((g) => momentOf(p, g) === moment).length : 0 })).sort((a, b) => b.tests - a.tests)[0];
  }
  const fresh = days.filter((d) => !played.includes(d.id));
  const pool = fresh.length ? fresh : days;
  return pool.map((d) => ({ id: d.id, tests: moment ? d.moments.filter((g) => g.kind === moment).length : 0 })).sort((a, b) => b.tests - a.tests)[0];
}
