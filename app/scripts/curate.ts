// Curation agent run: find dramatic wallet days, build packs, pick the Daily Wallet.
// Usage: npx tsx --env-file=.env scripts/curate.ts [maxPacks]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { buildPack, findCandidates } from "@/data/runpack";
import { callCount } from "@/data/coingecko";
import type { RunPack } from "@/pack/types";

process.env.CG_CACHE_DIR ??= ".cache/cg";
const OUT = "public/packs";
const max = Number(process.argv[2] ?? 6);
const log = (s: string) => console.log(s);

async function main() {
  const cands = await findCandidates({ log });
  log(`\n${cands.length} candidates`);
  const packs: RunPack[] = [];
  const usedWallets = new Set<string>();
  for (const c of cands) {
    if (packs.length >= max) break;
    if (usedWallets.has(c.wallet)) continue;
    try {
      log(`\nbuilding ${c.wallet.slice(0, 6)} on ${c.symbol}`);
      const p = await buildPack(c.wallet, c.token, { log });
      packs.push(p);
      usedWallets.add(c.wallet);
      log(`  ok ${p.id}: ${p.gates.length} gates, drama ${p.drama}, ${p.identity.title}, $${p.bag.startUsd} -> $${p.ghost.final.usd}`);
    } catch (e) {
      log(`  failed: ${(e as Error).message}`);
    }
  }
  await mkdir(OUT, { recursive: true });
  for (const p of packs) await writeFile(`${OUT}/${p.id}.json`, JSON.stringify(p));
  let index: { daily: string | null; pool: string[]; builtAt: number } = { daily: null, pool: [], builtAt: 0 };
  try {
    index = JSON.parse(await readFile(`${OUT}/index.json`, "utf8"));
  } catch {}
  const ranked = [...packs].sort((a, b) => b.drama - a.drama);
  const daily = ranked.find((p) => p.identity.kind !== "bot") ?? ranked[0];
  index = {
    daily: daily?.id ?? index.daily,
    pool: [...new Set([...ranked.map((p) => p.id), ...index.pool])].slice(0, 40),
    builtAt: Math.floor(Date.now() / 1000),
  };
  await writeFile(`${OUT}/index.json`, JSON.stringify(index, null, 1));
  log(`\nwrote ${packs.length} packs; daily = ${index.daily}; CoinGecko calls ${callCount}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
