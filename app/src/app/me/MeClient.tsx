"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { dayLabel, LANE_CLASS, LANE_NAME } from "@/game/format";
import { MOMENT_LABEL, MOMENT_TITLE } from "@/pack/moments";
import type { MomentStat, Profile } from "@/pack/profile";
import type { Lane } from "@/pack/types";
import { deviceId } from "@/wallet/lite";

const VERB: Record<Lane, string> = { [-1]: "sell", 0: "hold", 1: "buy more" };
const IDENTITY: Record<string, string> = { legend: "a Legend", dev: "the Dev", bot: "a Bot", exit: "Exit Liquidity", trader: "a Trader" };

type Data = { profile?: Profile; next?: { id: string; tests: number } | null; empty?: boolean; error?: string };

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
            <h1 className="font-display mt-1 text-[40px] leading-none text-gold sm:text-6xl">{p.habit?.name ?? "Still reading you"}</h1>
            <p className="mt-2 text-[16px] text-paper/80">{p.habit?.why ?? "A pattern shows after a few more calls."}</p>

            {/* where you stand */}
            <div className="mt-6 grid grid-cols-3 gap-2">
              <Cell big={`${p.accuracy}%`} label="of calls right" sub={p.crowdAccuracy !== null ? `players: ${p.crowdAccuracy}%` : `${p.right} of ${p.calls}`} good={p.crowdAccuracy === null ? null : p.accuracy >= p.crowdAccuracy} />
              <Cell big={`${p.beatThem}/${p.runs}`} label="real wallets beaten" sub={`${p.caught} caught by the Dump`} good={null} />
              <Cell big={`${p.beatHold}/${p.runs}`} label="beat doing nothing" sub="same bag, no moves" good={null} />
            </div>

            {/* the pattern */}
            {p.weak ? (
              <Pattern m={p.weak} tone="weak" />
            ) : (
              <div className="glass mt-4 rounded-2xl p-5 text-[15px] text-paper/80">No weak spot yet: no kind of moment has cost you twice. Keep running.</div>
            )}
            {p.strong && <Pattern m={p.strong} tone="strong" />}

            {mine && data?.next && (
              <Link href={`/play?pack=${data.next.id}`} className="font-display mt-4 block rounded-full bg-gold py-4 text-center text-lg text-ink shadow-[0_0_40px_rgba(255,200,61,0.35)]">
                {p.weak && data.next.tests > 0 ? `TEST IT: ${data.next.tests} MOMENT${data.next.tests > 1 ? "S" : ""} WHERE ${MOMENT_TITLE[p.weak.kind].toUpperCase()}` : "RUN ANOTHER REAL WALLET"}
              </Link>
            )}
            {!mine && (
              <Link href="/" className="font-display mt-4 block rounded-full bg-gold py-4 text-center text-lg text-ink">
                BUILD YOUR OWN: RUN TODAY&apos;S WALLET
              </Link>
            )}

            {/* every kind of moment */}
            <div className="mt-8 text-[13px] font-semibold text-paper/70">Every kind of moment you have called</div>
            <div className="mt-2">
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
            </div>
            <p className="mt-2 text-[11px] text-paper/45">Gold: you. White tick: everyone this week at the same kind of moment (shown from 5 calls). Each moment is named only from CoinGecko data before it.</p>

            {/* recent runs */}
            <div className="mt-8 text-[13px] font-semibold text-paper/70">Recent runs</div>
            <ul className="mt-2">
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
    <div className="flex items-center justify-between">
      <Link href="/" className="font-display text-xl">
        BAG<span className="text-gold">RUNNER</span>
      </Link>
      <nav className="flex gap-4 text-[13px] text-paper/65">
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

function Cell({ big, label, sub, good }: { big: string; label: string; sub: string; good: boolean | null }) {
  return (
    <div className="glass rounded-2xl p-3">
      <div className={`font-display text-[26px] leading-none sm:text-4xl ${good === null ? "text-paper" : good ? "text-buy" : "text-sell"}`}>{big}</div>
      <div className="mt-1 text-[12px] leading-tight text-paper/70">{label}</div>
      <div className="mt-0.5 text-[11px] leading-tight text-paper/45">{sub}</div>
    </div>
  );
}

function Pattern({ m, tone }: { m: MomentStat; tone: "weak" | "strong" }) {
  const weak = tone === "weak";
  return (
    <div className={`mt-4 rounded-2xl p-5 ring-1 ${weak ? "bg-sell/10 ring-sell/40" : "bg-buy/10 ring-buy/30"}`}>
      <div className={`text-[12px] font-bold uppercase tracking-wider ${weak ? "text-sell" : "text-buy"}`}>{weak ? "Your weak spot" : "What you read best"}</div>
      <p className="mt-1 text-[18px] font-semibold leading-snug">
        When {MOMENT_LABEL[m.kind]}, you {VERB[m.usual]} {m.usualShare}% of the time
        {weak ? (
          <>
            , and you are right {m.right} of {m.calls} times.{m.lostPct > 0 && <> It cost you {m.lostPct}% of your bags.</>}
          </>
        ) : (
          <>
            , and you are right {m.right} of {m.calls} times.
          </>
        )}
      </p>
      {m.crowdAccuracy !== null && (
        <p className="mt-1 text-[14px] text-paper/70">
          Players this week get it right {m.crowdAccuracy}% of the time here ({m.crowdCalls} calls).
        </p>
      )}
      <p className="mt-1 text-[13px] text-paper/55">
        Most picked here: <span className={LANE_CLASS[m.usual]}>{LANE_NAME[m.usual]}</span>
      </p>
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
