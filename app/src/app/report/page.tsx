import type { Metadata } from "next";
import { MIN_SIGNAL_MOMENTS } from "@/pack/report";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Header } from "@/app/me/MeClient";
import { getReport } from "@/data/report";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { LANE_CLASS, LANE_NAME } from "@/game/format";
import { MOMENT_LABEL, MOMENT_TITLE } from "@/pack/moments";
import type { IdentityKind } from "@/pack/types";
import { ShareButton } from "./ShareButton";

const WEEK_RE = /^\d{4}-W\d{2}$/;
const IDENTITY: Record<IdentityKind, string> = { bot: "Bots", dev: "Devs", exit: "Exit Liquidity", legend: "Legends", trader: "Traders" };
const day = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const pc = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export async function generateMetadata({ searchParams }: PageProps<"/report">): Promise<Metadata> {
  const sp = await searchParams;
  const week = typeof sp.week === "string" && WEEK_RE.test(sp.week) ? sp.week : "";
  const title = "BAGRUNNER · Trench Report";
  const description = "Who wins the Solana trenches this week: what real wallets did, what came next after each kind of moment, and where players get fooled.";
  const img = `/api/og/report${week ? `?week=${week}` : ""}`;
  return { title, description, openGraph: { title, description, images: [{ url: img, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [img] } };
}

async function Report({ searchParams }: { searchParams: PageProps<"/report">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const r = await getReport(typeof sp.week === "string" && WEEK_RE.test(sp.week) ? sp.week : null);
  if (!r) return null;
  const m = r.market;
  const pl = r.players;
  const weekNo = r.week.split("-W")[1];
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Header />
        <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[12px] font-bold uppercase tracking-wider text-gold">
            Trench Report · week {Number(weekNo)} · {day(r.start)} to {day(r.end - 1)}
          </div>
          {r.current && <div className="text-[12px] text-paper/55">Live: updates with every run</div>}
        </div>
        <h1 className="font-display mt-2 text-[30px] leading-[1.05] sm:text-5xl">{r.headline ?? "Not enough data for a finding yet this week."}</h1>

        {/* the market half */}
        <h2 className="mt-10 text-[13px] font-bold uppercase tracking-wider text-paper/60">The market · real wallets, from CoinGecko</h2>
        {!m ? (
          <p className="mt-2 text-[15px] text-paper/70">No real wallet days were curated for this week.</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Cell big={String(m.wallets)} label="real wallet days" sub={`${m.moments} moments`} />
              <Cell big={`${m.holdWon}/${m.wallets}`} label="where doing nothing won" sub="their trades vs no trades" />
              <Cell big={m.traderMoves ? `${pc(m.traderRight, m.traderMoves)}%` : "–"} label="of traders' moves right" sub={`${m.traderRight} of ${m.traderMoves} moves`} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[13px]">
              <span className="py-1 text-paper/60">Who they were:</span>
              {(Object.entries(m.identities) as [IdentityKind, number][])
                .sort((a, b) => b[1] - a[1])
                .map(([k, n]) => (
                  <span key={k} className="rounded-full bg-white/5 px-3 py-1 ring-1 ring-white/10">
                    {IDENTITY[k]} <span className="text-gold">{n}</span>
                  </span>
                ))}
            </div>
            {m.worst && (
              <p className="mt-4 rounded-2xl bg-sell/10 px-4 py-3 text-[14px] leading-snug ring-1 ring-sell/30">
                Worst day: wallet {m.worst.wallet} on {m.worst.symbol.toUpperCase()} ({m.worst.identity}) ended {m.worst.lostPct}% of its bag behind doing nothing.{" "}
                <Link href={`/play?pack=${m.worst.packId}`} className="font-semibold text-gold underline underline-offset-4">
                  Run that day
                </Link>
              </p>
            )}

            <div className="mt-6 text-[15px] font-semibold">What came next, by kind of moment</div>
            <p className="text-[13px] text-paper/60">
              What the price did from each moment to the next decision (about {Math.round(m.horizonMin / 6) / 10} hours, the median). Moves under 5% count as flat. Read each row against all moments: a signal only tells you something when it beats that line. Rows with fewer than {MIN_SIGNAL_MOMENTS} moments are faded: too few to read.
            </p>
            <div className="mt-2">
              <div className="border-t border-white/5 py-2.5">
                <div className="flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="font-semibold text-gold">All moments this week</span>
                  <span className="shrink-0 text-paper/55">{m.base.moments} moments</span>
                </div>
                <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="bg-sell" style={{ width: `${pc(m.base.fell, m.base.moments)}%` }} />
                  <div className="bg-paper/40" style={{ width: `${pc(m.base.flat, m.base.moments)}%` }} />
                  <div className="bg-buy" style={{ width: `${pc(m.base.rose, m.base.moments)}%` }} />
                </div>
                <div className="mt-1 text-[12px] text-paper/60">
                  fell next {pc(m.base.fell, m.base.moments)}% · flat {pc(m.base.flat, m.base.moments)}% · rose {pc(m.base.rose, m.base.moments)}%
                </div>
              </div>
              {m.signals.map((s) => (
                <div key={s.kind} className={`border-t border-white/5 py-2.5 ${s.moments < MIN_SIGNAL_MOMENTS ? "opacity-40" : ""}`}>
                  <div className="flex items-baseline justify-between gap-3 text-[14px]">
                    <span className="font-semibold">When {MOMENT_LABEL[s.kind]}</span>
                    <span className="shrink-0 text-paper/55">{s.moments} moment{s.moments === 1 ? "" : "s"}</span>
                  </div>
                  <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div className="bg-sell" style={{ width: `${pc(s.fell, s.moments)}%` }} />
                    <div className="bg-paper/40" style={{ width: `${pc(s.flat, s.moments)}%` }} />
                    <div className="bg-buy" style={{ width: `${pc(s.rose, s.moments)}%` }} />
                  </div>
                  <div className="mt-1 text-[12px] text-paper/60">
                    fell next {pc(s.fell, s.moments)}% · flat {pc(s.flat, s.moments)}% · rose {pc(s.rose, s.moments)}%
                    {s.moments < MIN_SIGNAL_MOMENTS ? " · too few to read" : ` · ${lift(s.fell, s.moments, m.base.fell, m.base.moments)}`}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* the players half */}
        <h2 className="mt-10 text-[13px] font-bold uppercase tracking-wider text-paper/60">The players · every verified run</h2>
        {!pl ? (
          <p className="mt-2 text-[15px] text-paper/70">No runs yet this week. Yours would be the first in the report.</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Cell big={`${pl.accuracy}%`} label="of player calls right" sub={`${pl.calls} calls`} />
              <Cell big={`${pc(pl.beatThem, pl.runs)}%`} label="of runs beat the real wallet" sub={`${pl.runs} runs`} />
              <Cell big={String(pl.players)} label="players" sub={`${pl.wallets} wallet days`} />
            </div>
            {pl.trap && (
              <Callout tone="sell" title="Where players get fooled">
                When {MOMENT_LABEL[pl.trap.kind]}, players are right only {pl.trap.accuracy}% of the time ({pl.trap.calls} calls). Most of them <span className={LANE_CLASS[pl.trap.usual]}>{LANE_NAME[pl.trap.usual]}</span> ({pl.trap.usualShare}%).
                {pl.trap.lostPct > 0 && <> Each call there cost {pl.trap.lostPct}% of the bag on average.</>}
              </Callout>
            )}
            {pl.edge && (
              <Callout tone="buy" title="What players read best">
                When {MOMENT_LABEL[pl.edge.kind]}, players are right {pl.edge.accuracy}% of the time ({pl.edge.calls} calls).
              </Callout>
            )}
            <div className="mt-6 text-[15px] font-semibold">Player calls by kind of moment</div>
            <div className="mt-2">
              {pl.moments.map((x) => (
                <div key={x.kind} className="flex items-baseline justify-between gap-3 border-t border-white/5 py-2 text-[14px]">
                  <span>{MOMENT_TITLE[x.kind]}</span>
                  <span className="shrink-0 text-paper/65">
                    {x.accuracy}% right · mostly <span className={LANE_CLASS[x.usual]}>{LANE_NAME[x.usual]}</span> · {x.calls} call{x.calls === 1 ? "" : "s"}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-paper/45">Fooled and best read are named only from kinds of moment with 5 calls or more.</p>
          </>
        )}

        {/* closure */}
        <div className="mt-10 rounded-2xl bg-gold/10 p-5 ring-1 ring-gold/40">
          <div className="text-[17px] font-semibold">Where do you stand?</div>
          <p className="mt-1 text-[14px] text-paper/70">Run a real wallet&apos;s day. Your calls join this report, and your profile shows how you compare.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link href="/" className="font-display rounded-full bg-gold py-3.5 text-center text-ink">
              RUN TODAY&apos;S WALLET
            </Link>
            <Link href="/me" className="font-display rounded-full bg-white/10 py-3.5 text-center">
              YOUR PROFILE
            </Link>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1">
          <ShareButton text={`BAGRUNNER Trench Report, week ${Number(weekNo)}: ${r.headline ?? "who wins the Solana trenches"}`} path={`/report?week=${r.week}`} label="SHARE THIS REPORT" />
        </div>

        <div className="mt-8 flex justify-between text-[13px] text-paper/60">
          <Link href={`/report?week=${r.prev}`} className="hover:text-paper">
            ← Week {Number(r.prev.split("-W")[1])}
          </Link>
          {r.next && (
            <Link href={`/report?week=${r.next}`} className="hover:text-paper">
              Week {Number(r.next.split("-W")[1])} →
            </Link>
          )}
        </div>

        <div className="mt-10 border-t border-white/10 pt-4 text-[12px] leading-relaxed text-paper/55">
          <div className="font-semibold text-paper/70">How this is made</div>
          Each moment is named from CoinGecko data stamped before it: big trades, the trader mix, pool liquidity and wallets already in profit, or the 15 minute price move when no signal is strong. What happened next is the real price until the next decision. The wallet days come from the day’s most volatile trending Solana pools, so they show active traders in hot tokens, not the average holder. Doing nothing means keeping the starting bag, which is usually cash. Player numbers come only from runs the server replayed and verified. Own wallet runs stay out. Nothing here is advice.
          <div className="mt-3 flex items-center gap-2">
            <CoinGeckoBadge label="Data by CoinGecko" />
            <Link href="/proof" className="underline underline-offset-4">
              Every wallet day, checkable
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

function Cell({ big, label, sub }: { big: string; label: string; sub: string }) {
  return (
    <div className="glass rounded-2xl p-3">
      <div className="font-display text-[26px] leading-none sm:text-4xl">{big}</div>
      <div className="mt-1 text-[12px] leading-tight text-paper/70">{label}</div>
      <div className="mt-0.5 text-[11px] leading-tight text-paper/45">{sub}</div>
    </div>
  );
}

function Callout({ tone, title, children }: { tone: "sell" | "buy"; title: string; children: React.ReactNode }) {
  return (
    <div className={`mt-4 rounded-2xl p-4 ring-1 ${tone === "sell" ? "bg-sell/10 ring-sell/40" : "bg-buy/10 ring-buy/30"}`}>
      <div className={`text-[12px] font-bold uppercase tracking-wider ${tone === "sell" ? "text-sell" : "text-buy"}`}>{title}</div>
      <p className="mt-1 text-[16px] font-semibold leading-snug">{children}</p>
    </div>
  );
}

export default function ReportPage(props: PageProps<"/report">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink p-6 text-paper/60">Loading the report…</main>}>
      <Report searchParams={props.searchParams} />
    </Suspense>
  );
}

/** A signal's fall rate against the week's rate for all moments, in plain words. */
function lift(fell: number, n: number, baseFell: number, baseN: number) {
  const d = Math.round((fell / n) * 100) - Math.round((baseFell / baseN) * 100);
  if (Math.abs(d) < 5) return "same as all moments";
  return d > 0 ? `fell ${d} points more often than all moments` : `fell ${-d} points less often than all moments`;
}
