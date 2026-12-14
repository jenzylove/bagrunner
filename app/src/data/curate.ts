// The curation agent: finds dramatic wallet days, builds packs, publishes the Daily Wallet. No hand touch.
import { addToLedger } from "./ledger";
import { botTimeline, outcome } from "@/game/run";
import type { Lane, RunPack } from "@/pack/types";
import { callCount } from "./coingecko";
import { buildPack, findCandidates } from "./runpack";
import { getIndex, type Index } from "./scores";
import { writeJSON } from "./store";

/** Share of random lane players the Dump catches on this pack (fixed seed, so it is repeatable). */
export function brutality(p: RunPack, tries = 200): number {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let caught = 0;
  for (let k = 0; k < tries; k++) if (outcome(p, botTimeline(p, p.gates.map(() => (Math.floor(rnd() * 3) - 1) as Lane), 0.8, rnd)).caught) caught++;
  return caught / tries;
}

export async function curate(opts: { maxPacks?: number; deadlineMs?: number; log?: (s: string) => void } = {}) {
  const log = opts.log ?? (() => {});
  const stopAt = Date.now() + (opts.deadlineMs ?? 240_000);
  const cands = await findCandidates({ log, pools: 8, walletsPerPool: 5 });
  log(`${cands.length} candidates`);
  const packs: RunPack[] = [];
  const used = new Set<string>();
  for (const c of cands) {
    if (packs.length >= (opts.maxPacks ?? 5) || Date.now() > stopAt) break;
    if (used.has(c.wallet)) continue;
    try {
      const p = await buildPack(c.wallet, c.token, { log });
      used.add(c.wallet);
      packs.push(p);
      await writeJSON(`packs/${p.id}.json`, p);
      log(`built ${p.id}: drama ${p.drama}, ${p.identity.title}`);
    } catch (e) {
      log(`skip ${c.wallet.slice(0, 6)}: ${(e as Error).message}`);
    }
  }
  const ranked = packs.map((p) => ({ p, b: brutality(p) })).sort((a, b) => b.p.drama - a.p.drama);
  const playable = ranked.filter((x) => x.p.identity.kind !== "bot" && x.b <= 0.65);
  const daily = (playable[0] ?? ranked.find((x) => x.p.identity.kind !== "bot") ?? ranked[0])?.p;
  const prev: Index = (await getIndex()) ?? { daily: null, pool: [], builtAt: 0 };
  const day = new Date().toISOString().slice(0, 10);
  const index: Index = {
    daily: daily?.id ?? prev.daily,
    pool: [...new Set([...ranked.map((x) => x.p.id), ...prev.pool])].slice(0, 60),
    trenches: [...new Set([...ranked.filter((x) => x.b > 0.5).map((x) => x.p.id), ...(prev.trenches ?? [])])].slice(0, 30),
    builtAt: Math.floor(Date.now() / 1000),
    history: daily ? [{ day, id: daily.id }, ...(prev.history ?? []).filter((h) => h.day !== day)].slice(0, 60) : prev.history,
  };
  await writeJSON("packs/index.json", index);
  await addToLedger(packs);
  log(`daily ${index.daily}; ${packs.length} packs; ${callCount} CoinGecko calls`);
  return { index, built: packs.map((p) => p.id), calls: callCount };
}
