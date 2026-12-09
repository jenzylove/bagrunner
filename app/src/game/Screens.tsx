"use client";

// Screen 1: the title. Screen 2: the mission. Nothing else stands between a visitor and the run.
import Link from "next/link";
import { useEffect } from "react";
import type { RunPack } from "@/pack/types";
import { clock, usd } from "./format";

export function Title({ onStart }: { onStart: () => void }) {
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
    <button onClick={onStart} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-ink/20 via-transparent to-ink/70 outline-none" aria-label="Tap to start">
      <span className="font-display rise text-[15vw] leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)] sm:text-[110px]">
        BAG<span className="text-gold">RUNNER</span>
      </span>
      <span className="mt-4 text-sm text-paper/70 sm:text-base">Run a real Solana wallet&apos;s real day.</span>
      <span className="font-display mt-14 animate-pulse text-lg tracking-wide text-paper sm:text-xl">TAP TO START</span>
    </button>
  );
}

export function Mission({ pack, onRun, own = false, mode = "daily" }: { pack: RunPack; onRun: () => void; own?: boolean; mode?: "daily" | "trenches" }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        onRun();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onRun]);
  const sym = pack.token.symbol.toUpperCase();
  const who = own ? "You" : "This trader";
  return (
    <div className="absolute inset-0 z-20 flex items-end justify-center bg-ink/40 p-4 sm:items-center sm:p-8">
      <div className="rise w-full max-w-md rounded-3xl bg-[#0a0716]/[0.88] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ring-1 ring-white/10 sm:p-8">
        {mode === "trenches" && <div className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-dump">The Trenches · one of the hardest real days</div>}
        <p className="text-[22px] font-semibold leading-snug sm:text-[26px]">
          {who} had <span className="text-gold">{usd(pack.bag.startUsd)}</span> on <span className="text-gold">{sym}</span> at {clock(pack.window.start)}.{" "}
          {own ? "Run your own next 24 hours. Beat yourself." : "Trade their next 24 hours. Beat them."}
        </p>
        <div className="mt-3 flex items-center gap-2 text-[12px] text-paper/55">
          {pack.token.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pack.token.image} alt="" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="h-5 w-5 rounded-full" />
          )}
          <span>
            Wallet {pack.wallet.short} · {pack.pool.dex}
          </span>
        </div>

        <ul className="mt-6 space-y-3 text-[15px] leading-snug">
          <li>
            <div className="text-[14px] font-bold">
              <span className="text-sell">⬅ SELL</span> <span className="text-paper/40">·</span> <span className="text-paper">⬆ HOLD</span> <span className="text-paper/40">·</span>{" "}
              <span className="text-buy">➡ BUY MORE</span>
            </div>
            <div className="mt-0.5 text-paper/80">At each real moment, pick a lane.</div>
          </li>
          <li className="flex gap-3">
            <span className="w-24 shrink-0 text-[13px] font-semibold text-buy">Right call</span>
            <span className="text-paper/80">Smooth road, coins, you pull away.</span>
          </li>
          <li className="flex gap-3">
            <span className="w-24 shrink-0 text-[13px] font-semibold text-sell">Wrong call</span>
            <span className="text-paper/80">The road breaks up and the Dump catches up.</span>
          </li>
        </ul>

        <button
          onClick={onRun}
          className="font-display mt-7 w-full rounded-full bg-gold py-4 text-2xl text-ink shadow-[0_0_48px_rgba(255,200,61,0.4)] transition hover:scale-[1.01] active:scale-[0.98]"
        >
          RUN
        </button>
        <div className="mt-4 flex justify-between text-[12px] text-paper/55">
          <Link href="/proof" className="hover:text-paper">
            How it works
          </Link>
          {!own && mode !== "trenches" && (
            <a href="/play?mode=trenches" className="hover:text-dump">
              Too easy? Run the Trenches →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
