"use client";

// Screen 1: the title. Screen 2: the mission. Nothing else stands between a visitor and the run.
import { CoinGeckoBadge } from "./CoinGecko";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { RunPack } from "@/pack/types";
import { LEAK_LABEL, type LeakKind } from "@/pack/verdict";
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
      <span className="font-display rise text-[10vw] leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)] sm:text-[110px]">
        BAG<span className="text-gold">RUNNER</span>
      </span>
      <span className="mt-4 text-sm text-paper/70 sm:text-base">Run a real Solana wallet&apos;s real day.</span>
      <span className="font-display mt-14 animate-pulse text-lg tracking-wide text-paper sm:text-xl">TAP TO START</span>
    </button>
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
  const who = own ? "You" : "This trader";
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/40 p-4 sm:p-8">
      <div className="rise max-h-[calc(100dvh-5.5rem)] w-full max-w-md overflow-y-auto rounded-3xl bg-[#0a0716]/[0.88] p-5 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ring-1 ring-white/10 sm:p-8">
        <LoopStrip />
        {mode === "trenches" && <div className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-dump">The Trenches · one of the hardest real days</div>}
        {train && (
          <div className="mb-3 text-[13px] font-semibold text-gold">
            Training: {LEAK_LABEL[train].toLowerCase()}. This real day tests {TRAIN_LINE[train]}.
          </div>
        )}
        <p className="text-[22px] font-semibold leading-snug sm:text-[26px]">
          {holding(who, pack.bag, sym)} at {clock(pack.window.start)}.{" "}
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
            <div className="mt-0.5 text-paper/80">At each real moment, pick a lane.</div>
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
            <div className="font-semibold text-dump">Holes</div>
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
        {!own && <OwnWallet />}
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

const TRAIN_LINE: Record<LeakKind, string> = {
  sold_early: "holding on through a run instead of selling early",
  missed_rise: "getting in when a run starts",
  bought_top: "not buying right before a drop",
  held_drop: "stepping aside before a drop",
};

/** Learn → Prove → Mirror → Train, shown once a player has signed in. Stored on this device. */
function LoopStrip() {
  const read = (k: string) => {
    try {
      return !!localStorage.getItem(k);
    } catch {
      return false;
    }
  };
  if (typeof window === "undefined" || !read("bagrunner.loop.prove")) return null;
  const steps: [string, boolean][] = [
    ["Learn", true],
    ["Prove", true],
    ["Mirror", read("bagrunner.loop.mirror")],
    ["Train", read("bagrunner.loop.train")],
  ];
  return (
    <div className="mb-4 flex items-center gap-1.5 text-[12px] font-semibold">
      {steps.map(([name, done], i) => (
        <span key={name} className="flex items-center gap-1.5">
          <span className={`rounded-full px-2.5 py-1 ${done ? "bg-gold/20 text-gold" : "bg-white/5 text-paper/50"}`}>
            {done ? "✓ " : ""}
            {name}
          </span>
          {i < steps.length - 1 && <span className="text-paper/30">→</span>}
        </span>
      ))}
    </div>
  );
}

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

/** Paste any Solana wallet (your own, or one you follow) and run its last busy day. No sign in. */
function OwnWallet() {
  const [open, setOpen] = useState(false);
  const [addr, setAddr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const go = async () => {
    const a = addr.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) return setMsg("That does not look like a Solana wallet address.");
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/own", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: a }) });
      const j = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (j.id) {
        window.location.href = `/play?pack=${j.id}&own=1`;
        return;
      }
      setMsg(j.error || "We could not build that run right now. Try again in a minute.");
    } catch {
      setMsg("We could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  };
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-3 w-full rounded-full py-2.5 text-[14px] font-semibold text-paper/85 ring-1 ring-white/15 transition hover:bg-white/5">
        Run your own wallet instead
      </button>
    );
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <input
          autoFocus
          value={addr}
          onChange={(e) => setAddr(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder="Paste a Solana wallet address"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-full bg-white/5 px-4 py-2.5 text-[14px] ring-1 ring-white/15 outline-none placeholder:text-paper/35 focus:ring-gold/60"
        />
        <button onClick={go} disabled={busy || !addr.trim()} className="shrink-0 rounded-full bg-paper px-4 text-[14px] font-bold text-ink disabled:opacity-40">
          {busy ? "Building…" : "Go"}
        </button>
      </div>
      <div className="mt-1.5 text-[12px] text-paper/50">{msg ?? "Your busiest token from the last 3 days becomes the run. No sign in."}</div>
    </div>
  );
}
