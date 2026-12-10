"use client";

// Screen 1: the title. Screen 2: the mission. Nothing else stands between a visitor and the run.
import { CoinGeckoBadge } from "./CoinGecko";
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
  return (
    <>
      <button onClick={onStart} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-ink/20 via-transparent to-ink/70 outline-none" aria-label="Tap to start">
        <span className="font-display rise text-[10vw] leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)] sm:text-[110px]">
          BAG<span className="text-gold">RUNNER</span>
        </span>
        <span className="mt-4 px-6 text-center text-sm text-paper/70 sm:text-base">Can you beat the trenches? Run a real Solana wallet&apos;s real day.</span>
        {headline ? (
          <span className="rise mt-4 max-w-[24rem] px-6 text-center text-[14px] font-semibold leading-snug text-paper/85 sm:max-w-xl sm:text-base">
            <span className="text-gold">Trench Report:</span> {headline}
          </span>
        ) : (
          truth &&
          truth.moves > 0 && (
            <span className="rise mt-3 max-w-[22rem] px-6 text-center text-[13px] leading-snug text-paper/55 sm:max-w-none sm:text-sm">
              Real traders called it right {truth.right} times out of {truth.moves}. Only {truth.beatHold} of {truth.wallets} beat simply holding.
            </span>
          )
        )}
        <span className="font-display mt-14 animate-pulse text-lg tracking-wide text-paper sm:text-xl">TAP TO START</span>
      </button>
      <nav className="absolute inset-x-0 bottom-[max(4.5rem,env(safe-area-inset-bottom))] z-30 flex justify-center gap-6 text-[13px] text-paper/65">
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

export function Mission({ pack, onRun, own = false, mode = "daily", train = null, ready = true }: { pack: RunPack; onRun: () => void; own?: boolean; mode?: "daily" | "trenches"; train?: LeakKind | null; ready?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (ready) onRun();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onRun, ready]);
  const sym = pack.token.symbol.toUpperCase();
  const bd = pack.bagday;
  const who = own ? "You" : "This trader";
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/40 p-4 sm:p-8">
      <div className="rise max-h-[calc(100dvh-5.5rem)] w-full max-w-md overflow-y-auto rounded-3xl bg-[#0a0716]/[0.88] p-5 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ring-1 ring-white/10 sm:p-8">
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
        <div className="mt-3 flex items-center gap-2 text-[12px] text-paper/60">
          <CoinGeckoBadge label="Real data from CoinGecko" />
          <span>Real price, pool and trades</span>
        </div>

        <ul className="mt-5 text-[15px] leading-snug">
          <li>
            <div className="text-[14px] font-bold">
              <span className="text-sell">⬅ SELL</span> <span className="text-paper/40">·</span> <span className="text-paper">⬆ HOLD</span> <span className="text-paper/40">·</span>{" "}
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

        <button
          onClick={onRun}
          disabled={!ready}
          className="font-display mt-5 w-full rounded-full bg-gold py-4 text-2xl text-ink shadow-[0_0_48px_rgba(255,200,61,0.4)] transition hover:scale-[1.01] active:scale-[0.98] disabled:bg-gold/40 disabled:text-lg disabled:shadow-none"
        >
          {ready ? "RUN" : "Loading the city…"}
        </button>
        {!own && !bd && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[13px]">
            <Link href="/me" className="rounded-full py-2.5 text-gold ring-1 ring-gold/50 hover:bg-gold/10">
              Your profile
            </Link>
            <Link href="/report" className="rounded-full py-2.5 text-paper/80 ring-1 ring-white/15 hover:bg-white/5">
              This week&apos;s report
            </Link>
          </div>
        )}
        <div className="mt-4 flex justify-between text-[12px] text-paper/55">
          <Link href="/proof" className="hover:text-paper">
            How it works
          </Link>
          {!own && !bd && mode !== "trenches" && (
            <a href="/play?mode=trenches" className="hover:text-dump">
              Too easy? Run the Trenches →
            </a>
          )}
        </div>
      </div>
    </div>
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
