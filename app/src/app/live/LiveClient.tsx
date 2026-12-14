"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Header } from "@/app/me/MeClient";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { EdgeLine } from "@/game/Edge";
import { clock, HINT_ORDER, LANE_CLASS, LANE_NAME, pct, POWERUPS, usd } from "@/game/format";
import { MOMENT_LABEL, MOMENT_TITLE } from "@/pack/moments";
import { crowdRight, LIVE_GRADE_MIN, LIVE_THRESHOLD_PCT, type LiveCall, type LiveRecord, type LiveSummary } from "@/pack/live";
import type { Lane } from "@/pack/types";
import { deviceId } from "@/wallet/lite";

type Data = { now: number; current: LiveCall | null; previous: LiveCall | null; history: { graded: number; recent: LiveSummary[] }; me: LiveRecord | null; error?: string };

const DID: Record<Lane, string> = { [-1]: "sell", 0: "hold", 1: "buy more" };

/** A meme coin's price can be a tiny fraction of a cent, so small prices keep three significant figures. */
const price = (x: number) => (x >= 1 || x <= 0 ? usd(x) : `$${x.toFixed(Math.min(14, Math.max(2, 2 - Math.floor(Math.log10(x)))))}`);

function left(sec: number) {
  if (sec <= 0) return "closed";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** The two hours before the moment, on a log scale, with the scale taken from what is shown only. */
function PathChart({ c }: { c: LiveCall }) {
  const W = 640;
  const H = 180;
  const pts = useMemo(() => c.path.close.map((p, i) => [c.path.t0 + i * 60, p] as const).filter(([t, p]) => p > 0 && t < c.t), [c]);
  if (pts.length < 2) return null;
  const lo = Math.log(Math.min(...pts.map((p) => p[1]))) - 0.02;
  const hi = Math.log(Math.max(...pts.map((p) => p[1]))) + 0.02;
  const t0 = pts[0][0];
  const X = (t: number) => ((t - t0) / Math.max(1, c.t - t0)) * (W - 8);
  const Y = (p: number) => 10 + (1 - (Math.log(p) - lo) / Math.max(1e-9, hi - lo)) * (H - 30);
  const d = pts.map(([t, p], i) => `${i ? "L" : "M"}${X(t).toFixed(1)},${Y(p).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="The real price over the two hours before this moment">
      <path d={d} fill="none" stroke="#ffc83d" strokeWidth={2} strokeLinejoin="round" />
      <text x={4} y={H - 4} fontSize={11} fill="rgba(243,239,255,0.45)">
        {clock(t0)}
      </text>
      <text x={W - 4} y={H - 4} fontSize={11} textAnchor="end" fill="rgba(243,239,255,0.45)">
        now · {clock(c.t)}
      </text>
    </svg>
  );
}

export default function LiveClient() {
  const [key, setKey] = useState<string | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [mine, setMine] = useState<Record<string, Lane>>({});
  const [err, setErr] = useState<string | null>(null);
  const [wall, setWall] = useState(0);
  const [skew, setSkew] = useState(0);
  const [origin, setOrigin] = useState("");

  const load = useCallback((k: string) => {
    fetch(`/api/live?key=${encodeURIComponent(k)}`)
      .then((r) => r.json() as Promise<Data>)
      .then((d) => {
        setData(d);
        setSkew(d.now - Math.floor(Date.now() / 1000));
        const own: Record<string, Lane> = {};
        for (const r of d.me?.recent ?? []) own[r.id] = r.lane;
        setMine(own);
      })
      .catch(() => setData({ error: "We could not reach the server. Check your connection and try again." } as Data));
  }, []);

  useEffect(() => {
    const k = deviceId();
    // the device id only exists in the browser, so the key is read after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKey(k);
    setOrigin(window.location.origin);
    setWall(Math.floor(Date.now() / 1000));
    load(k);
    const id = setInterval(() => setWall(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, [load]);

  const now = wall + skew;
  const c = data?.current ?? null;
  const p = data?.previous ?? null;
  const open = c && now < c.cutoff;

  // when the open call closes while the page is up, fetch the next one
  const cutoff = c?.cutoff ?? null;
  useEffect(() => {
    if (!key || cutoff === null) return;
    const ms = Math.max(3000, (cutoff - Math.floor(Date.now() / 1000) - skew + 3) * 1000);
    const id = setTimeout(() => load(key), ms);
    return () => clearTimeout(id);
  }, [key, cutoff, skew, load]);

  const take = async (lane: Lane) => {
    if (!c || !key) return;
    setErr(null);
    const r = await fetch("/api/live", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, id: c.id, lane }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr(j.error ?? "That call did not go through. Try again.");
      return;
    }
    setMine((m) => ({ ...m, [c.id]: lane }));
    setData((d) => (d ? { ...d, current: j.call, me: j.me } : d));
  };

  const myCall = c ? mine[c.id] : undefined;
  const signals = c ? HINT_ORDER.map((k) => c.hints[k]).filter((h) => h && h.lean !== null && h.strength >= 0.2).sort((a, b) => b.strength - a.strength).slice(0, 3) : [];

  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Header />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[12px] font-bold uppercase tracking-wider text-gold">Live call</div>
          <CoinGeckoBadge />
        </div>
        <h1 className="mt-2 text-[24px] font-semibold leading-snug">
          A real moment on a trending Solana pool, right now. Make the call before it closes. The next {LIVE_GRADE_MIN} minutes of real price grade it.
        </h1>
        <p className="mt-2 text-[14px] text-paper/60">
          This is the test that replays can&apos;t fake: nobody, us included, knows the answer yet. Nothing is bought or sold.
        </p>

        {data?.error && <p className="mt-6 text-sell">{data.error}</p>}
        {!data && <p className="mt-6 text-paper/60">Reading the trending pools…</p>}
        {data && !data.error && !c && <p className="mt-6 rounded-2xl bg-white/[0.04] p-4 text-paper/70">No pool has enough trades to read right now. Try again in a few minutes.</p>}

        {c && (
          <section className="mt-6 rounded-3xl bg-[#0a0716] p-5 ring-1 ring-gold/30">
            <div className="flex items-baseline justify-between gap-3">
              <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">
                {c.token.symbol.toUpperCase()} · {c.pool.name}
              </div>
              <div className={`font-display text-[18px] ${open ? "text-paper" : "text-paper/50"}`}>{open ? `closes in ${left(c.cutoff - now)}` : "closed"}</div>
            </div>
            <div className="mt-3 rounded-2xl bg-white/[0.03] p-2 ring-1 ring-white/10">
              <PathChart c={c} />
            </div>
            <div className="mt-1 flex justify-between px-1 text-[12px] text-paper/55">
              <span>Price {price(c.price)}</span>
              <span>Last 15 min {pct(c.movePct)}</span>
            </div>
            <h2 className="mt-4 text-[22px] font-semibold leading-snug">Right now, {MOMENT_LABEL[c.kind]}.</h2>
            {signals.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-[14px] leading-snug text-paper/80">
                {signals.map((h) => (
                  <li key={h.kind}>
                    <span className="mr-1">{POWERUPS[h.kind].icon}</span>
                    {h.headline}
                  </li>
                ))}
              </ul>
            )}
            <EdgeLine kind={c.kind} className="mt-3" lead="On every wallet day on record" />
            <p className="mt-3 text-[13px] text-paper/55">
              You hold this token. Over the {LIVE_GRADE_MIN} minutes after {clock(c.cutoff)}, a fall of {LIVE_THRESHOLD_PCT}% or more makes SELL right, a rise of {LIVE_THRESHOLD_PCT}% or more makes BUY MORE right, anything smaller makes HOLD right.
            </p>
            {open ? (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {([-1, 0, 1] as Lane[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => void take(l)}
                    className={`font-display rounded-2xl py-4 text-[17px] ring-1 transition active:scale-[0.97] ${myCall === l ? "ring-2 ring-gold" : ""} ${l === -1 ? "bg-sell/15 text-sell ring-sell/40" : l === 1 ? "bg-buy/15 text-buy ring-buy/40" : "bg-white/[0.06] text-paper ring-white/20"}`}
                  >
                    {LANE_NAME[l]}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-[14px] text-paper/70">Calls on this moment are closed. Loading the next one…</p>
            )}
            {err && <p className="mt-3 text-[14px] text-sell">{err}</p>}
            {myCall !== undefined && (
              <p className="mt-3 text-[14px] text-paper/75">
                Your call: <span className={`font-semibold ${LANE_CLASS[myCall]}`}>{LANE_NAME[myCall]}</span>. Graded at {clock(c.end)}. {open ? "You can change it until it closes." : ""}{" "}
                {c.tally[0] + c.tally[1] + c.tally[2] > 1 && (
                  <span className="text-paper/55">
                    Calls so far: {c.tally[0]} sell, {c.tally[1]} hold, {c.tally[2]} buy more.
                  </span>
                )}
              </p>
            )}
          </section>
        )}

        {p && <Previous c={p} mine={mine[p.id]} />}

        {data?.me && data.me.calls > 0 && (
          <section className="mt-6 rounded-3xl bg-white/[0.03] p-5 ring-1 ring-white/10">
            <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-paper/60">Your live record</div>
            <p className="mt-2 text-[20px] font-semibold">
              {data.me.graded ? `Right ${data.me.right} of ${data.me.graded} live calls (${data.me.accuracy}%)` : "No live call graded yet"}
              {data.me.pending > 0 && <span className="text-paper/55"> · {data.me.pending} waiting on the price</span>}
            </p>
            <p className="mt-1 text-[13px] text-paper/55">
              Your replay record is on <Link href="/me" className="underline">your profile</Link>. If training works, the live number follows it.
            </p>
          </section>
        )}

        {data && data.history.recent.some((s) => s.best !== null) && (
          <section className="mt-6">
            <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-paper/60">Recent live calls · {data.history.graded} graded so far</div>
            <ul className="mt-2 divide-y divide-white/10 text-[14px]">
              {data.history.recent
                .filter((s) => s.best !== null)
                .slice(0, 8)
                .map((s) => (
                  <li key={s.id} className="flex items-baseline justify-between gap-3 py-2">
                    <span>
                      <span className="text-paper/55">{clock(s.t)}</span> {s.symbol.toUpperCase()} · {MOMENT_TITLE[s.kind]}
                    </span>
                    <span className="whitespace-nowrap">
                      <span className={(s.changePct ?? 0) >= 0 ? "text-buy" : "text-sell"}>{pct(s.changePct ?? 0)}</span> · <span className={LANE_CLASS[s.best as Lane]}>{LANE_NAME[s.best as Lane]}</span>
                      {mine[s.id] !== undefined && <span className={mine[s.id] === s.best ? "text-buy" : "text-sell"}> · you {mine[s.id] === s.best ? "✓" : "✗"}</span>}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        )}

        <section className="mt-8 rounded-2xl bg-white/[0.03] p-4 text-[13px] leading-snug text-paper/60 ring-1 ring-white/10">
          Make this call from your Solana wallet: it is also a Blink.{" "}
          <a
            href={`https://dial.to/?action=${encodeURIComponent(`solana-action:${origin}/api/actions/daily?live=1`)}`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-gold underline underline-offset-2"
          >
            Open it as a Blink
          </a>
          . Your call is signed as a memo; nothing else moves.
        </section>
        <p className="mt-6 text-[12px] text-paper/45">Signals read only trades, candles, holders and liquidity stamped before the moment. Not financial advice.</p>
      </div>
    </main>
  );
}

function Previous({ c, mine }: { c: LiveCall; mine: Lane | undefined }) {
  const r = c.result;
  const crowd = crowdRight(c);
  return (
    <section className="mt-6 rounded-3xl bg-white/[0.03] p-5 ring-1 ring-white/10">
      <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-paper/60">
        Last call · {c.token.symbol.toUpperCase()} at {clock(c.t)} · {MOMENT_TITLE[c.kind]}
      </div>
      {r ? (
        <>
          <p className="mt-2 text-[18px] font-semibold leading-snug">
            {r.candles ? (
              <>
                The price moved <span className={r.changePct >= 0 ? "text-buy" : "text-sell"}>{pct(r.changePct)}</span> from {clock(c.cutoff)} to {clock(c.end)}, so{" "}
              </>
            ) : (
              <>Nobody traded it from {clock(c.cutoff)} to {clock(c.end)}, so </>
            )}
            <span className={LANE_CLASS[r.best]}>{LANE_NAME[r.best]}</span> was right.
          </p>
          <p className="mt-1 text-[14px] text-paper/65">
            {mine !== undefined ? (mine === r.best ? `You called ${DID[mine]}: right.` : `You called ${DID[mine]}: wrong.`) : "You did not call this one."}
            {crowd && ` ${crowd.right} of ${crowd.n} players got it.`}
          </p>
        </>
      ) : (
        <p className="mt-2 text-[16px] text-paper/75">
          Grading on the real price from {clock(c.cutoff)} to {clock(c.end)}.{mine !== undefined && ` Your call: ${LANE_NAME[mine]}.`}
        </p>
      )}
    </section>
  );
}
