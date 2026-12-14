"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Fold, Header } from "@/app/me/MeClient";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { clock, dayLabel, pct, usd } from "@/game/format";
import { edgeSentence } from "@/pack/edge";
import { habitSentence, type GradedTrade } from "@/pack/grade";
import { MOMENT_TITLE } from "@/pack/moments";
import type { LeakKind } from "@/pack/verdict";
import type { Mine } from "@/data/mine";

const TRAIN_LINE: Record<LeakKind, string> = {
  sold_early: "moments where selling looks safe but the price runs.",
  bought_top: "moments where buying looks right but the price drops.",
  held_drop: "moments where holding feels fine but the price drops.",
  missed_rise: "moments where sitting still costs a run.",
};

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const pc = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** The start page: paste any Solana wallet, or try the grader on a real curated trader. */
export function MineStart() {
  const router = useRouter();
  const [addr, setAddr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sample = async () => {
    setBusy(true);
    setErr(null);
    const j = await fetch("/api/mine?sample=1").then((r) => r.json()).catch(() => null);
    if (j?.address) router.push(`/mine/${j.address}?sample=1`);
    else {
      setErr("No curated traders to try yet.");
      setBusy(false);
    }
  };
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Header />
        <div className="mt-8 text-[12px] font-bold uppercase tracking-[0.18em] text-gold">Grade real trades</div>
        <h1 className="font-display mt-3 text-[34px] leading-[0.98] sm:text-6xl">What did your last trades cost you?</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-paper/70">
          Paste any Solana wallet. BAGRUNNER reads its busiest token days from the last two weeks on CoinGecko, grades every buy and sell against what the price did next, and names the habit that cost the most. Nothing to sign, nothing to connect.
        </p>
        <form
          className="mt-6 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            const a = addr.trim();
            if (!ADDR.test(a)) return setErr("That is not a Solana address.");
            router.push(`/mine/${a}`);
          }}
        >
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            placeholder="Solana wallet address"
            spellCheck={false}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-full bg-white/[0.06] px-5 py-3.5 text-[15px] outline-none ring-1 ring-white/15 placeholder:text-paper/35 focus:ring-gold/60"
          />
          <button className="font-display rounded-full bg-gold px-7 py-3.5 text-lg text-ink">GRADE IT</button>
        </form>
        <button onClick={sample} disabled={busy} className="font-display mt-3 w-full rounded-full bg-white/10 py-3.5 text-center disabled:opacity-60">
          {busy ? "FINDING A TRADER…" : "TRY IT ON A REAL TRADER"}
        </button>
        {err && <p className="mt-3 text-[14px] text-sell">{err}</p>}
        <p className="mt-8 text-[12px] leading-relaxed text-paper/45">Read only: it uses public onchain trades. No money moves and nothing is stored about you beyond the grade. Not financial advice.</p>
        <div className="mt-6 flex items-center gap-2 text-[12px] text-paper/55">
          <CoinGeckoBadge label="Data by CoinGecko" />
          <span>Wallet trades, prices and pools.</span>
        </div>
      </div>
    </main>
  );
}

const STEPS = ["Reading the wallet's trades", "Finding its busiest token days", "Rebuilding each day from minute prices", "Naming each moment from the data before it", "Grading every buy and sell"];

