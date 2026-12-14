"use client";

// The one thing a run teaches: the call that cost the most, said in one line, and a real day to train it.
import { useEffect, useMemo, useState } from "react";
import { callsOf, MOMENT_LABEL, type MomentKind } from "@/pack/moments";
import type { Lane, RunPack } from "@/pack/types";
import { pct } from "./format";
import { EdgeLine } from "./Edge";

/** Past tense, to finish "When ..., you ..." */
const PAST: Record<MomentKind, string> = {
  whales_selling: "whales sold",
  whales_buying: "whales bought",
  bot_pump: "bots pumped it",
  real_buyers: "real buyers piled in",
  sellers_rush: "sellers rushed the exit",
  exit_thinning: "liquidity was pulled",
  smart_selling: "proven winners sold",
  smart_buying: "proven winners bought",
  after_drop: "the price had just dropped",
  after_pump: "the price had just pumped",
  quiet: "nothing stood out",
};
const DID: Record<Lane, string> = { [-1]: "sold", 0: "held", 1: "bought more" };
const SHOULD: Record<Lane, string> = { [-1]: "selling", 0: "holding", 1: "buying more" };

export function Lesson({ pack, lanes, hints }: { pack: RunPack; lanes: Lane[]; hints?: number[] }) {
  const calls = useMemo(() => callsOf(pack, lanes, hints), [pack, lanes, hints]);
  const miss = useMemo(() => calls.filter((c) => !c.right).sort((a, b) => b.impactPct - a.impactPct)[0] ?? null, [calls]);
  const [next, setNext] = useState<{ id: string; tests: number } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams({ not: pack.id });
    if (miss) q.set("kind", miss.moment);
    fetch(`/api/next?${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((n) => n?.id && setNext(n))
      .catch(() => {});
  }, [pack.id, miss]);

  if (!calls.length) return null;
  const g = miss ? pack.gates[miss.gate] : null;
  const href = next ? `/play?pack=${encodeURIComponent(next.id)}` : "/play?next=1";

  return (
    <div className="rise relative overflow-hidden rounded-[28px] bg-gradient-to-b from-gold/[0.14] to-transparent p-6 ring-1 ring-gold/40 sm:p-8">
      <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">{miss ? "What this run taught you" : "A clean read"}</div>
      {miss && g ? (
        <>
          <h2 className="font-display mt-3 text-[30px] uppercase leading-[0.95] sm:text-[46px]">
            When {PAST[miss.moment]},<br />
            you <span className="text-sell">{DID[miss.lane]}</span>.
          </h2>
          <p className="mt-4 text-[17px] leading-snug text-paper/85">
            The price then moved <span className={g.next.changePct >= 0 ? "text-buy" : "text-sell"}>{pct(g.next.changePct, 0)}</span>. {SHOULD[miss.best][0].toUpperCase() + SHOULD[miss.best].slice(1)} was the right call
            {miss.impactPct > 0 ? <>, and this one cost you {miss.impactPct}% of the bag.</> : "."}
          </p>
          <EdgeLine kind={miss.moment} className="mt-3" lead="Across every real wallet day" />
          <p className="mt-2 text-[14px] text-paper/60">It counts toward the weak spot on your Trench Profile. More runs make the read surer.</p>
        </>
      ) : (
        <h2 className="font-display mt-3 text-[30px] uppercase leading-[0.95] sm:text-[46px]">Every call right. Try a harder day.</h2>
      )}
      <a href={href} className="font-display mt-6 block rounded-full bg-gold py-4 text-center text-lg text-ink shadow-[0_0_40px_rgba(255,200,61,0.35)]">
        {miss ? "TRAIN IT ON A REAL DAY" : "RUN ANOTHER REAL WALLET"}
      </a>
      {miss && next && next.tests > 0 && (
        <p className="mt-2 text-center text-[13px] text-paper/60">
          Next: a real wallet day with {next.tests} moment{next.tests === 1 ? "" : "s"} where {MOMENT_LABEL[miss.moment]}.
        </p>
      )}
    </div>
  );
}
