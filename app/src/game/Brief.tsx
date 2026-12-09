"use client";

import Link from "next/link";
import { useState } from "react";
import type { HintKind, RunPack } from "@/pack/types";
import { clock, dayLabel, HINT_ORDER, POWERUPS, usd } from "./format";

export function Brief({ pack, picked, setPicked, onRun, own = false, mode = "daily" }: { pack: RunPack; picked: HintKind[]; setPicked: (k: HintKind[]) => void; onRun: () => void; own?: boolean; mode?: "daily" | "trenches" }) {
  const [focus, setFocus] = useState<HintKind>(picked[picked.length - 1] ?? "whale");
  const toggle = (k: HintKind) => {
    setFocus(k);
    if (picked.includes(k)) setPicked(picked.filter((x) => x !== k));
    else if (picked.length < 3) setPicked([...picked, k]);
    else setPicked([...picked.slice(1), k]);
  };
  const walletMoments = pack.gates.filter((g) => g.kind === "wallet").length;
  const sym = pack.token.symbol.toUpperCase();
  return (
    <div className="absolute inset-0 z-20 flex items-end justify-center overflow-y-auto bg-gradient-to-t from-ink via-ink/75 to-ink/10 p-4 sm:items-center sm:p-8">
      <div className="rise w-full max-w-md">
        <div className="mb-5 flex items-end justify-between">
          <div className="font-display text-[28px] leading-none sm:text-4xl">
            BAG<span className="text-gold">RUNNER</span>
          </div>
          <Link href="/proof" className="cond pointer-events-auto text-[11px] text-paper/55 hover:text-paper">
            How it works →
          </Link>
        </div>

        <div className="cond text-[11px] text-paper/55">
          {own ? "Your wallet · your real day" : mode === "trenches" ? "The Trenches · one of the hardest real days" : "Today's wallet"} · {dayLabel(pack.window.start)}
        </div>
        <div className="mt-2 flex items-center gap-3">
          {pack.token.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={pack.token.image}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => (e.currentTarget.style.visibility = "hidden")}
              className="h-10 w-10 rounded-full bg-gold/20 ring-2 ring-gold/70"
            />
          ) : (
            <div className="font-display grid h-10 w-10 place-items-center rounded-full bg-gold/20 text-gold">{sym.slice(0, 1)}</div>
          )}
          <div className="wide float text-[32px] leading-none sm:text-[38px]">{pack.wallet.short}</div>
        </div>
        <div className="mt-2 text-sm text-paper/70">
          Traded <span className="text-gold">{sym}</span> on {pack.pool.dex} · from {clock(pack.window.start)}
        </div>

        <div className="mt-5 grid grid-cols-3 items-end">
          <Stat label="The bag" value={usd(pack.bag.startUsd)} />
          <Stat label={sym.slice(0, 9)} value={`${pack.bag.tokenPct}%`} tone="text-gold" mid />
          <Stat label="Cash" value={`${100 - pack.bag.tokenPct}%`} end />
        </div>
        <div className="rule mt-5" />

        <p className="font-display mt-5 text-xl leading-tight sm:text-2xl">The next 24 hours are yours.</p>
        <p className="mt-2 text-[15px] leading-snug text-paper/70">
          {pack.gates.length} real moments, {walletMoments} where this wallet really traded. At each one the road splits into{" "}
          <span className="text-sell">SELL</span>, HOLD and <span className="text-buy">BUY MORE</span>. Dodge the red candles. The Dump is behind you.
        </p>

        <div className="cond mt-6 text-[11px] text-paper/55">Pick 3 power ups · {picked.length}/3</div>
        <div className="mt-3 flex justify-between">
          {HINT_ORDER.map((k) => {
            const on = picked.includes(k);
            return (
              <button key={k} onClick={() => toggle(k)} onMouseEnter={() => setFocus(k)} className="group flex w-[22%] flex-col items-center gap-1.5">
                <span
                  className={`grid h-14 w-14 place-items-center rounded-full text-2xl transition ${
                    on ? "bg-gold/15 shadow-[0_0_24px_rgba(255,200,61,0.35)] ring-2 ring-gold" : "bg-white/5 ring-1 ring-white/15 grayscale group-hover:grayscale-0"
                  }`}
                >
                  {POWERUPS[k].icon}
                </span>
                <span className={`cond text-[10px] ${on ? "text-gold" : "text-paper/50"}`}>{POWERUPS[k].name}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 min-h-[2.5em] text-center text-[13px] leading-snug text-paper/65">{POWERUPS[focus].what}</p>

        <button
          onClick={onRun}
          disabled={picked.length !== 3}
          className="font-display mt-4 w-full rounded-full bg-gold py-4 text-2xl text-ink shadow-[0_0_48px_rgba(255,200,61,0.45)] transition hover:scale-[1.01] active:scale-[0.98] disabled:opacity-40"
        >
          RUN
        </button>
        <p className="mt-3 text-center text-[12px] text-paper/45">A real Solana wallet&apos;s real day. Hints only use data from before each moment. No sign up.</p>
        {mode === "trenches" ? (
          <p className="mt-2 text-center text-[12px] text-dump">Trenches: the Dump starts closer, closes faster and every red candle hurts more.</p>
        ) : (
          !own && (
            <a href="/play?mode=trenches" className="pointer-events-auto mt-2 block text-center text-[12px] text-paper/55 hover:text-dump">
              Too easy? Run the Trenches →
            </a>
          )
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone = "", mid = false, end = false }: { label: string; value: string; tone?: string; mid?: boolean; end?: boolean }) {
  return (
    <div className={mid ? "border-x border-white/10 text-center" : end ? "text-right" : "text-left"}>
      <div className={`wide float text-2xl sm:text-[28px] ${tone}`}>{value}</div>
      <div className="cond mt-0.5 truncate text-[10px] text-paper/50">{label}</div>
    </div>
  );
}