/** The grade for one wallet: built on first visit (it takes a minute), then kept for six hours. */
export function MineView({ address, sample }: { address: string; sample: boolean }) {
  const [m, setM] = useState<Mine | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [tries, setTries] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    let dead = false;
    const build = () =>
      fetch("/api/mine", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }) })
        .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => null) }))
        .catch(() => ({ ok: false, j: null }));
    // A curated trader is graded ahead of time: show that grade at once instead of rebuilding it.
    const cached = sample
      ? fetch(`/api/mine?address=${address}`)
          .then(async (r) => (r.ok ? await r.json().catch(() => null) : null))
          .catch(() => null)
      : Promise.resolve(null);
    cached
      .then((c) => (c?.grade ? { ok: true, j: c } : build()))
      .then(({ ok, j }) => {
        if (dead) return;
        if (!ok || !j) setErr(j?.error ?? "We could not read this wallet right now. Try again in a minute.");
        else setM(j as Mine);
      });
    return () => {
      dead = true;
    };
  }, [address, tries, sample]);
  useEffect(() => {
    if (m || err) return;
    const t0 = Date.now();
    // The steps follow the real build: reading trades is quick, rebuilding the days takes most of the minute.
    const at = [0, 6, 14, 55, 80];
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      setSecs(s);
      setStep(at.filter((x) => s >= x).length - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [m, err]);

  const g = m?.grade ?? null;
  const who = sample ? "they" : "you";
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Header />
        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">Graded trades · wallet {short(address)}</div>
          {sample && <div className="text-[12px] text-paper/55">A real trader from the curated days</div>}
        </div>

        {!m && !err && (
          <div className="mt-6">
            <h1 className="font-display text-[32px] leading-[0.98] sm:text-5xl">Grading the last two weeks…</h1>
            <ul className="mt-5 space-y-2 text-[15px]">
              {STEPS.map((s, i) => (
                <li key={s} className={i < step ? "text-paper/50" : i === step ? "text-paper" : "text-paper/25"}>
                  {i < step ? "✓" : i === step ? "…" : "·"} {s}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[13px] text-paper/50">
              {secs}s · the first grade of a wallet takes one to two minutes: every trade day is rebuilt from minute prices. After that it opens at once for six hours.
            </p>
          </div>
        )}
        {err && (
          <div className="mt-6">
            <p className="text-[18px]">{err}</p>
            <button
              onClick={() => {
                setErr(null);
                setStep(0);
                setTries((n) => n + 1);
              }}
              className="font-display mt-4 rounded-full bg-white/10 px-8 py-3">
              TRY AGAIN
            </button>
          </div>
        )}
        {m && !g && (
          <div className="mt-6">
            <h1 className="font-display text-[30px] leading-[1.02] sm:text-5xl">Nothing to grade yet.</h1>
            <p className="mt-3 text-[15px] text-paper/70">{m.error}</p>
            <Link href="/mine" className="font-display mt-6 inline-block rounded-full bg-white/10 px-8 py-3">
              TRY ANOTHER WALLET
            </Link>
          </div>
        )}

        {g && (
          <>
            <h1 className="font-display mt-4 text-[32px] leading-[1.0] sm:text-5xl">
              {g.right} of {g.total} trades right.{" "}
              {g.costUsd > 0 ? <span className="text-sell">{g.against} went the wrong way, costing about {usd(g.costUsd)}.</span> : <span className="text-buy">No costly mistakes.</span>}
            </h1>
            <p className="mt-2 text-[13px] text-paper/55">
              {g.days.map((d) => `${d.symbol.toUpperCase()} on ${dayLabel(d.start)}`).join(" · ")}. Each trade is graded on the price move to the next decision: a move of 5% or more decides it, and a trade into a smaller move counts as not right, since holding did as well
              {g.total - g.right - g.against > 0 ? ` (${g.total - g.right - g.against} here)` : ""}. Cost is the trade&apos;s own dollars times the move against it.
            </p>

            {g.habit && (
              <section className="rise mt-7 rounded-[28px] bg-gradient-to-b from-sell/[0.16] to-transparent p-6 ring-1 ring-sell/40 sm:p-8">
                <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-sell">{who === "you" ? "Your" : "Their"} costliest habit</div>
                <h2 className="mt-3 text-[22px] font-semibold leading-snug sm:text-[26px]">{habitSentence(g.habit, who)}</h2>
                {g.habit.edge && <p className="mt-3 text-[14px] leading-snug text-paper/70">Across every wallet day on record: {edgeSentence(g.habit.edge)}</p>}
                {g.leak && (
                  <Link href={`/play?train=${g.leak}`} className="font-display mt-6 block rounded-full bg-gold py-4 text-center text-lg text-ink shadow-[0_0_40px_rgba(255,200,61,0.35)]">
                    TRAIN IT ON A REAL DAY
                  </Link>
                )}
                {g.leak && <p className="mt-2 text-center text-[12px] text-paper/55">A real wallet day picked to test this: {TRAIN_LINE[g.leak]}</p>}
              </section>
            )}

            {(g.weeks.thisWeek.trades > 0 || g.weeks.lastWeek.trades > 0) && (
              <div className="mt-7 grid grid-cols-2 divide-x divide-white/10 text-center">
                <WeekStat label="last 7 days" w={g.weeks.thisWeek} />
                <WeekStat label="the 7 days before" w={g.weeks.lastWeek} />
              </div>
            )}

            {g.worst.length > 0 && (
              <section className="mt-8">
                <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-paper/60">Costliest trades</div>
                {g.worst.map((x) => (
                  <TradeRow key={`${x.packId}-${x.t}`} x={x} />
                ))}
              </section>
            )}

            <div className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {g.days[0] && (
                <Link href={`/play?pack=${g.days[0].packId}`} className="font-display rounded-full bg-white/10 py-3.5 text-center">
                  PLAY {g.days[0].symbol.toUpperCase()} DAY YOURSELF
                </Link>
              )}
              <Link href="/mine" className="font-display rounded-full bg-white/10 py-3.5 text-center">
                GRADE ANOTHER WALLET
              </Link>
            </div>

            <Fold title={`Every graded trade (${g.total})`}>
              {g.trades.map((x) => (
                <TradeRow key={`${x.packId}-${x.t}`} x={x} />
              ))}
            </Fold>
            <Fold title="By kind of moment">
              {g.byKind.map((k) => (
                <div key={k.kind} className="flex items-baseline justify-between gap-3 border-t border-white/5 py-2 text-[14px]">
                  <span>{MOMENT_TITLE[k.kind]}</span>
                  <span className="shrink-0 text-paper/65">
                    {pc(k.right, k.trades)}% right · {k.sold} sold, {k.bought} bought{k.costUsd > 0 ? ` · cost ${usd(k.costUsd)}` : ""}
                  </span>
                </div>
              ))}
            </Fold>
            <Fold title="How this is graded">
              <p className="text-[13px] leading-relaxed text-paper/60">
                For each of the wallet&apos;s busiest tokens in the last {m!.lookbackDays} days, BAGRUNNER rebuilds its busiest 24 hours from CoinGecko minute prices, the wallet&apos;s trades and the market&apos;s trades. Each cluster of the wallet&apos;s trades is one decision. The kind of moment is named only from data stamped before it. A sell is right when the price then fell 5% or more before the next decision, a buy when it rose 5% or more. Trades into a flat move count as wrong but cost nothing. Nothing here is advice.
              </p>
            </Fold>
          </>
        )}
        <div className="mt-8 flex items-center gap-2 text-[12px] text-paper/55">
          <CoinGeckoBadge label="Data by CoinGecko" />
          <span>Wallet trades, prices and pools. Not financial advice.</span>
        </div>
      </div>
    </main>
  );
}

function WeekStat({ label, w }: { label: string; w: { trades: number; right: number } }) {
  return (
    <div className="px-2">
      <div className="font-display text-[30px] leading-none sm:text-5xl">{w.trades ? `${pc(w.right, w.trades)}%` : "–"}</div>
      <div className="mt-1.5 text-[12px] leading-tight text-paper/60">
        right, {label}
        {w.trades ? ` (${w.trades} trade${w.trades === 1 ? "" : "s"})` : ""}
      </div>
    </div>
  );
}

function TradeRow({ x }: { x: GradedTrade }) {
  return (
    <div className="border-t border-white/5 py-2.5 text-[14px]">
      <div className="flex items-baseline justify-between gap-3">
        <span>
          <span className={x.lane === -1 ? "text-sell" : "text-buy"}>{x.lane === -1 ? "Sold" : "Bought"}</span> {usd(x.usd)} of {x.symbol.toUpperCase()}
        </span>
        <span className={`shrink-0 font-semibold ${x.right ? "text-buy" : "text-sell"}`}>{x.right ? "right" : x.costUsd > 0 ? `-${usd(x.costUsd)}` : x.best === 0 ? "no big move" : "wrong"}</span>
      </div>
      <div className="mt-0.5 text-[12px] text-paper/55">
        {dayLabel(x.t)} {clock(x.t)} · {MOMENT_TITLE[x.kind]} · then {pct(x.chg, 0)} by {clock(x.nextT)}
      </div>
    </div>
  );
}
