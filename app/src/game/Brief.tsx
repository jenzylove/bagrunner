"use client";

import type { HintKind, RunPack } from "@/pack/types";
import { clock, dayLabel, HINT_ORDER, POWERUPS, usd } from "./format";

export function Brief({ pack, picked, setPicked, onRun, own = false }: { pack: RunPack; picked: HintKind[]; setPicked: (k: HintKind[]) => void; onRun: () => void; own?: boolean }) {
  const toggle = (k: HintKind) => {
    if (picked.includes(k)) setPicked(picked.filter((x) => x !== k));
    else if (picked.length < 3) setPicked([...picked, k]);
    else setPicked([...picked.slice(1), k]);
  };
  const walletMoments = pack.gates.filter((g) => g.kind === "wallet").length;
  return (
    <div className="absolute inset-0 z-20 flex items-end justify-center overflow-y-auto bg-gradient-to-t from-ink via-ink/70 to-transparent p-3 sm:items-center sm:p-6">
      <div className="w-full max-w-lg">
      <div className="mb-3 flex items-end justify-between px-1">
        <div className="font-display text-2xl tracking-tight sm:text-3xl">BAG<span className="text-gold">RUNNER</span></div>
        <a href="/proof" className="pointer-events-auto text-[11px] text-paper/55 hover:text-paper">How it works · proof →</a>
      </div>
      <div className="glass rise w-full rounded-3xl p-5 sm:p-7">
        <div className="flex items-center justify-between text-[10px] tracking-[0.3em] text-paper/50">
          <span>{own ? "YOUR WALLET · YOUR REAL DAY" : "DAILY WALLET · DOSSIER"}</span>
          <span>{dayLabel(pack.window.start)}</span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          {pack.token.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pack.token.image} alt="" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="h-11 w-11 rounded-full bg-gold/20 ring-2 ring-gold/60" />
          ) : (
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gold/20 font-display text-gold">{pack.token.symbol.slice(0, 1)}</div>
          )}
          <div className="min-w-0">
            <div className="font-display truncate text-2xl sm:text-3xl">Wallet {pack.wallet.short}</div>
            <div className="text-xs text-paper/60">
              trading {pack.token.symbol} on {pack.pool.dex} · from {clock(pack.window.start)}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <Stat label="THE BAG" value={usd(pack.bag.startUsd)} />
          <Stat label={pack.token.symbol.toUpperCase().slice(0, 8)} value={`${pack.bag.tokenPct}%`} tone="text-gold" />
          <Stat label="CASH" value={`${100 - pack.bag.tokenPct}%`} />
        </div>

        <p className="font-display mt-5 text-lg leading-snug sm:text-xl">The next 24 hours are yours.</p>
        <p className="mt-1 text-xs leading-relaxed text-paper/60">
          {pack.gates.length} real moments ahead, {walletMoments} where this wallet really traded. At each one the road splits:{" "}
          <span className="text-sell">SELL</span>, HOLD, <span className="text-buy">BUY MORE</span>. The Dump is 30 m behind you.
        </p>

        <div className="mt-5 text-[10px] tracking-[0.3em] text-paper/50">PICK 3 POWER UPS · {picked.length}/3</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {HINT_ORDER.map((k) => {
            const on = picked.includes(k);
            return (
              <button
                key={k}
                onClick={() => toggle(k)}
                className={`rounded-2xl p-3 text-left transition ${on ? "bg-gold/12 ring-2 ring-gold" : "bg-white/5 ring-1 ring-white/10 hover:bg-white/10"}`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">{POWERUPS[k].icon}</span>
                  <span className="font-display text-[13px]">{POWERUPS[k].name}</span>
                </div>
                <div className="mt-1 text-[11px] leading-snug text-paper/60">{POWERUPS[k].what}</div>
              </button>
            );
          })}
        </div>

        <button
          onClick={onRun}
          disabled={picked.length !== 3}
          className="font-display mt-6 w-full rounded-2xl bg-gold py-4 text-xl text-ink shadow-[0_0_40px_rgba(255,200,61,0.45)] transition hover:scale-[1.01] active:scale-[0.99] disabled:opacity-40"
        >
          RUN
        </button>
        <p className="mt-3 text-center text-[10px] text-paper/40">
          A real Solana wallet&apos;s real day. Hints only use data from before each moment. No sign up.
        </p>
      </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white/5 px-2 py-3">
      <div className="truncate text-[9px] tracking-[0.25em] text-paper/50">{label}</div>
      <div className={`font-display mt-1 text-lg sm:text-xl ${tone}`}>{value}</div>
    </div>
  );
}
