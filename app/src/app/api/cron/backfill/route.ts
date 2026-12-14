import { connection } from "next/server";
import { backfill } from "@/data/backfill";
import { warmSamples } from "@/data/mine";

/** Builds older real wallet days (up to 30 days back) for the report. Called by Vercel Cron with the shared secret, or by hand the same way. */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });
  const lines: string[] = [];
  const start = Date.now();
  const r = await backfill({ days: 30, maxPacks: 15, deadlineMs: 170_000, log: (s) => lines.push(s) });
  // Then grade one curated trader ahead of time if there is room left (a grade takes about 90 s).
  const warmed = Date.now() - start < 180_000 ? await warmSamples({ max: 1, deadline: start + 185_000, log: (s) => lines.push(s) }) : [];
  return Response.json({ ...r, warmed: warmed.length, log: lines.slice(-60) });
}
