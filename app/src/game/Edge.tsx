"use client";

// The base-rate line: what history says about a kind of moment, with the count, from every wallet day on record.
import { useEffect, useState } from "react";
import { edgeSentence, type Edge } from "@/pack/edge";
import type { MomentKind } from "@/pack/moments";

type Table = { wallets: number; moments: number; edges: Edge[] };
let cached: Promise<Table | null> | null = null;
const load = () =>
  (cached ??= fetch("/api/edges")
    .then((r) => (r.ok ? (r.json() as Promise<Table>) : null))
    .catch(() => null));

export function useEdges(): Table | null {
  const [t, setT] = useState<Table | null>(null);
  useEffect(() => {
    let dead = false;
    void load().then((x) => !dead && setT(x));
    return () => {
      dead = true;
    };
  }, []);
  return t;
}

/** One line under a moment: how often this kind of moment was followed by a fall or a rise, against any moment. */
export function EdgeLine({ kind, className = "", lead = "History" }: { kind: MomentKind; className?: string; lead?: string }) {
  const t = useEdges();
  const e = t?.edges.find((x) => x.kind === kind);
  if (!t || !e) return null;
  return (
    <p className={`text-[13px] leading-snug text-paper/60 ${className}`}>
      <span className={`font-semibold ${e.real ? (e.lean === -1 ? "text-sell" : "text-buy") : "text-paper/75"}`}>{lead}:</span> {edgeSentence(e)}
    </p>
  );
}
