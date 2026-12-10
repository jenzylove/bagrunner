"use client";

// Today: one plain fact about right now for each holding, and your call on it.
// Every call is stamped on Solana when you make it and graded 24 hours later against the real price.
import { useEffect, useState } from "react";
import type { Lane, RunPack } from "@/pack/types";
import { deviceId } from "@/wallet/lite";
import { clock, LANE_CLASS } from "./format";

type TodayFact = { token: string; symbol: string; pool: string; priceUsd: number; line: string; source: string };
type TodayCall = { id: string; token: string; symbol: string; lane: Lane; t: number; price: number; memoTx: string | null; graded: { pct: number; best: Lane; right: boolean } | null };

const LANE_WORD: Record<Lane, string> = { [-1]: "SELL", 0: "HOLD", 1: "BUY MORE" };
const priceText = (p: number) => (p >= 1 ? `$${p.toFixed(2)}` : `$${p.toPrecision(3)}`);

export function TodayCard({ pack }: { pack: RunPack }) {
  const [facts, setFacts] = useState<TodayFact[] | null>(null);
  const [calls, setCalls] = useState<TodayCall[]>([]);
  const [rec, setRec] = useState<{ graded: number; right: number; waiting: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [key] = useState(() => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("key") : null));
  const [owner] = useState(() => (key ? "demo" : deviceId()));
  // on the demo wallet, visitors also see the owner's real calls (made daily since Dec 10 2026)
  const showDemo = !!pack.bagday?.demo && !key;
  const [demo, setDemo] = useState<{ calls: TodayCall[]; record: { graded: number; right: number; waiting: number } } | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/today?pack=${encodeURIComponent(pack.id)}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        if (j.facts) setFacts(j.facts);
        else setMsg(j.error ?? "We could not read today's market right now.");
      })
      .catch(() => live && setMsg("We could not reach the server. Check your connection and try again."));
    fetch(`/api/calls?owner=${owner}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live || !j.calls) return;
        setCalls(j.calls);
        setRec(j.record);
      })
      .catch(() => {});
    if (showDemo)
      fetch("/api/calls?owner=demo")
        .then((r) => r.json())
        .then((j) => live && j.calls && setDemo({ calls: j.calls, record: j.record }))
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [pack.id, owner, showDemo]);

  const call = async (f: TodayFact, lane: Lane) => {
    setBusy(f.token);
    setMsg(null);
    try {
      const r = await fetch("/api/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner, key, packId: pack.id, token: f.token, lane }) });
      const j = await r.json().catch(() => ({}));
      if (j.call) {
        setCalls((cs) => [j.call, ...cs]);
        setRec((x) => (x ? { ...x, waiting: x.waiting + 1 } : { graded: 0, right: 0, waiting: 1 }));
      } else setMsg(j.error ?? "We could not save your call right now. Try again in a minute.");
    } catch {
      setMsg("We could not reach the server. Check your connection and try again.");
    }
    setBusy(null);
  };

  const [now] = useState(() => Date.now() / 1000);
  const openCall = (token: string) => calls.find((c) => c.token === token && !c.graded && now - c.t < 12 * 3600);
  const graded = calls.filter((c) => c.graded).slice(0, 5);

  return (
    <div className="rise rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/15">
      <div className="flex items-baseline justify-between">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-gold">Today{key ? " · demo wallet" : ""}</div>
        {rec && rec.graded > 0 && (
          <div className="text-[13px] font-semibold">
            Your calls: <span className="text-buy">{rec.right}</span> right of {rec.graded}
          </div>
        )}
      </div>
      <p className="mt-1 text-[13px] text-paper/65">One fact about right now for each holding. Make your call: it is stamped on Solana now and graded in 24 hours against the real price.</p>
      {!facts && !msg && <div className="mt-3 text-[13px] text-paper/50">Reading the market…</div>}
      <div className="mt-3 grid gap-3">
        {(facts ?? []).map((f) => {
          const c = openCall(f.token);
          return (
            <div key={f.token} className="rounded-2xl bg-black/25 p-3.5 ring-1 ring-white/10">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-[16px]">{f.symbol}</span>
                <span className="text-[13px] text-paper/60">{priceText(f.priceUsd)} now</span>
              </div>
              <div className="mt-1 text-[14px] leading-snug">{f.line}</div>
              <div className="mt-0.5 text-[11px] text-paper/45">{f.source}</div>
              {c ? (
                <div className="mt-2.5 text-[13px]">
                  You called <span className={LANE_CLASS[c.lane]}>{LANE_WORD[c.lane]}</span> at {priceText(c.price)}. Graded {clock(c.t + 86400).slice(0, 5)} UTC tomorrow.{" "}
                  {c.memoTx && (
                    <a href={`https://solscan.io/tx/${c.memoTx}`} target="_blank" rel="noreferrer" className="text-buy underline">
                      Stamped on Solana
                    </a>
                  )}
                </div>
              ) : (
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {([-1, 0, 1] as Lane[]).map((l) => (
                    <button
                      key={l}
                      onClick={() => call(f, l)}
                      disabled={busy !== null}
                      className={`rounded-full py-2 text-[13px] font-bold ring-1 transition disabled:opacity-40 ${l === -1 ? "text-sell ring-sell/60 hover:bg-sell/10" : l === 1 ? "text-buy ring-buy/60 hover:bg-buy/10" : "text-paper ring-white/30 hover:bg-white/10"}`}
                    >
                      {busy === f.token ? "…" : l === -1 ? "← SELL" : l === 1 ? "BUY MORE →" : "HOLD"}
                    </button>
                  ))}
                </div>
              )}
              {!pack.bagday?.practice && (
                <a href={`https://jup.ag/swap/SOL-${f.token}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[11px] text-paper/45 underline decoration-white/20 underline-offset-2 hover:text-paper">
                  Do it in your wallet on Jupiter
                </a>
              )}
            </div>
          );
        })}
      </div>
      {msg && <p className="mt-2 text-[13px] text-sell">{msg}</p>}
      {demo && demo.calls.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-3">
          <div className="flex items-baseline justify-between text-[12px] font-semibold text-paper/60">
            <span>Real calls on this wallet, made daily by its builder</span>
            <span>
              {demo.record.right} right of {demo.record.graded} graded
            </span>
          </div>
          {demo.calls.slice(0, 6).map((c) => (
            <div key={c.id} className="mt-1 flex justify-between gap-2 text-[13px]">
              <span>
                {clock(c.t).slice(0, 5)} · {c.symbol} · {LANE_WORD[c.lane]}
                {c.memoTx && (
                  <a href={`https://solscan.io/tx/${c.memoTx}`} target="_blank" rel="noreferrer" className="ml-1 text-paper/45 underline">
                    stamp
                  </a>
                )}
              </span>
              <span className={c.graded ? (c.graded.right ? "text-buy" : "text-sell") : "text-paper/45"}>{c.graded ? `${c.graded.pct >= 0 ? "+" : ""}${c.graded.pct}% · ${c.graded.right ? "RIGHT" : "WRONG"}` : "waiting"}</span>
            </div>
          ))}
        </div>
      )}
      {graded.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-3">
          <div className="text-[12px] font-semibold text-paper/60">Graded calls</div>
          {graded.map((c) => (
            <div key={c.id} className="mt-1 flex justify-between gap-2 text-[13px]">
              <span>
                {c.symbol} · {LANE_WORD[c.lane]}
              </span>
              <span className={c.graded!.right ? "text-buy" : "text-sell"}>
                {c.graded!.pct >= 0 ? "+" : ""}
                {c.graded!.pct}% · {c.graded!.right ? "RIGHT CALL" : `WRONG · ${LANE_WORD[c.graded!.best]} was right`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
