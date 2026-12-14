// Grade the curated traders ahead of time, so "try it on a real trader" opens at once.
// Usage: npx tsx --env-file=.env scripts/warm.ts [max]
import { warmSamples } from "@/data/mine";

warmSamples({ max: Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 8), deadline: Date.now() + 1_800_000, log: (s) => console.log(s) })
  .then((d) => console.log(`graded ${d.length}`))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
