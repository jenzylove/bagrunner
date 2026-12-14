"use client";

import Link from "next/link";
import { edgeSentence } from "@/pack/edge";
import { useEffect, useState } from "react";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { dayLabel } from "@/game/format";
import { MOMENT_LABEL, MOMENT_TITLE } from "@/pack/moments";
import type { Profile } from "@/pack/profile";
import type { LiveRecord } from "@/pack/live";
import type { Lane } from "@/pack/types";
import { deviceId } from "@/wallet/lite";

const VERB: Record<Lane, string> = { [-1]: "sell", 0: "hold", 1: "buy more" };
const IDENTITY: Record<string, string> = { legend: "a Legend", dev: "the Dev", bot: "a Bot", exit: "Exit Liquidity", trader: "a Trader" };

type Data = { live?: LiveRecord | null; profile?: Profile; next?: { id: string; tests: number } | null; empty?: boolean; error?: string };

export default function MeClient({ shared }: { shared: string | null }) {
  const [key, setKey] = useState<string | null>(null);
  const [mine, setMine] = useState(true);
  const [data, setData] = useState<Data | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const own = deviceId();
    const k = shared ?? own;
    // reading the device id only exists in the browser, so the key is set after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKey(k);
    setMine(k === own);
    fetch(`/api/me?key=${encodeURIComponent(k)}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ error: "We could not reach the server. Check your connection and try again." }));
  }, [shared]);

  const share = async () => {
    if (!key) return;
    const url = `${window.location.origin}/me?key=${encodeURIComponent(key)}`;
    const p = data?.profile;
    const text = p
      ? `My BAGRUNNER Trench Profile: ${p.habit?.name ?? "still learning"}. ${p.accuracy}% of my calls right on real Solana wallet days${p.crowdAccuracy !== null ? ` (players: ${p.crowdAccuracy}%)` : ""}.`
      : "My BAGRUNNER Trench Profile";
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };

  const p = data?.profile;
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Header />
        <div className="mt-6 text-[12px] font-bold uppercase tracking-wider text-gold">{mine ? "Your Trench Profile" : "A player's Trench Profile"}</div>

        {!data && <p className="mt-4 text-paper/60">Reading every call…</p>}
        {data?.error && <p className="mt-4 text-sell">{data.error}</p>}
        {data?.empty && (
          <div className="mt-3">
            <h1 className="font-display text-3xl leading-tight sm:text-5xl">No runs yet.</h1>
            <p className="mt-3 text-[15px] text-paper/75">Run a real wallet&apos;s day. Every call you make shows up here: where you stand against the crowd, the moments you read well, and the one that costs you most.</p>
            <Link href="/" className="font-display mt-6 inline-block rounded-full bg-gold px-8 py-4 text-xl text-ink">
              RUN TODAY&apos;S WALLET
            </Link>
          </div>
        )}

        {p && (
          <>
            <h1 className="font-display mt-1 text-[44px] leading-none text-gold sm:text-7xl">{p.habit?.name ?? "Still reading you"}</h1>
            <p className="mt-2 text-[16px] text-paper/75">{p.habit?.why ?? "A pattern shows after a few more calls."}</p>

            {/* the weak spot is the point of the profile */}
            {p.weak ? (
              <section className="rise mt-7 rounded-[28px] bg-gradient-to-b from-sell/[0.16] to-transparent p-6 ring-1 ring-sell/40 sm:p-8">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-sell">Your weak spot</span>
                  {p.weakEarly && <span className="text-[12px] text-paper/55">first read</span>}
                </div>
                <h2 className="font-display mt-3 text-[30px] uppercase leading-[0.95] sm:text-[44px]">
                  When {MOMENT_LABEL[p.weak.kind]}, you {VERB[p.weak.usual]}.
                </h2>
                <p className="mt-3 text-[16px] text-paper/80">
                  Right {p.weak.right} of {p.weak.calls}
                  {p.weak.lostPct > 0 && <> · cost you {p.weak.lostPct}% of your bags</>}
                  {p.weak.crowdAccuracy !== null && <> · players get it right {p.weak.crowdAccuracy}% of the time</>}
                </p>
                {p.weakEarly && <p className="mt-1 text-[13px] text-paper/55">One more call at this kind of moment turns this read into a pattern.</p>}
                {p.weak.edge && <p className="mt-2 text-[13px] leading-snug text-paper/65">Across every real wallet day: {edgeSentence(p.weak.edge)}</p>}
                {mine && data?.next && (
                  <Link href={`/play?pack=${data.next.id}`} className="font-display mt-6 block rounded-full bg-gold py-4 text-center text-lg text-ink shadow-[0_0_40px_rgba(255,200,61,0.35)]">
                    {data.next.tests > 0 ? `TRAIN IT: ${data.next.tests} MOMENT${data.next.tests > 1 ? "S" : ""} WHERE ${MOMENT_LABEL[p.weak.kind].toUpperCase()}` : "RUN ANOTHER REAL WALLET"}
                  </Link>
                )}
              </section>
            ) : (
              <section className="rise mt-7 rounded-[28px] bg-gradient-to-b from-buy/[0.12] to-transparent p-6 ring-1 ring-buy/30 sm:p-8">
                <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-buy">No weak spot yet</div>
                <h2 className="font-display mt-3 text-[30px] uppercase leading-[0.95] sm:text-[44px]">Every call you made was right.</h2>
                {mine && data?.next && (
                  <Link href={`/play?pack=${data.next.id}`} className="font-display mt-6 block rounded-full bg-gold py-4 text-center text-lg text-ink">
                    RUN ANOTHER REAL WALLET
                  </Link>
                )}
              </section>
            )}
            {!mine && (
              <Link href="/" className="font-display mt-4 block rounded-full bg-gold py-4 text-center text-lg text-ink">
                BUILD YOUR OWN: RUN TODAY&apos;S WALLET
              </Link>
            )}

            {/* where you stand, one quiet row */}
            <div className="mt-8 grid grid-cols-3 divide-x divide-white/10 text-center">
              <Stat big={`${p.accuracy}%`} label={p.crowdAccuracy !== null ? `calls right · players ${p.crowdAccuracy}%` : "calls right"} />
              <Stat big={`${p.beatThem}/${p.runs}`} label="real wallets beaten" />
              <Stat big={`${p.beatHold}/${p.runs}`} label="beat doing nothing" />
            </div>
            {/* replay record against live record: the proof that training carries over to moments nobody knows the end of */}
            <div className="mt-5 rounded-2xl bg-white/[0.03] p-4 text-[14px] leading-snug ring-1 ring-white/10">
              <div className="flex flex-wrap justify-between gap-2">
                <span>
                  Replay record: <span className="font-semibold">{p.right} of {p.calls} right ({p.accuracy}%)</span>
                </span>
                <span>
                  Live record:{" "}
                  {data?.live?.graded ? (
                    <span className="font-semibold">
                      {data.live.right} of {data.live.graded} right ({data.live.accuracy}%)
                    </span>
                  ) : (
                    <span className="text-paper/55">{data?.live?.pending ? `${data.live.pending} waiting on the price` : "no live calls yet"}</span>
                  )}
                </span>
              </div>
              <Link href="/live" className="mt-2 inline-block text-[13px] text-gold underline">
                {mine ? "Make today's live call: a real moment nobody knows the end of yet" : "See the live call"}
              </Link>
            </div>
            {p.strong && (
              <p className="mt-5 text-center text-[15px] text-paper/75">
                You read best when {MOMENT_LABEL[p.strong.kind]}: <span className="text-buy">right {p.strong.right} of {p.strong.calls}</span>
              </p>
            )}

            <Fold title={`Every kind of moment you have called (${p.moments.length})`}>
              {p.moments.map((m) => (
                <div key={m.kind} className="border-t border-white/5 py-2.5">
                  <div className="flex items-baseline justify-between gap-3 text-[14px]">
                    <span className="font-semibold">{MOMENT_TITLE[m.kind]}</span>
                    <span className="text-paper/60">
                      {m.right}/{m.calls} right{m.lostPct > 0 && <span className="text-sell"> · −{m.lostPct}% of bags</span>}
                    </span>
                  </div>
                  <Bar you={m.accuracy} crowd={m.crowdAccuracy} />
                </div>
              ))}
              <p className="mt-2 text-[11px] text-paper/45">Gold: you. White tick: everyone this week at the same kind of moment (shown from 5 calls). Each moment is named only from CoinGecko data before it.</p>
            </Fold>

            <Fold title={`Recent runs (${p.recent.length})`}>
              <ul>
                {p.recent.map((r, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 border-t border-white/5 py-2 text-[13px]">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold">{r.symbol.toUpperCase()}</span> · wallet {r.wallet} · {IDENTITY[r.identity] ?? "a Trader"}
                    </span>
                    <span className={`shrink-0 ${r.caught ? "text-dump" : r.beatThem ? "text-buy" : "text-paper/60"}`}>
                      {r.right}/{r.calls} · {r.caught ? "caught" : r.beatThem ? "beat them" : "lost"}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-paper/45">Last run {dayLabel(p.recent[0]?.at ?? 0)}.</p>
            </Fold>

            <div className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button onClick={share} className="font-display rounded-full bg-white/10 py-3.5">
                {copied ? "LINK COPIED" : mine ? "SHARE YOUR PROFILE" : "SHARE THIS PROFILE"}
              </button>
              <Link href="/report" className="font-display rounded-full bg-white/10 py-3.5 text-center">
                THIS WEEK&apos;S REPORT
              </Link>
            </div>
          </>
        )}
        <div className="mt-10 flex items-center gap-2 text-[12px] text-paper/55">
          <CoinGeckoBadge label="Data by CoinGecko" />
          <span>Real wallets, prices, pools and trades. Your calls are from your own runs.</span>
        </div>
      </div>
    </main>
  );
}

export function Header() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <Link href="/" className="font-display text-xl">
        BAG<span className="text-gold">RUNNER</span>
      </Link>
      <nav className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-paper/65">
        <Link href="/mine" className="hover:text-paper">
          Grade
        </Link>
        <Link href="/live" className="hover:text-paper">
          Live
        </Link>
        <Link href="/me" className="hover:text-paper">
          Profile
        </Link>
        <Link href="/report" className="hover:text-paper">
          Report
        </Link>
        <Link href="/" className="hover:text-paper">
          Play
        </Link>
      </nav>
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

export function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-6 border-t border-white/10 pt-4">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between text-left text-[14px] font-semibold text-paper/75 hover:text-paper">
        <span>{title}</span>
        <span>{open ? "▴" : "▾"}</span>
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

function Bar({ you, crowd }: { you: number; crowd: number | null }) {
  return (
    <div className="relative mt-1.5 h-2 rounded-full bg-white/10">
      <div className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: `${Math.max(3, you)}%` }} />
      {crowd !== null && <div className="absolute -inset-y-1 w-0.5 rounded bg-paper" style={{ left: `${crowd}%` }} />}
    </div>
  );
}
