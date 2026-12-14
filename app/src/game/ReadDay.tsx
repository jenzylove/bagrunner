"use client";

// The same real day without 3D: the price chart up to each real moment, what the data showed before it,
// and the same three calls. The server replays it like any run (mode "read": only the calls count).
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { applyLane, bagUsd, effectiveLane, priceBefore, rightCall } from "@/pack/build";
import { momentOf, MOMENT_LABEL } from "@/pack/moments";
import type { Bag, Lane, RunPack } from "@/pack/types";
import type { LeakKind } from "@/pack/verdict";
import type { Pending } from "./pending";
import { CoinGeckoCredit } from "./CoinGecko";
import { Finish } from "./Finish";
import type { RunResult } from "./Game";
import { clock, HINT_ORDER, LANE_CLASS, LANE_NAME, pct, POWERUPS, usd } from "./format";
import { outcome, timelineFromLanes } from "./run";
import { EdgeLine } from "./Edge";

const AfterRun = dynamic(() => import("./AfterRunWithAccount"), { ssr: false, loading: () => <div className="h-24" /> });

const DID: Record<Lane, string> = { [-1]: "sold", 0: "held", 1: "bought more" };

const W = 640;
const H = 220;

/** A day's price path up to `until` (real time), on a log scale so a meme coin's day stays readable. */
function DayChart({ pack, until, marks }: { pack: RunPack; until: number; marks: { t: number; lane?: Lane; right?: boolean }[] }) {
  const { t0, step, close } = pack.prices;
  const { start, end } = pack.window;
  const pts = useMemo(() => close.map((c, i) => [t0 + i * step, c] as const).filter(([t, c]) => t >= start && t <= end && c > 0), [close, t0, step, start, end]);
  // the scale uses only what is already seen, so the chart's empty space never hints where the price goes next
  const seen = pts.filter(([t]) => t <= until);
  const range = seen.length > 1 ? seen : pts.slice(0, 2);
  const lo = Math.log(Math.min(...range.map((p) => p[1]))) - 0.02;
  const hi = Math.log(Math.max(...range.map((p) => p[1]))) + 0.02;
  const X = (t: number) => ((t - start) / Math.max(1, end - start)) * W;
  const Y = (c: number) => 14 + (1 - (Math.log(Math.max(c, 1e-30)) - lo) / Math.max(1e-9, hi - lo)) * (H - 34);
  const d = seen.map(([t, c], i) => `${i ? "L" : "M"}${X(t).toFixed(1)},${Y(c).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="The real price of the day so far">
      <rect x={X(until)} y={0} width={Math.max(0, W - X(until))} height={H} fill="rgba(243,239,255,0.03)" />
      <path d={d} fill="none" stroke="#ffc83d" strokeWidth={2} strokeLinejoin="round" />
      {marks.map((m, i) => (
        <g key={i}>
          <line x1={X(m.t)} x2={X(m.t)} y1={6} y2={H - 18} stroke={m.lane === undefined ? "rgba(243,239,255,0.55)" : m.right ? "#39ff88" : "#ff4d6d"} strokeDasharray="3 4" />
          {m.lane !== undefined && (
            <text x={X(m.t)} y={H - 4} textAnchor="middle" fontSize={11} fill={m.right ? "#39ff88" : "#ff4d6d"}>
              {m.lane === -1 ? "S" : m.lane === 0 ? "H" : "B"}
            </text>
          )}
        </g>
      ))}
      <text x={4} y={H - 4} fontSize={11} fill="rgba(243,239,255,0.45)">
        {clock(start)}
      </text>
      <text x={W - 4} y={H - 4} fontSize={11} textAnchor="end" fill="rgba(243,239,255,0.45)">
        +24h
      </text>
    </svg>
  );
}

export function ReadDay({ pack, own = false, train = null, reason, resume = null }: { pack: RunPack; own?: boolean; train?: LeakKind | null; reason?: "no3d" | "chosen"; resume?: Pending | null }) {
  const [lanes, setLanes] = useState<Lane[]>(() => resume?.result.lanes ?? []);
  const [shown, setShown] = useState<number | null>(null); // the gate whose result is on screen
  const [result, setResult] = useState<RunResult | null>(resume?.result ?? null);
  const [scoreId, setScoreId] = useState<string | null>(resume?.scoreId ?? null);
  const [runId, setRunId] = useState(0);

  const bags = useMemo(() => {
    const out: Bag[] = [{ tokens: pack.bag.tokens, cash: pack.bag.cash }];
    lanes.forEach((l, i) => out.push(applyLane(out[i], l, pack.gates[i].price, pack.pool.reserveUsd, pack.rules)));
    return out;
  }, [lanes, pack]);

  const i = shown ?? lanes.length; // the moment being looked at
  const g = pack.gates[i];

  const finish = useCallback(
    (all: Lane[]) => {
      const timeline = timelineFromLanes(pack, all);
      const o = outcome(pack, timeline, "read");
      setResult({
        packId: pack.id,
        lanes: o.lanes,
        mode: "read",
        timeline,
        hits: 0,
        coinUsd: 0,
        caught: false,
        caughtAt: null,
        shakes: [],
        finalUsd: o.finalUsd,
        coins: 0,
        powerupsUsed: 0,
        hints: o.lanes.map(() => -1),
      });
    },
    [pack],
  );

  const next = () => (shown !== null && shown + 1 >= pack.gates.length ? finish(lanes) : setShown(null));

  const call = (lane: Lane) => {
    setLanes((ls) => [...ls, lane]);
    setShown(lanes.length);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (result) return;
      if (shown !== null && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        next();
      } else if (shown === null && g) {
        if (e.key === "ArrowLeft" || e.key === "1") call(-1);
        if (e.key === "ArrowDown" || e.key === "2") call(0);
        if (e.key === "ArrowRight" || e.key === "3") call(1);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const again = () => {
    setLanes([]);
    setShown(null);
    setResult(null);
    setScoreId(null);
    setRunId((n) => n + 1);
  };

  if (result)
    return (
      <main className="fixed inset-0 overflow-y-auto bg-ink">
        <Finish pack={pack} result={result} onAgain={again} scoreId={scoreId} startRevealed={!!resume && runId === 0} own={own} train={train} cta={<AfterRun key={runId} pack={pack} result={result} own={own} onScore={setScoreId} restored={resume && runId === 0 && resume.scoreId === scoreId ? resume : null} />} />
      </main>
    );

  const sym = pack.token.symbol.toUpperCase();
  const bagNow = bags[Math.min(i, bags.length - 1)];
  const valueNow = g ? bagUsd(bagNow, g.price) : bagUsd(bags[bags.length - 1], priceBefore(pack.prices, pack.window.end));
  const kind = g ? momentOf(pack, g) : null;
  const signals = g ? HINT_ORDER.map((k) => g.hints[k]).filter((h) => h && h.lean !== null && h.strength >= 0.2).sort((a, b) => b.strength - a.strength).slice(0, 2) : [];
  const marks = pack.gates.slice(0, Math.min(pack.gates.length, (shown ?? lanes.length) + 1)).map((x, j) => ({ t: x.t, lane: lanes[j], right: j < lanes.length ? rightCall(bags[j], lanes[j], x.best, x.price) : undefined }));
  const last = shown !== null ? { lane: lanes[shown], right: rightCall(bags[shown], lanes[shown], g.best, g.price), eff: effectiveLane(bags[shown], lanes[shown], g.price) } : null;
  const until = shown !== null ? g.next.t : g ? g.t : pack.window.end;

  return (
    <main className="fixed inset-0 overflow-y-auto bg-ink text-paper">
      <div className="mx-auto max-w-2xl px-4 pt-5 pb-24 sm:px-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="font-display text-[20px] tracking-tight">
            BAG<span className="text-gold">RUNNER</span>
          </Link>
          <span className="text-[12px] text-paper/55">Read the day · {Math.min(i + 1, pack.gates.length)} of {pack.gates.length}</span>
        </div>
        {reason === "no3d" && lanes.length === 0 && shown === null && (
          <p className="mt-3 rounded-2xl bg-white/[0.04] p-3 text-[13px] leading-snug text-paper/70">
            This browser can&apos;t draw the 3D run, so here is the same real day as cards. Same calls, same scoring, same lesson at the end.
          </p>
        )}
        <h1 className="mt-4 text-[20px] font-semibold leading-snug sm:text-[24px]">
          {own ? "Your" : `Wallet ${pack.wallet.short}'s`} real day on <span className="text-gold">{sym}</span>.{" "}
          <span className="text-paper/70">{own ? "Call your own moments." : "Call each real moment. Beat them."}</span>
        </h1>
        <div className="mt-4 rounded-3xl bg-white/[0.03] p-3 ring-1 ring-white/10">
          <DayChart pack={pack} until={until} marks={marks} />
          <div className="mt-1 flex justify-between px-1 text-[12px] text-paper/60">
            <span>Your bag {usd(valueNow)}</span>
            <span>Start {usd(pack.bag.startUsd)}</span>
          </div>
        </div>

        {g && shown === null && kind && (
          <section className="rise mt-5 rounded-3xl bg-[#0a0716] p-5 ring-1 ring-gold/30" key={`m${i}`}>
            <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">
              {clock(g.t)} · {g.kind === "wallet" ? "the wallet traded here" : "a real market moment"}
            </div>
            <h2 className="mt-2 text-[22px] font-semibold leading-snug">Right before this, {MOMENT_LABEL[kind]}.</h2>
            {signals.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-[14px] leading-snug text-paper/80">
                {signals.map((h) => (
                  <li key={h.kind}>
                    <span className="mr-1">{POWERUPS[h.kind].icon}</span>
                    {h.headline}
                  </li>
                ))}
              </ul>
            )}
            <EdgeLine kind={kind} className="mt-3" lead="On every day on record" />
            <p className="mt-3 text-[13px] text-paper/55">Only data from before {clock(g.t)}. What do you do with your bag?</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {([-1, 0, 1] as Lane[]).map((l) => (
                <button
                  key={l}
                  onClick={() => call(l)}
                  className={`font-display rounded-2xl py-4 text-[17px] ring-1 transition active:scale-[0.97] ${l === -1 ? "bg-sell/15 text-sell ring-sell/40" : l === 1 ? "bg-buy/15 text-buy ring-buy/40" : "bg-white/[0.06] text-paper ring-white/20"}`}
                >
                  {LANE_NAME[l]}
                </button>
              ))}
            </div>
          </section>
        )}

        {g && last && shown !== null && (
          <section className="rise mt-5 rounded-3xl bg-[#0a0716] p-5 ring-1 ring-white/10" key={`r${shown}`}>
            <div className={`text-[12px] font-bold uppercase tracking-[0.18em] ${last.right ? "text-buy" : "text-sell"}`}>{last.right ? "Right call" : "Wrong call"}</div>
            <h2 className="mt-2 text-[22px] font-semibold leading-snug">
              You <span className={LANE_CLASS[last.lane]}>{last.lane === 0 && bags[shown].tokens === 0 ? "stayed in cash" : DID[last.lane]}</span>
              {last.eff !== last.lane ? (last.lane === -1 ? " with no tokens to sell, so it was a hold" : " with no cash left, so it was a hold") : ""}. The price then moved{" "}
              <span className={g.next.changePct >= 0 ? "text-buy" : "text-sell"}>{pct(g.next.changePct, 0)}</span> by {clock(g.next.t)}.
            </h2>
            <p className="mt-2 text-[14px] text-paper/65">
              The trader {g.ghost === 0 ? "did nothing here" : g.ghost === -1 ? "sold here" : "bought here"}. Your bag is now {usd(bagUsd(bags[shown + 1], g.next.price))}.
            </p>
            <button onClick={next} className="font-display mt-5 w-full rounded-full bg-gold py-3.5 text-xl text-ink">
              {shown + 1 >= pack.gates.length ? "SEE HOW YOU DID" : "NEXT MOMENT"}
            </button>
          </section>
        )}
        <p className="mt-6 text-[12px] text-paper/45">Keys: ← sell, ↓ hold, → buy more. Nothing is bought or sold. Not financial advice.</p>
      </div>
      <div className="fixed inset-x-0 bottom-0 flex justify-end bg-gradient-to-t from-ink to-transparent px-4 pt-6 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <CoinGeckoCredit />
      </div>
    </main>
  );
}
