"use client";

// The one thing a run teaches: the call that cost the most, said in one line, and a real day to train it.
import { useEffect, useMemo, useState } from "react";
import { callsOf, type MomentKind } from "@/pack/moments";
import type { Lane, RunPack } from "@/pack/types";
import { usd } from "./format";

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
const SHOULD: Record<Lane, string> = { [-1]: "Selling", 0: "Holding", 1: "Buying" };

/** "Next, the price crashed 41%." in plain words, never a minus sign. */
function moved(changePct: number): string {
  const a = Math.round(Math.abs(changePct));
  if (a === 0) return "Next, the price barely moved.";
  const word = changePct >= 0 ? (a >= 20 ? "jumped" : "rose") : a >= 20 ? "crashed" : "fell";
  return `Next, the price ${word} ${a}%.`;
}

/** What the right call was worth in dollars: selling saves, buying makes, holding does whichever the price did. */
function worth(best: Lane, changePct: number, dollars: number): string {
  if (dollars < 0.01) return `${SHOULD[best]} was the right call there.`;
  const saved = best === -1 || (best === 0 && changePct < 0);
  return `${SHOULD[best]} there would have ${saved ? "saved" : "made"} you ${usd(dollars)}.`;
}

export function Lesson({ pack, lanes, hints, shakes }: { pack: RunPack; lanes: Lane[]; hints?: number[]; shakes?: number[] }) {
  const calls = useMemo(() => callsOf(pack, lanes, hints, shakes), [pack, lanes, hints, shakes]);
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
            {moved(g.next.changePct)} {worth(miss.best, g.next.changePct, (miss.impactPct / 100) * pack.bag.startUsd)}
          </p>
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
          Another real trader&apos;s day with {next.tests} of these moments
        </p>
      )}
    </div>
  );
}
