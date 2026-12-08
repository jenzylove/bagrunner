import { connection } from "next/server";
import { getStats } from "@/data/scores";

export async function GET() {
  await connection();
  return Response.json(await getStats(), { headers: { "cache-control": "no-store" } });
}
