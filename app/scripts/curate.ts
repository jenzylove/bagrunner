// Run the curation agent locally. Writes to the store (.data locally, Vercel Blob when BLOB_READ_WRITE_TOKEN is set)
// and, with --seed, copies the packs into public/packs so a fresh deploy can play.
// Usage: npx tsx --env-file=.env scripts/curate.ts [maxPacks] [--seed]
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { curate } from "@/data/curate";

process.env.CG_CACHE_DIR ??= ".cache/cg";

async function main() {
  const max = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 5);
  const r = await curate({ maxPacks: max, deadlineMs: 900_000, log: (s) => console.log(s) });
  if (process.argv.includes("--seed") && !process.env.BLOB_READ_WRITE_TOKEN) {
    await mkdir("public/packs", { recursive: true });
    for (const f of await readdir(".data/packs")) await copyFile(`.data/packs/${f}`, `public/packs/${f}`);
    console.log("seeded public/packs");
  }
  console.log(JSON.stringify({ daily: r.index.daily, built: r.built, calls: r.calls }));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
