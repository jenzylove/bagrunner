import { connection } from "next/server";
import { backfill } from "@/data/backfill";

/** Builds older real wallet days (up to 30 days back) for the report. Called by Vercel Cron with the shared secret, or by hand the same way. */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });
  const lines: string[] = [];
  const r = await backfill({ days: 30, maxPacks: 15, deadlineMs: 270_000, log: (s) => lines.push(s) });
  return Response.json({ ...r, log: lines.slice(-60) });
}
