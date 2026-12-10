// Build a wallet's Bagday pack locally and print the digest.
// Usage: npx tsx --env-file=.env scripts/bagday.ts <wallet> [more wallets]
import { mkdir, writeFile } from "node:fs/promises";
import { buildWalletDay } from "@/data/bagday";
import { callCount } from "@/data/coingecko";

async function main() {
  // local tries never write to the live store
  delete process.env.BLOB_READ_WRITE_TOKEN;
  await mkdir(".data/try", { recursive: true });
  for (const w of process.argv.slice(2)) {
    const t0 = Date.now();
    try {
      const p = await buildWalletDay(w);
      const d = p.bagday!;
      console.log(`\n${w}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      console.log(`bag $${d.startUsd} -> $${d.endUsd} (held: $${d.holdUsd}); swaps ${d.swapCount} effect ${d.swapEffectUsd}; priced ${d.tokensPriced}, flat ${d.tokensFlat}, unexplained $${d.unexplainedUsd}`);
      for (const c of d.contributions.slice(0, 5)) console.log(`  ${c.symbol.padEnd(8)} $${c.startUsd} -> $${c.endUsd} (${c.changePct}%)`);
      for (const l of d.lines) console.log(`  * ${l.text}  [${l.source}]`);
      console.log(`  gates: ${p.gates.map((g) => `${new Date(g.t * 1000).toISOString().slice(11, 16)} ${g.kind} ghost ${g.ghost} best ${g.best}`).join(" | ")}`);
      await writeFile(`.data/try/${p.id}.json`, JSON.stringify(p));
    } catch (e) {
      console.log(`\n${w}  FAILED: ${(e as Error).message}`);
    }
  }
  console.log(`\nAPI calls: ${callCount}`);
}
main();
