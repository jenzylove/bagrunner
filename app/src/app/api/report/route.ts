import { connection } from "next/server";
import { getReport } from "@/data/report";

/** The weekly Trench Report as data. `?week=2026-W50`, or this week by default. */
export async function GET(req: Request) {
  await connection();
  const r = await getReport(new URL(req.url).searchParams.get("week"));
  return Response.json(r, { headers: { "cache-control": "public, max-age=120" } });
}
