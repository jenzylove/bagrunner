"use client";

// Screen 1: the title. Screen 2: the mission. Nothing else stands between a visitor and the run.
import { CoinGeckoBadge } from "./CoinGecko";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { RunPack } from "@/pack/types";
import { LEAK_LABEL, type LeakKind } from "@/pack/verdict";
import { clock, usd } from "./format";
import { connectLite, deviceId, isPhoneLite, LITE_LABEL, liteWalletsHere, openInWalletLite, type LiteWallet } from "@/wallet/lite";

export function Title({ onStart }: { onStart: () => void }) {
  // the honest number, recomputed live from every curated real wallet day
  const [truth, setTruth] = useState<{ wallets: number; moves: number; right: number; beatHold: number } | null>(null);
  useEffect(() => {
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
    <button onClick={onStart} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-ink/20 via-transparent to-ink/70 outline-none" aria-label="Tap to start">
      <span className="font-display rise text-[10vw] leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)] sm:text-[110px]">
        BAG<span className="text-gold">RUNNER</span>
      </span>
      <span className="mt-4 text-sm text-paper/70 sm:text-base">Run a real Solana wallet&apos;s real day.</span>
      {truth && truth.moves > 0 && (
        <span className="rise mt-3 max-w-[22rem] px-6 text-center text-[13px] leading-snug text-paper/55 sm:max-w-none sm:text-sm">
          Real traders called it right {truth.right} times out of {truth.moves}. Only {truth.beatHold} of {truth.wallets} beat simply holding.
        </span>
      )}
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
  const bd = pack.bagday;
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
        {!own && !bd && <BagDoor />}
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

type Choice = { token: string; symbol: string; h24: number };

const post = async (url: string, body: unknown) => {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await res.json().catch(() => ({}))) as { id?: string; error?: string; practice?: boolean; reason?: string };
};

/**
 * The door to Bagday: connect a wallet (or paste an address) and the bag you hold now runs through yesterday.
 * An empty or tiny wallet gets a practice bag: $100 of pretend money in a token trending now.
 */
function BagDoor() {
  // back from a wallet app's browser (?bag=1): the door starts open
  const [step, setStep] = useState<"closed" | "open" | "practice">(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("bag") === "1" ? "open" : "closed"));
  const [addr, setAddr] = useState("");
  const [owner, setOwner] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [wallets] = useState<LiteWallet[]>(() => liteWalletsHere());
  const phone = typeof window !== "undefined" && isPhoneLite();

  const openPractice = async (who: string | null, why: string | null) => {
    setOwner(who);
    setStep("practice");
    setMsg(why);
    try {
      const j = (await fetch("/api/practice/choices").then((r) => r.json())) as { choices?: Choice[]; error?: string };
      if (j.choices?.length) setChoices(j.choices);
      else setMsg(j.error ?? "We could not load trending tokens right now. Try again in a minute.");
    } catch {
      setMsg("We could not reach the server. Check your connection and try again.");
    }
  };

  const runBag = async (address: string) => {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return setMsg("That does not look like a Solana wallet address.");
    setBusy("bag");
    setMsg(null);
    try {
      const j = await post("/api/bag", { address });
      if (j.id) {
        try {
          localStorage.setItem("bagrunner.mybag", JSON.stringify({ address }));
        } catch {}
        window.location.href = `/play?pack=${j.id}`;
        return;
      }
      if (j.practice) {
        setBusy(null);
        return openPractice(address, j.reason ?? null);
      }
      setMsg(j.error ?? "We could not build your bag right now. Try again in a minute.");
    } catch {
      setMsg("We could not reach the server. Check your connection and try again.");
    }
    setBusy(null);
  };

  const connect = async (w: LiteWallet) => {
    setMsg(null);
    try {
      await runBag(await connectLite(w));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const startPractice = async (c: Choice) => {
    setBusy(c.token);
    setMsg(null);
    try {
      const j = await post("/api/practice", { owner: owner ?? deviceId(), token: c.token });
      if (j.id) {
        window.location.href = `/play?pack=${j.id}`;
        return;
      }
      setMsg(j.error ?? "We could not build that practice bag right now. Try another token.");
    } catch {
      setMsg("We could not reach the server. Check your connection and try again.");
    }
    setBusy(null);
  };

  const tryDemo = async () => {
    setBusy("demo");
    setMsg(null);
    try {
      const j = await post("/api/demo", {});
      if (j.id) {
        // the builder's private link carries a key, so their demo calls count on the demo record
        const key = new URLSearchParams(window.location.search).get("key");
        window.location.href = `/play?pack=${j.id}${key ? `&key=${encodeURIComponent(key)}` : ""}`;
        return;
      }
      setMsg(j.error ?? "The demo wallet is not ready right now. Try again in a minute.");
    } catch {
      setMsg("We could not reach the server. Check your connection and try again.");
    }
    setBusy(null);
  };

  if (step === "closed")
    return (
      <>
        <button onClick={() => setStep("open")} className="font-display mt-3 w-full rounded-full py-3 text-[15px] text-gold ring-1 ring-gold/60 transition hover:bg-gold/10">
          RUN YOUR BAG
        </button>
        <button onClick={tryDemo} disabled={busy !== null} className="mt-2 w-full text-center text-[13px] text-paper/60 underline decoration-white/20 underline-offset-4 hover:text-paper disabled:opacity-50">
          {busy === "demo" ? "Loading a real wallet’s yesterday…" : "No wallet? Try a real wallet’s yesterday"}
        </button>
        {msg && <p className="mt-1 text-center text-[12px] text-sell">{msg}</p>}
      </>
    );

  if (step === "practice")
    return (
      <div className="mt-4 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
        <div className="text-[15px] font-semibold">Start a practice bag</div>
        <p className="mt-1 text-[13px] text-paper/65">{msg ?? "$100 of pretend money in a token trending now, run through its real yesterday. Nothing is bought."}</p>
        {!choices && !msg?.startsWith("We could not") && <div className="mt-3 text-[13px] text-paper/50">Loading what is trending…</div>}
        {choices && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {choices.map((c) => (
              <button key={c.token} onClick={() => startPractice(c)} disabled={busy !== null} className="flex items-baseline justify-between rounded-xl bg-white/5 px-3 py-2.5 text-left ring-1 ring-white/10 transition hover:ring-gold/60 disabled:opacity-50">
                <span className="truncate text-[14px] font-semibold">{busy === c.token ? "Building…" : c.symbol}</span>
                <span className={`ml-2 shrink-0 text-[12px] ${c.h24 >= 0 ? "text-buy" : "text-sell"}`}>
                  {c.h24 >= 0 ? "+" : ""}
                  {Math.abs(c.h24) >= 100 ? Math.round(c.h24) : c.h24}%
                </span>
              </button>
            ))}
          </div>
        )}
        {choices && msg && <p className="mt-2 text-[12px] text-paper/50">Trending on Solana now, from CoinGecko. 24h change shown.</p>}
      </div>
    );

  return (
    <div className="mt-4 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
      <div className="text-[15px] font-semibold">Run your bag</div>
      <p className="mt-1 text-[13px] text-paper/65">The bag you hold now, run through yesterday on real prices. Then make today’s call.</p>
      <div className="mt-3 grid gap-2">
        {wallets.length > 0
          ? wallets.map((w) => (
              <button key={w} onClick={() => connect(w)} disabled={busy !== null} className={`font-display rounded-full py-3 text-[14px] text-ink disabled:opacity-50 ${w === "phantom" ? "bg-[#ab9ff2]" : "bg-[#fc7227]"}`}>
                {busy === "bag" ? "Reading your bag…" : `Connect ${LITE_LABEL[w]}`}
              </button>
            ))
          : phone &&
            (["phantom", "solflare"] as LiteWallet[]).map((w) => (
              <button key={w} onClick={() => openInWalletLite(w, "/?bag=1")} className={`font-display rounded-full py-3 text-[14px] text-ink ${w === "phantom" ? "bg-[#ab9ff2]" : "bg-[#fc7227]"}`}>
                Connect {LITE_LABEL[w]}
              </button>
            ))}
        <div className="flex gap-2">
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runBag(addr.trim())}
            placeholder={wallets.length || phone ? "or paste a wallet address" : "Paste a Solana wallet address"}
            spellCheck={false}
            className="min-w-0 flex-1 rounded-full bg-white/5 px-4 py-2.5 text-[14px] ring-1 ring-white/15 outline-none placeholder:text-paper/35 focus:ring-gold/60"
          />
          <button onClick={() => runBag(addr.trim())} disabled={busy !== null || !addr.trim()} className="shrink-0 rounded-full bg-paper px-4 text-[14px] font-bold text-ink disabled:opacity-40">
            {busy === "bag" && !wallets.length ? "Reading…" : "Go"}
          </button>
        </div>
        {msg && <p className="text-[12px] text-sell">{msg}</p>}
        <button onClick={() => openPractice(null, null)} className="mt-1 text-[13px] text-paper/60 underline decoration-white/20 underline-offset-4 hover:text-paper">
          No wallet yet? Practice with $100 of pretend money
        </button>
      </div>
    </div>
  );
}
