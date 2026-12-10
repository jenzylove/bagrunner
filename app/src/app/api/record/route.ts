import { connection } from "next/server";
import { readRecord, watchList } from "@/data/recorder";
import { readJSON } from "@/data/store";

/** Is the recorder running? Last pass, how many tokens it watches, and the snapshot trail for a few of them. */
export async function GET() {
  await connection();
  const [last, list] = await Promise.all([readJSON<{ t: number }>("rec/last.json"), watchList()]);
  const sample = await Promise.all(list.slice(0, 5).map((w) => readRecord(w.token)));
  return Response.json({
    lastPass: last?.t ?? null,
    watched: list.length,
    sample: sample.filter(Boolean).map((r) => ({ symbol: r!.symbol, snapshots: r!.snaps.length, first: r!.snaps[0]?.t ?? null, last: r!.snaps.at(-1)?.t ?? null, largeTrades: r!.big.length })),
  });
}
