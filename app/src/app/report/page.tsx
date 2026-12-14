import type { Metadata } from "next";
import { MIN_SIGNAL_MOMENTS } from "@/pack/report";
import { edgeSentence, type Edge } from "@/pack/edge";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Fold, Header } from "@/app/me/MeClient";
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
  const description = "Who wins the Solana trenches this week: what wallets in hot Solana tokens did, what came next after each kind of moment, and where players get fooled.";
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
  const weekNo = r.rolling ? "" : String(Number(r.week.split("-W")[1]));
  const span = r.rolling ? "in the last 7 days" : r.current ? "this week" : "that week";
  const realEdges = r.allTime.edges.filter((e) => e.real);
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Header />
        <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[12px] font-bold uppercase tracking-wider text-gold">
            Trench Report · {r.rolling ? "last 7 days" : `week ${weekNo}`} · {day(r.start)} to {day(r.end - 1)}
          </div>
          {r.current && <div className="text-[12px] text-paper/55">Live: updates with every run and every new wallet day</div>}
        </div>
        <h1 className="font-display mt-3 text-[36px] leading-[0.98] sm:text-6xl">{r.headline ?? `Not enough data for a finding ${span} yet.`}</h1>

        {m && (
          <>
            {/* one block per real wallet day: red where doing nothing beat the trader */}
            <div className="mt-7 flex flex-wrap gap-1.5" aria-label={`${m.holdWon} of ${m.wallets} wallet days where doing nothing won`}>
              {Array.from({ length: m.wallets }, (_, i) => (
                <span key={i} className={`h-7 w-[calc((100%-9*0.375rem)/10)] rounded-md sm:h-9 ${i < m.holdWon ? "bg-sell shadow-[0_0_14px_rgba(255,59,92,0.45)]" : "bg-buy/80"}`} />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[12px] text-paper/60">
              <span><span className="text-sell">■</span> doing nothing won ({m.holdWon})</span>
              <span><span className="text-buy">■</span> trading won ({m.wallets - m.holdWon})</span>
            </div>

            {m.worst && (
              <section className="rise mt-8 rounded-[28px] bg-gradient-to-b from-sell/[0.16] to-transparent p-6 ring-1 ring-sell/40 sm:p-8">
                <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-sell">Worst day {r.rolling ? "of the last 7" : "of the week"}</div>
                <h2 className="font-display mt-3 text-[28px] uppercase leading-[0.95] sm:text-[42px]">
                  {m.worst.symbol.toUpperCase()}: {m.worst.lostPct}% behind doing nothing.
                </h2>
                <p className="mt-3 text-[15px] text-paper/75">Wallet {m.worst.wallet}, read as {m.worst.identity}. You start with their exact bag, on that day&apos;s real prices. Can you do better?</p>
                <Link href={`/play?pack=${m.worst.packId}`} className="font-display mt-6 block rounded-full bg-gold py-4 text-center text-lg text-ink shadow-[0_0_40px_rgba(255,200,61,0.35)]">
                  RUN THE WORST DAY
                </Link>
              </section>
            )}

            <div className="mt-8 grid grid-cols-3 divide-x divide-white/10 text-center">
              <Stat big={String(m.wallets)} label="wallet days" />
              <Stat big={m.traderMoves ? `${pc(m.traderRight, m.traderMoves)}%` : "–"} label="of traders' moves right" />
              <Stat big={pl ? `${pl.accuracy}%` : "–"} label={pl ? "of player calls right" : "no player runs yet"} />
            </div>
          </>
        )}
        {!m && <p className="mt-4 text-[15px] text-paper/70">No real wallet days were curated {span}.</p>}

        {pl?.trap && (
          <section className="mt-8 rounded-[24px] bg-white/[0.04] p-5 ring-1 ring-white/10">
            <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-sell">Where players get fooled</div>
            <p className="mt-2 text-[18px] font-semibold leading-snug">
              When {MOMENT_LABEL[pl.trap.kind]}, players are right only {pl.trap.accuracy}% of the time. Most of them <span className={LANE_CLASS[pl.trap.usual]}>{LANE_NAME[pl.trap.usual]}</span>.
            </p>
            <p className="mt-1 text-[12px] text-paper/50">{pl.trap.calls} calls in {r.playersSpan}.</p>
          </section>
        )}

        <div className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link href="/" className="font-display rounded-full bg-white/10 py-3.5 text-center">
            RUN TODAY&apos;S WALLET
          </Link>
          <ShareButton text={`BAGRUNNER Trench Report${r.rolling ? "" : `, week ${weekNo}`}: ${r.headline ?? "who wins the Solana trenches"}`} path={r.rolling ? "/report" : `/report?week=${r.week}`} label="SHARE THIS REPORT" />
        </div>

        {r.allTime.edges.length > 0 && r.allTime.base && (
          <section className="mt-10">
            <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">What actually predicts the next move</div>
            <h2 className="mt-2 text-[22px] font-semibold leading-snug sm:text-[26px]">
              {realEdges.length
                ? `${realEdges.length} of ${r.allTime.edges.length} kinds of moment beat the odds, across ${r.allTime.moments.toLocaleString("en-US")} real moments.`
                : `No single signal beats the odds yet, across ${r.allTime.moments.toLocaleString("en-US")} real moments.`}
            </h2>
            {!realEdges.length && (
              <p className="mt-2 text-[15px] text-paper/80">
                So the skill is not guessing direction. It is not trading into the move, and your weak spot shows the one moment where you do.
              </p>
            )}
            <p className="mt-2 text-[13px] text-paper/60">
              Every wallet day on record{r.allTime.since ? ` since ${day(r.allTime.since)}` : ""} ({r.allTime.wallets}). Each kind of moment against the base rate: any moment fell next {pc(r.allTime.base.fell, r.allTime.base.moments)}% of the time and rose {pc(r.allTime.base.rose, r.allTime.base.moments)}%. An edge needs {MIN_SIGNAL_MOMENTS} moments or more and a lead of two standard errors.
            </p>
            <Fold title={`Every kind of moment against the odds (${r.allTime.edges.length})`}>
              {r.allTime.edges.map((e) => (
                <EdgeRow key={e.kind} e={e} />
              ))}
            </Fold>
          </section>
        )}

        {m && (
          <Fold title="What came next, by kind of moment">
            <p className="text-[13px] text-paper/60">
              What the price did from each moment to the next decision (about {Math.round(m.horizonMin / 6) / 10} hours, the median). Moves under 5% count as flat. A signal only tells you something when it beats the first line. Rows with fewer than {MIN_SIGNAL_MOMENTS} moments are faded: too few to read.
            </p>
            <div className="mt-2">
              <Spread label={`All moments ${span}`} gold n={m.base.moments} fell={m.base.fell} flat={m.base.flat} rose={m.base.rose} />
              {m.signals.map((x) => (
                <Spread key={x.kind} label={`When ${MOMENT_LABEL[x.kind]}`} n={x.moments} fell={x.fell} flat={x.flat} rose={x.rose} faded={x.moments < MIN_SIGNAL_MOMENTS} note={x.moments < MIN_SIGNAL_MOMENTS ? "too few to read" : lift(x.fell, x.moments, m.base.fell, m.base.moments)} />
              ))}
            </div>
          </Fold>
        )}
        {m && (
          <Fold title="Who the wallets were">
            <div className="flex flex-wrap gap-1.5 text-[13px]">
              {(Object.entries(m.identities) as [IdentityKind, number][])
                .sort((a, b) => b[1] - a[1])
                .map(([k, n]) => (
                  <span key={k} className="rounded-full bg-white/5 px-3 py-1 ring-1 ring-white/10">
                    {IDENTITY[k]} <span className="text-gold">{n}</span>
                  </span>
                ))}
            </div>
          </Fold>
        )}
        {pl && (
          <Fold title={`Player calls by kind of moment (${pl.runs} run${pl.runs === 1 ? "" : "s"})`}>
            {pl.edge && <p className="mb-2 text-[14px] text-paper/75">Read best: when {MOMENT_LABEL[pl.edge.kind]}, right {pl.edge.accuracy}% of the time.</p>}
            {pl.moments.map((x) => (
              <div key={x.kind} className="flex items-baseline justify-between gap-3 border-t border-white/5 py-2 text-[14px]">
                <span>{MOMENT_TITLE[x.kind]}</span>
                <span className="shrink-0 text-paper/65">
                  {x.accuracy}% right · mostly <span className={LANE_CLASS[x.usual]}>{LANE_NAME[x.usual]}</span> · {x.calls} call{x.calls === 1 ? "" : "s"}
                </span>
              </div>
            ))}
            <p className="mt-2 text-[11px] text-paper/45">Fooled and best read are named only from kinds of moment with 5 calls or more.</p>
          </Fold>
        )}
        <Fold title="How this is made">
          <p className="text-[13px] leading-relaxed text-paper/60">
            Each moment is named from CoinGecko data stamped before it: big trades, the trader mix, pool liquidity and wallets already in profit, or the 15 minute price move when no signal is strong. What happened next is the real price until the next decision. The wallet days come from the day’s most volatile trending Solana pools, so they show active traders in hot tokens, not the average holder. Doing nothing means keeping the starting bag, which is usually cash. Player numbers come only from runs the server replayed and verified. Nothing here is advice.
          </p>
          <Link href="/proof" className="mt-2 inline-block text-[13px] underline underline-offset-4">
            Every wallet day, checkable
          </Link>
        </Fold>

        <div className="mt-8 flex justify-between text-[13px] text-paper/60">
          <Link href={`/report?week=${r.prev}`} className="hover:text-paper">
            ← {r.rolling ? "This calendar week" : `Week ${Number(r.prev.split("-W")[1])}`}
          </Link>
          {r.next && (
            <Link href={r.next === "7d" ? "/report" : `/report?week=${r.next}`} className="hover:text-paper">
              {r.next === "7d" ? "Last 7 days" : `Week ${Number(r.next.split("-W")[1])}`} →
            </Link>
          )}
        </div>

        <div className="mt-8 flex items-center gap-2 text-[12px] text-paper/55">
          <CoinGeckoBadge label="Data by CoinGecko" />
          <span>Real wallets, prices, pools and trades.</span>
        </div>
      </div>
    </main>
  );
}

function EdgeRow({ e }: { e: Edge }) {
  const tone = e.real ? (e.lean === -1 ? "text-sell" : "text-buy") : "text-paper/55";
  return (
    <div className={`border-t border-white/5 py-3 ${e.n < MIN_SIGNAL_MOMENTS ? "opacity-45" : ""}`}>
      <div className="flex items-baseline justify-between gap-3 text-[14px]">
        <span className="font-semibold">{MOMENT_TITLE[e.kind]}</span>
        <span className={`shrink-0 text-[12px] font-bold uppercase tracking-wider ${tone}`}>
          {e.real ? `edge: ${e.lean === -1 ? "fell" : "rose"} +${e.points} pts` : e.n < MIN_SIGNAL_MOMENTS ? "too few" : "no clear edge"}
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-snug text-paper/65">{edgeSentence(e)}</p>
    </div>
  );
}

function Stat({ big, label }: { big: string; label: string }) {
  return (
    <div className="px-2">
      <div className="font-display text-[30px] leading-none sm:text-5xl">{big}</div>
      <div className="mt-1.5 text-[12px] leading-tight text-paper/60">{label}</div>
    </div>
  );
}

function Spread({ label, n, fell, flat, rose, gold, faded, note }: { label: string; n: number; fell: number; flat: number; rose: number; gold?: boolean; faded?: boolean; note?: string }) {
  return (
    <div className={`border-t border-white/5 py-2.5 ${faded ? "opacity-40" : ""}`}>
      <div className="flex items-baseline justify-between gap-3 text-[14px]">
        <span className={`font-semibold ${gold ? "text-gold" : ""}`}>{label}</span>
        <span className="shrink-0 text-paper/55">{n} moment{n === 1 ? "" : "s"}</span>
      </div>
      <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className="bg-sell" style={{ width: `${pc(fell, n)}%` }} />
        <div className="bg-paper/40" style={{ width: `${pc(flat, n)}%` }} />
        <div className="bg-buy" style={{ width: `${pc(rose, n)}%` }} />
      </div>
      <div className="mt-1 text-[12px] text-paper/60">
        fell next {pc(fell, n)}% · flat {pc(flat, n)}% · rose {pc(rose, n)}%{note ? ` · ${note}` : ""}
      </div>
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
