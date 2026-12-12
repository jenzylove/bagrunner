"use client";

// Screen 1: the title. Screen 2: the mission. Nothing else stands between a visitor and the run.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { RunPack } from "@/pack/types";
import { LEAK_LABEL, type LeakKind } from "@/pack/verdict";
import { clock, usd } from "./format";

export function Title({ onStart }: { onStart: () => void }) {
  // the honest number, recomputed live from every curated real wallet day
  const [truth, setTruth] = useState<{ wallets: number; moves: number; right: number; beatHold: number } | null>(null);
  const [headline, setHeadline] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/report")
      .then((r) => r.json())
      .then((j) => typeof j.headline === "string" && setHeadline(j.headline))
      .catch(() => {});
    fetch("/api/truth")
      .then((r) => r.json())
      .then((j) => typeof j.moves === "number" && setTruth(j))
      .catch(() => {});
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onStart]);
  const at = (ms: number) => ({ animationDelay: `${ms}ms` });
  return (
    <>
      {/* a soft dark pool behind the words, so the city never fights the text */}
      <div className="pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(ellipse_70%_45%_at_50%_45%,rgba(7,5,15,0.72),rgba(7,5,15,0.2)_70%,transparent)]" />
      <button onClick={onStart} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-ink/20 via-transparent to-ink/70 outline-none" aria-label="Tap to start">
        <span className="font-display whitespace-nowrap text-[11vw] leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)] sm:text-[110px]" aria-label="BAGRUNNER">
          {"BAG".split("").map((c, i) => (
            <span key={i} className="letter-in" style={at(i * 70)}>
              {c}
            </span>
          ))}
          <span className="gold-glow inline-block text-gold">
            {"RUNNER".split("").map((c, i) => (
              <span key={i} className="letter-in" style={at(210 + i * 70)}>
                {c}
              </span>
            ))}
          </span>
        </span>
        <span className="soft-in mt-8 px-6 text-center text-[22px] font-semibold leading-tight sm:text-3xl" style={at(1200)}>
          Can you beat the trenches?
        </span>
        <span className="soft-in mt-2 px-6 text-center text-[14px] text-paper/60 sm:text-base" style={at(1450)}>
          Run a real Solana wallet&apos;s real day.
        </span>
        {headline ? (
          <span className="soft-in mt-7 max-w-[22rem] px-6 text-center text-[13px] leading-snug text-paper/60 sm:max-w-md sm:text-sm" style={at(1900)}>
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold/75">Trench Report</span>
            <br />
            {headline}
          </span>
        ) : (
          truth &&
          truth.moves > 0 && (
            <span className="soft-in mt-7 max-w-[22rem] px-6 text-center text-[13px] leading-snug text-paper/60 sm:max-w-none sm:text-sm" style={at(1900)}>
              Real traders called it right {truth.right} times out of {truth.moves}. Only {truth.beatHold} of {truth.wallets} beat simply holding.
            </span>
          )
        )}
        <span className="soft-in mt-14" style={at(2400)}>
          <span className="breathe block text-[12px] font-medium uppercase tracking-[0.32em] text-[#d8c08a]">Tap to start</span>
        </span>
      </button>
      <nav className="soft-in absolute inset-x-0 bottom-[max(4rem,calc(env(safe-area-inset-bottom)+3rem))] z-30 flex justify-center gap-6 text-[13px] text-paper/60" style={at(2400)}>
        <Link href="/report" className="underline decoration-white/20 underline-offset-4 hover:text-paper">
          This week&apos;s report
        </Link>
        <Link href="/me" className="underline decoration-white/20 underline-offset-4 hover:text-paper">
          Your profile
        </Link>
      </nav>
    </>
  );
}

const RULES_SEEN = "bagrunner.rulesSeen";
const seenRules = () => {
  try {
    return localStorage.getItem(RULES_SEEN) === "1";
  } catch {
    return false;
  }
};

