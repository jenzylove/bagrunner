import { connection } from "next/server";
import { getEdges } from "@/data/edges";

/** Each kind of moment against the base rate, across every wallet day on record. */
export async function GET() {
  await connection();
  return Response.json(await getEdges(), { headers: { "cache-control": "public, max-age=600" } });
}
