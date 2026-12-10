"use client";

// After a run: every moment, what the data showed before it, your call, the crowd's call and what the price did.
// Then the closure: your calls now sit in your Trench Profile and this week's Trench Report.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { callsOf, laneIndex, MOMENT_LABEL, MOMENT_TITLE, momentOf, type Crowd } from "@/pack/moments";
import type { Lane, RunPack } from "@/pack/types";
import { clock, LANE_CLASS, LANE_NAME, pct } from "./format";

const share = (c: [number, number, number], l: Lane) => {
  const n = c[0] + c[1] + c[2];
  return n ? Math.round((c[laneIndex(l)] / n) * 100) : 0;
};
const VERB: Record<Lane, string> = { [-1]: "sold", 0: "held", 1: "bought more" };
const top = (c: [number, number, number]): Lane => ([-1, 0, 1] as Lane[]).reduce((a, b) => (c[laneIndex(b)] > c[laneIndex(a)] ? b : a), 0 as Lane);

export function CrowdCard({ pack, lanes, scoreId, isPublic }: { pack: RunPack; lanes: Lane[]; scoreId?: string | null; isPublic: boolean }) {
  const [crowd, setCrowd] = useState<Crowd | null>(null);
  const [board, setBoard] = useState<{ plays: number; beatThem: number } | null>(null);
  const calls = useMemo(() => callsOf(pack, lanes), [pack, lanes]);

  // read once the score is saved, so the crowd includes this run
  useEffect(() => {
    if (!isPublic || !scoreId) return;
    fetch(`/api/crowd/${pack.id}`)
      .then((r) => r.json())
      .then((c: Crowd) => setCrowd(c.gates?.length ? c : null))
      .catch(() => {});
    fetch(`/api/board/${pack.id}`)
      .then((r) => r.json())
      .then((b) => typeof b.plays === "number" && setBoard({ plays: b.plays, beatThem: b.beatThem }))
      .catch(() => {});
  }, [pack.id, scoreId, isPublic]);

  const others = crowd ? crowd.runs - 1 : 0;
  const lost = calls.filter((c) => !c.right).reduce((s, c) => s + c.impactPct, 0);
  // the moment the crowd got most wrong, the one worth a sentence
  const trap = crowd
    ? pack.gates
        .map((g, i) => ({ i, g, c: crowd.gates[i], wrong: crowd.gates[i] ? 100 - share(crowd.gates[i], g.best) : 0, n: crowd.gates[i] ? crowd.gates[i].reduce((a, b) => a + b, 0) : 0 }))
        .filter((x) => x.n >= 3 && Math.abs(x.g.next.changePct) >= pack.rules.laneThresholdPct)
        .sort((a, b) => b.wrong - a.wrong)[0]
    : null;

  return (
    <div className="rise rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10 sm:p-6">
      <div className="text-[12px] font-bold uppercase tracking-wider text-gold">Every moment of this run</div>
      <p className="mt-1 text-[17px] font-semibold leading-snug">
        {calls.filter((c) => c.right).length} of {calls.length} calls right.{" "}
        {lost > 0.05 ? <>Your wrong calls cost {lost.toFixed(1)}% of the bag.</> : <>No call cost you anything.</>}
      </p>
      {isPublic && (
        <p className="mt-1 text-[14px] text-paper/70">
          {others > 0 ? (
            <>
              {others} other player{others === 1 ? "" : "s"} ran this day
              {board && board.plays > 1 && <> · {Math.round((board.beatThem / board.plays) * 100)}% beat the real wallet</>}.
            </>
          ) : crowd ? (
            "You are the first to run this day. The crowd fills in as others play it."
          ) : (
            "Loading how everyone else called it…"
          )}
        </p>
      )}
      {trap && trap.wrong >= 50 && (
        <p className="mt-3 rounded-2xl bg-sell/10 px-4 py-3 text-[14px] leading-snug ring-1 ring-sell/30">
          At {clock(trap.g.t).slice(0, 5)}, when {MOMENT_LABEL[momentOf(pack, trap.g)]}, {share(trap.c, top(trap.c))}% of players {VERB[top(trap.c)]}. The price then moved {pct(trap.g.next.changePct, 0)}.
        </p>
      )}

      <div className="mt-4 grid gap-0">
        {calls.map((c) => {
          const g = pack.gates[c.gate];
          const cg = crowd?.gates[c.gate];
          const n = cg ? cg[0] + cg[1] + cg[2] : 0;
          return (
            <div key={c.gate} className="grid grid-cols-[46px_1fr_auto] items-baseline gap-x-3 border-t border-white/5 py-2.5 text-[13px]">
              <span className="text-paper/50">{clock(g.t).slice(0, 5)}</span>
              <span className="min-w-0">
                <span className="font-semibold">{MOMENT_TITLE[c.moment]}</span>
                <span className="block text-paper/65">
                  You <span className={LANE_CLASS[c.lane]}>{LANE_NAME[c.lane]}</span> {c.right ? "✓" : <span className="text-sell">✗ {c.impactPct > 0 && `−${c.impactPct}%`}</span>}
                  {n > 1 && (
                    <>
                      {" "}
                      · players {share(cg!, top(cg!))}% <span className={LANE_CLASS[top(cg!)]}>{LANE_NAME[top(cg!)]}</span>
                    </>
                  )}
                </span>
              </span>
              <span className={`text-right font-semibold ${g.next.changePct >= 0 ? "text-buy" : "text-sell"}`}>{pct(g.next.changePct, 0)}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-paper/45">Each moment is named only from CoinGecko data before it. The last column is what the price did until the next moment.</p>

      <div className="mt-4 rounded-2xl bg-gold/10 p-4 ring-1 ring-gold/40">
        <div className="text-[15px] font-semibold">{isPublic ? "Your calls are now in this week's Trench Report." : "Your calls are in your Trench Profile."}</div>
        <div className="mt-0.5 text-[13px] text-paper/70">Your profile shows your pattern across every run, and which moment costs you most.</div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link href="/me" className="font-display rounded-full bg-gold py-3 text-center text-[15px] text-ink">
            YOUR TRENCH PROFILE
          </Link>
          <Link href="/report" className="font-display rounded-full bg-white/10 py-3 text-center text-[15px]">
            THIS WEEK&apos;S REPORT
          </Link>
        </div>
      </div>
    </div>
  );
}
