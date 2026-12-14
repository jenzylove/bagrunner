import { connection } from "next/server";
import { curate } from "@/data/curate";
import { gradeOpen } from "@/data/live";

/** Daily job: the curation agent publishes a new Daily Wallet. Called by Vercel Cron with the shared secret. */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });
  const lines: string[] = [];
  const r = await curate({ maxPacks: 10, deadlineMs: 230_000, log: (s) => lines.push(s) });
  await gradeOpen(undefined, 20).catch((e) => lines.push(`live grading failed: ${(e as Error).message}`));
  return Response.json({ ...r, log: lines.slice(-40) });
}
