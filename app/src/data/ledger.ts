// The ledger: every public wallet day ever curated, boiled down to what the report reads. It is how the
// report keeps all-time numbers once a day drops out of the playable pool. Server only.
import { summarize, type DaySummary } from "@/pack/report";
import type { RunPack } from "@/pack/types";
import { isPublicPack } from "./crowd";
import { getIndex, getPack } from "./scores";
import { listKeys, readJSON, writeJSON } from "./store";

const KEY = "ledger.json";
type Ledger = { v: 1; days: DaySummary[] };

/** Add wallet days (only public ones), newest first, without duplicates. */
export async function addToLedger(packs: RunPack[]): Promise<number> {
  const add = packs.filter((p) => isPublicPack(p.id)).map(summarize);
  if (!add.length) return 0;
  const cur = (await readJSON<Ledger>(KEY)) ?? { v: 1, days: [] };
  const ids = new Set(add.map((d) => d.id));
  const days = [...add, ...cur.days.filter((d) => !ids.has(d.id))].sort((a, b) => b.start - a.start);
  await writeJSON(KEY, { v: 1, days } satisfies Ledger);
  return add.length;
}

/**
 * All wallet days on record. Days stored before the ledger existed (or shipped in public/packs) are
 * summarised the first time they are missed, a batch at a time, and written back.
 */
export async function getLedger(opts: { fill?: number } = {}): Promise<DaySummary[]> {
  const cur = (await readJSON<Ledger>(KEY)) ?? { v: 1, days: [] };
  // a day summarised before a field was added is summarised again
  const have = new Set(cur.days.filter((d) => d.address !== undefined).map((d) => d.id));
  const idx = await getIndex();
  const stored = (await listKeys("packs/")).map((k) => k.replace(/^packs\//, "").replace(/\.json$/, ""));
  const known = [...new Set([...(idx?.daily ? [idx.daily] : []), ...(idx?.pool ?? []), ...(idx?.trenches ?? []), ...(idx?.archive ?? []), ...stored])];
  const missing = known.filter((id) => id !== "index" && isPublicPack(id) && !have.has(id)).slice(0, opts.fill ?? 80);
  if (!missing.length) return cur.days;
  const packs = (await Promise.all(missing.map((id) => getPack(id)))).filter((p): p is RunPack => !!p);
  if (!packs.length) return cur.days;
  await addToLedger(packs);
  return ((await readJSON<Ledger>(KEY)) ?? cur).days;
}