export function Mission({ pack, onRun, own = false, mode = "daily", train = null, ready = true }: { pack: RunPack; onRun: () => void; own?: boolean; mode?: "daily" | "trenches"; train?: LeakKind | null; ready?: boolean }) {
  // first visit: the story, then how to play, then RUN. After that: the story and RUN, rules one tap away.
  const [returning] = useState(seenRules);
  const [step, setStep] = useState<"story" | "rules">("story");
  const next = step === "story" && !returning;
  const run = () => {
    try {
      localStorage.setItem(RULES_SEEN, "1");
    } catch {}
    onRun();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (next) setStep("rules");
        else if (ready) run();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const sym = pack.token.symbol.toUpperCase();
  const bd = pack.bagday;
  const who = own ? "You" : "This trader";
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/40 p-4 sm:p-8">
      <div className="rise max-h-[calc(100dvh-5.5rem)] w-full max-w-md overflow-y-auto rounded-3xl bg-[#0a0716]/[0.88] p-5 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ring-1 ring-white/10 sm:p-8">
        {step === "story" ? (
          <>
        {mode === "trenches" && <div className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-dump">The Trenches · one of the hardest real days</div>}
        {train && (
          <div className="mb-3 text-[13px] font-semibold text-gold">
            Training: {LEAK_LABEL[train].toLowerCase()}. This real day tests {TRAIN_LINE[train]}.
          </div>
        )}
        {bd ? (
          <>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-gold">{bd.practice ? "Practice bag · pretend money" : bd.demo ? "A real wallet · yesterday" : "Your bag · yesterday"}</div>
            <p className="mt-1 text-[22px] font-semibold leading-snug sm:text-[26px]">
              {bd.practice ? (
                <>
                  <span className="text-gold">$100</span> of <span className="text-gold">{bd.contributions[0]?.symbol ?? "it"}</span>, held through its real yesterday from {clock(pack.window.start)}.
                </>
              ) : (
                <>
                  {bd.demo ? "This real wallet's bag" : "The bag you hold now"} was worth <span className="text-gold">{usd(bd.startUsd)}</span> at {clock(pack.window.start)} yesterday.
                </>
              )}{" "}
              Beat simply holding it.
            </p>
            {!bd.practice && bd.contributions.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-[12px]">
                {bd.contributions.slice(0, 5).map((c) => (
                  <span key={c.token} className="rounded-full bg-white/5 px-2.5 py-1 text-paper/80 ring-1 ring-white/10">
                    {c.symbol}
                  </span>
                ))}
                {bd.contributions.length > 5 && <span className="px-1 py-1 text-paper/50">+{bd.contributions.length - 5} more</span>}
              </div>
            )}
          </>
        ) : (
          <p className="text-[22px] font-semibold leading-snug sm:text-[26px]">
            {holding(who, pack.bag, sym)} at {clock(pack.window.start)}.{" "}
            {own ? "Run your own next 24 hours. Beat yourself." : "Trade their next 24 hours. Beat them."}
          </p>
        )}
        {!bd && <div className="mt-3 flex items-center gap-2 text-[12px] text-paper/55">
          {pack.token.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pack.token.image} alt="" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="h-5 w-5 rounded-full" />
          )}
          <span>
            Wallet {pack.wallet.short} · {pack.pool.dex}
          </span>
        </div>}
            <div className="mt-4 flex items-center gap-2 text-[12px] text-paper/50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/coingecko-mark.png" alt="" width={16} height={16} className="h-4 w-4 rounded-full opacity-80" />
              <span>Real prices, pools and trades from CoinGecko</span>
            </div>
            {next ? (
              <button onClick={() => setStep("rules")} className="font-display mt-6 w-full rounded-full bg-gold py-4 text-2xl text-ink shadow-[0_0_48px_rgba(255,200,61,0.4)] transition active:scale-[0.98]">
                NEXT
              </button>
            ) : (
              <RunButton ready={ready} onRun={run} />
            )}
            <div className="mt-4 flex justify-between text-[12px] text-paper/55">
              {returning ? (
                <button onClick={() => setStep("rules")} className="hover:text-paper">
                  How to play
                </button>
              ) : (
                <Link href="/proof" className="hover:text-paper">
                  How it works
                </Link>
              )}
              {!own && !bd && mode !== "trenches" && (
                <a href="/play?mode=trenches" className="hover:text-dump">
                  Too easy? Run the Trenches →
                </a>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-gold">How to play</div>
        <ul className="mt-2 text-[15px] leading-snug">
          <li>
            <div className="text-[14px] font-bold">
              <span className="text-sell">⬅ SELL</span> <span className="text-paper/40">·</span> <span className="text-paper">HOLD in the middle</span> <span className="text-paper/40">·</span>{" "}
              <span className="text-buy">➡ BUY MORE</span>
            </div>
            <div className="mt-0.5 text-paper/80">{bd ? "At each of the day's big moments: cash out half, sit tight, or put half your cash back in." : "At each real moment, pick a lane."}</div>
          </li>
        </ul>
        {/* the rules in four short cells, so the whole card fits one phone screen */}
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] leading-snug">
          <div>
            <div className="font-semibold text-buy">Right call</div>
            <div className="text-paper/75">Smooth road, you pull away</div>
          </div>
          <div>
            <div className="font-semibold text-sell">Wrong call</div>
            <div className="text-paper/75">Road breaks, the Dump gains</div>
          </div>
          <div>
            <div className="font-semibold text-gold">Coins buy hints</div>
            <div className="text-paper/75">Clue 15 · Peek 25 · Answer 40</div>
          </div>
          <div>
            <div className="font-semibold text-dump">Holes and slabs</div>
            <div className="text-paper/75">Swipe up to jump them</div>
          </div>
        </div>

            <RunButton ready={ready} onRun={run} />
            <div className="mt-4 flex justify-between text-[12px] text-paper/55">
              <button onClick={() => setStep("story")} className="hover:text-paper">
                ← Back
              </button>
              <Link href="/proof" className="hover:text-paper">
                How it works
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function RunButton({ ready, onRun }: { ready: boolean; onRun: () => void }) {
  return (
    <button
      onClick={onRun}
      disabled={!ready}
      className="font-display mt-6 w-full rounded-full bg-gold py-4 text-2xl text-ink shadow-[0_0_48px_rgba(255,200,61,0.4)] transition hover:scale-[1.01] active:scale-[0.98] disabled:bg-gold/40 disabled:text-lg disabled:shadow-none"
    >
      {ready ? "RUN" : "Loading the city…"}
    </button>
  );
}

const TRAIN_LINE: Record<LeakKind, string> = {
  sold_early: "holding on through a run instead of selling early",
  missed_rise: "getting in when a run starts",
  bought_top: "not buying right before a drop",
  held_drop: "stepping aside before a drop",
};

/** What the wallet really held at the start: cash, tokens, or both. Never claims tokens it did not hold. */
function holding(who: string, bag: RunPack["bag"], sym: string) {
  const cash = Math.max(0, bag.cash);
  const tok = Math.max(0, bag.startUsd - cash);
  const gold = (x: string) => <span className="text-gold">{x}</span>;
  if (tok < 1)
    return (
      <>
        {who} had {gold(usd(cash))} in cash, ready for {gold(sym)}
      </>
    );
  if (cash < 1)
    return (
      <>
        {who} held {gold(usd(tok))} of {gold(sym)}
      </>
    );
  return (
    <>
      {who} held {gold(usd(tok))} of {gold(sym)} and {gold(usd(cash))} cash
    </>
  );
}
