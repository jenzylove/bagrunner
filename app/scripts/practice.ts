// Try a practice bag locally: list today's choices, build the first one.
// Usage: npx tsx --env-file=.env scripts/practice.ts
import { buildPracticeDay, practiceChoices } from "@/data/bagday";

async function main() {
  // local tries never write to the live store
  process.env.BLOB_READ_WRITE_TOKEN = "";
  const cs = await practiceChoices();
  for (const c of cs) console.log(`${c.symbol.padEnd(10)} 24h ${c.h24}%  pool $${c.reserveUsd}`);
  const p = await buildPracticeDay("dev-localtest1234", cs[0]);
  const d = p.bagday!;
  console.log(`\n${p.id}: $${d.startUsd} -> $${d.endUsd}`);
  for (const l of d.lines) console.log(`  * ${l.text}`);
  console.log(`  gates: ${p.gates.map((g) => `${new Date(g.t * 1000).toISOString().slice(11, 16)} best ${g.best}`).join(" | ")}`);
}
main();
