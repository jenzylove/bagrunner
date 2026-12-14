// Build older real wallet days (the last 30 days) for the report, from your machine.
// Usage: npx tsx --env-file=.env scripts/backfill.ts [maxPacks]
// With BLOB_READ_WRITE_TOKEN set it writes straight to the live store; run it again to continue.
import { backfill } from "@/data/backfill";

process.env.CG_CACHE_DIR ??= ".cache/cg";

backfill({ days: 30, maxPacks: Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 40), deadlineMs: 1_800_000, log: (s) => console.log(s) })
  .then((r) => console.log(JSON.stringify(r)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
