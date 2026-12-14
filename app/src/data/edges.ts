// Every kind of moment read against the base rate, over every wallet day on record. Server only.
import { edgesOf, type Edge } from "@/pack/edge";
import { marketHalfOf } from "@/pack/report";
import { getLedger } from "./ledger";

export type EdgeTable = { wallets: number; moments: number; edges: Edge[] };

export async function getEdges(): Promise<EdgeTable> {
  const days = await getLedger({ fill: 0 });
  const m = marketHalfOf(days);
  return { wallets: days.length, moments: m?.moments ?? 0, edges: edgesOf(m) };
}
