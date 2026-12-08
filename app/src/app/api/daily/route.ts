import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";

/** Today's Daily Wallet and the pool of extra runs. */
export async function GET() {
  await connection();
  try {
    const idx = JSON.parse(await readFile(path.join(process.cwd(), "public/packs/index.json"), "utf8"));
    return Response.json(idx, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "no daily wallet yet" }, { status: 503 });
  }
}
