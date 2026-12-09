"use client";

import { CoinGeckoBadge } from "./CoinGecko";
import { PerformanceMonitor, Preload } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyLane, bagUsd, priceBefore, replayTrades } from "@/pack/build";
import type { Bag, HintKind, Lane, RunPack } from "@/pack/types";
import * as THREE from "three";
import { Sound } from "./audio";
import { Mission, Title } from "./Screens";
import { Finish } from "./Finish";
import { clock, HINT_ORDER, LANE_NAME, pct, POWERUPS, usd } from "./format";
import { laneName, steer, swipeDir } from "./lanes";
import { realT, RUN_SECONDS } from "./run";
import { COURSE, type Mode, type Timeline } from "./run";
import { createRuntime, endTeach, firePowerup, nextGate, powerWindow, recordLane, spareCharges, type Runtime, type Status } from "./runtime";
import { preloadModels } from "./Models";
import type { LeakKind } from "@/pack/verdict";
import type { Pending } from "./pending";
import World from "./World";

if (typeof window !== "undefined") preloadModels();

const AfterRun = dynamic(() => import("./AfterRunWithAccount"), { ssr: false, loading: () => <div className="h-24" /> });

export type RunResult = {
  packId: string;
  lanes: Lane[];
  mode: Mode;
  timeline: Timeline;
  hits: number;
  coinUsd: number;
  caught: boolean;
  caughtAt: number | null;
  finalUsd: number;
  coins: number;
  powerupsUsed: number;
};

export default function Game({
  packId,
  own = false,
  mode = "daily",
  onResult,
  resume = null,
  train = null,
}: {
  packId?: string;
  own?: boolean;
  mode?: Mode;
  onResult?: (r: RunResult, pack: RunPack) => void;
  resume?: Pending | null;
  train?: LeakKind | null;
}) {
  const [pack, setPack] = useState<RunPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("brief");
  // every run starts with one charge of each power up; no picker
  const picked: HintKind[] = HINT_ORDER;
  const [stage, setStage] = useState<"title" | "mission">(own || resume || train ? "mission" : "title");
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [scoreId, setScoreId] = useState<string | null>(null);
  // adaptive quality: phones that cannot hold the frame rate get a lower resolution and lighter effects
  // phones get a fixed resolution: resizing the canvas mid run reads as a jolt
  const [phone] = useState(() => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const slow = useRef(0);
  // the run can start only once the city is loaded and its shaders compiled, or the first seconds stutter
  const [worldReady, setWorldReady] = useState(false);
  const markReady = useCallback(() => setWorldReady(true), []);
  const [dpr, setDpr] = useState(() => (typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 1 : 1.5));
  const [lite, setLite] = useState(false);
  const statusRef = useRef<Status>("brief");
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  // ?fps=1 shows a frame rate counter, for checking real phones
  const showFps = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("fps");
  const rt = useRef<Runtime | null>(null);
  const sound = useMemo(() => (typeof window === "undefined" ? null : new Sound()), []);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        let id = packId;
        if (!id) {
          const idx = await fetch("/api/daily").then((r) => (r.ok ? r.json() : Promise.reject(new Error("no daily wallet"))));
          id = idx.daily as string;
        }
        const p: RunPack = await fetch(`/api/pack/${id}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("pack not found"))));
        if (dead) return;
        rt.current = createRuntime(p, picked, sound!, mode);
        setPack(p);
        if (resume && resume.packId === p.id) {
          // back from Google or email sign in: straight to the finish of the run they just played
          setResult(resume.result);
          setScoreId(resume.scoreId);
          setStatus("finished");
        }
      } catch (e) {
        if (!dead) setError((e as Error).message);
      }
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packId, sound]);

  useEffect(() => () => sound?.stop(), [sound]);

  const start = useCallback(() => {
    if (!pack || !sound) return;
    sound.start();
    sound.pauseMusic(false);
    // a device that struggled last run starts this one lighter, before anything moves
    if (slow.current) {
      setLite(true);
      if (!phone) setDpr(slow.current === 2 ? 0.75 : 1.1);
    }
    rt.current = createRuntime(pack, picked, sound, mode);
    rt.current.status = "intro";
    setResult(null);
    setScoreId(null);
    setStatus("intro");
    setRunId((n) => n + 1);
  }, [pack, picked, sound, mode, phone]);

  const onStatus = useCallback(
    (s: Status) => {
      setStatus(s);
      const r = rt.current;
      if (!r || (s !== "caught" && s !== "finished")) return;
      const res: RunResult = {
        packId: r.pack.id,
        lanes: r.step.lanes(),
        mode: r.mode,
        timeline: r.timeline.slice(),
        hits: r.frame.hits,
        coinUsd: Math.round(r.frame.coinUsd * 100) / 100,
        caught: s === "caught",
        caughtAt: r.step.caughtAt(),
        finalUsd: Math.round(r.frame.usd * 100) / 100,
        coins: r.coinsCollected,
        powerupsUsed: r.powerupsUsed,
      };
      setTimeout(() => {
        sound?.pauseMusic(true);
        setResult(res);
        onResult?.(res, r.pack);
      }, s === "caught" ? 1700 : 2200);
    },
    [onResult, sound],
  );

  useControls(rt, status);

  if (error)
    return (
      <div className="fixed inset-0 grid place-items-center p-8 text-center">
        <div>
          <p className="font-display text-2xl">The run could not load.</p>
          <p className="mt-3 text-paper/60">Today&apos;s wallet is not ready yet. Try again in a minute.</p>
        </div>
      </div>
    );

  return (
    <main className="fixed inset-0 touch-none select-none overflow-hidden bg-ink">
      {pack && (
        <Canvas
          key={pack.id}
          frameloop="always"
          dpr={dpr}
          camera={{ fov: 62, near: 0.1, far: 400, position: [0, 3, 8] }}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          className="!absolute inset-0"
        >
          <Suspense fallback={null}>
            <PerformanceMonitor
              onDecline={() => {
                // never swap effects or resize mid run (it shows as a jolt): apply it from the next run
                slow.current = Math.max(slow.current, 1);
              }}
              onIncline={() => {}}
              flipflops={3}
              onFallback={() => {
                slow.current = 2;
              }}
            >
              <World rt={rt} onStatus={onStatus} lite={lite} />
              {/* compile every shader during loading (hidden gates and effects too), so nothing stalls once the run starts */}
              <Preload all />
              <WarmUp active={status === "brief"} onReady={markReady} />
            </PerformanceMonitor>
          </Suspense>
        </Canvas>
      )}

      {!pack && (
        <div className="absolute inset-0 grid place-items-center">
          <p className="font-display animate-pulse text-paper/70">Loading today&apos;s wallet…</p>
        </div>
      )}

      {pack && status === "brief" && stage === "title" && (
        <Title
          onStart={() => {
            sound?.start();
            sound?.sting();
            setStage("mission");
          }}
        />
      )}
      {pack && status === "brief" && stage === "mission" && <Mission pack={pack} onRun={start} own={own} mode={mode} train={train} ready={worldReady} />}
      {/* a short fade from black hides the world resetting to the start of the real day */}
      {status === "intro" && <div key={runId} className="fade-out pointer-events-none absolute inset-0 z-30 bg-ink" />}
      {pack && (status === "intro" || status === "running" || ((status === "caught" || status === "finished") && !result)) && (
        <Hud rt={rt} key={runId} />
      )}
      {pack && result && (
        <Finish pack={pack} result={result} onAgain={start} scoreId={scoreId} startRevealed={!!resume} own={own} train={train} cta={<AfterRun key={runId} pack={pack} result={result} own={own} onScore={setScoreId} restored={resume && resume.scoreId === scoreId ? resume : null} />} />
      )}

      <button
        className="pointer-events-auto absolute bottom-2 left-3 z-30 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] text-paper/60 hover:text-paper"
        onClick={() => {
          setMuted((m) => !m);
          sound?.setMuted(!muted);
        }}
        aria-label={muted ? "Sound on" : "Sound off"}
      >
        {muted ? "🔇 sound off" : "🔊 sound on"}
      </button>
      {showFps && <FpsMeter dpr={dpr} lite={lite} />}
      <CoinGeckoBadge className="absolute right-3 bottom-2 z-30 bg-ink/80" />
    </main>
  );
}

// ---------------- input ----------------

function useControls(rt: React.MutableRefObject<Runtime | null>, status: Status) {
  useEffect(() => {
    const live = () => rt.current?.status === "running" || rt.current?.status === "intro";
    const go = (dir: -1 | 1) => {
      const r = rt.current;
      if (!r || !live()) return;
      const before = r.lane.lane;
      r.lane = steer(r.lane, dir, performance.now());
      if (r.lane.lane !== before) {
        if (r.status === "running") recordLane(r, r.lane.lane);
        r.sound.whoosh();
      }
    };
    const power = (k: number) => {
      const r = rt.current;
      if (!r || r.status !== "running") return;
      const kind = r.picked[k];
      if (kind) firePowerup(r, kind);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") go(-1);
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") go(1);
      else if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") power(Number(e.key) - 1);
    };
    let sx = 0,
      sy = 0,
      st = 0;
    const onStart = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      st = performance.now();
    };
    const onMove = (e: TouchEvent) => {
      // react mid swipe, not on release: feels instant
      if (!st) return;
      const t = e.touches[0];
      const d = swipeDir(t.clientX - sx, t.clientY - sy, 26);
      if (d) {
        go(d);
        st = 0;
      }
    };
    const onEnd = () => {
      st = 0;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [rt, status]);
}

// ---------------- HUD ----------------

type Snap = {
  status: Status;
  tau: number;
  usd: number;
  theirs: number;
  gap: number;
  realNow: number;
  gi: number;
  gateIn: number;
  pw: number;
  charges: Record<HintKind, number>;
  revealed: HintKind[];
  hintGate: number;
  lastEvent: Runtime["events"][number] | null;
  coins: number;
  spare: number;
  teach: Runtime["teach"];
  coinFx: Runtime["coinFx"];
};

function useSnap(rt: React.MutableRefObject<Runtime | null>): Snap | null {
  const [snap, setSnap] = useState<Snap | null>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 120) return;
      last = t;
      const r = rt.current;
      if (!r) return;
      const gi = nextGate(r);
      const pw = powerWindow(r);
      const realNow = realT(r.pack, r.tau);
      // the hint card stays up from the power window until shortly after its gate
      const hintGate = pw >= 0 ? pw : gi > 0 && r.tau - r.gateTaus[gi - 1] < 1.4 ? gi - 1 : gi < 0 && r.gateTaus.length && r.tau - r.gateTaus[r.gateTaus.length - 1] < 1.4 ? r.gateTaus.length - 1 : -1;
      setSnap({
        status: r.status,
        tau: r.tau,
        usd: r.frame.usd,
        theirs: theirBagAt(r.pack, realNow),
        gap: r.frame.gap,
        realNow,
        gi,
        gateIn: gi >= 0 ? r.gateTaus[gi] - r.tau : Infinity,
        pw,
        charges: { ...r.charges },
        revealed: hintGate >= 0 ? (r.revealed.get(hintGate) ?? []) : [],
        hintGate,
        lastEvent: r.events[r.events.length - 1] ?? null,
        coins: r.frame.coins,
        spare: spareCharges(r),
        teach: r.teach,
        coinFx: { ...r.coinFx },
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rt]);
  return snap;
}

/** The first coin tooltip shows once per device. */
let coinTipShown: boolean | null = null;
function firstCoinSeen() {
  if (coinTipShown === null) {
    try {
      coinTipShown = !!localStorage.getItem("bagrunner.coinTip");
      if (!coinTipShown) setTimeout(() => localStorage.setItem("bagrunner.coinTip", "1"), 3500);
    } catch {
      coinTipShown = true;
    }
  }
  return coinTipShown;
}

/** Their real bag at a moment: their actual trades up to then, valued at the price then. */
function theirBagAt(p: RunPack, t: number) {
  return bagUsd(replayTrades({ tokens: p.bag.tokens, cash: p.bag.cash }, p.ghost.trades.filter((x) => x.t <= t)), priceBefore(p.prices, t));
}

/** What a gate choice was worth in dollars by the next decision: against holding when right, against the best lane when wrong. */
function gateDollars(p: RunPack, lanes: Lane[], i: number) {
  let bag: Bag = { tokens: p.bag.tokens, cash: p.bag.cash };
  for (let k = 0; k < i; k++) bag = applyLane(bag, lanes[k] ?? 0, p.gates[k].price, p.pool.reserveUsd, p.rules);
  const g = p.gates[i];
  const val = (l: Lane) => bagUsd(applyLane(bag, l, g.price, p.pool.reserveUsd, p.rules), g.next.price);
  const mine = val(lanes[i] ?? 0);
  return { vsHold: mine - val(0), vsBest: mine - val(g.best) };
}

function Hud({ rt }: { rt: React.MutableRefObject<Runtime | null> }) {
  const s = useSnap(rt);
  const r = rt.current;
  if (!s || !r) return null;
  const p = r.pack;
  const change = p.bag.startUsd > 0 ? Math.round((s.usd / p.bag.startUsd - 1) * 1000) / 10 : 0;
  const dumpClose = s.gap < 10;
  const ev = s.lastEvent && s.tau - s.lastEvent.at < 2.2 ? s.lastEvent : null;
  const money = ev ? gateDollars(p, r.step.lanes(), ev.i) : null;
  const ahead = s.usd - s.theirs;
  const share = s.usd + s.theirs > 0 ? s.usd / (s.usd + s.theirs) : 0.5;
  const hintGate = s.hintGate >= 0 ? p.gates[s.hintGate] : null;
  const toCharge = s.coins % COURSE.coinsPerCharge;
  const teaching = s.teach === "active";
  const showTip = s.status === "intro" || (s.status === "running" && s.tau < 5 && s.gateIn > 3);

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* the Dump closing in: the screen edges glow red */}
      <div className="absolute inset-0 transition-shadow duration-300" style={{ boxShadow: `inset 0 0 ${60 + Math.max(0, 1 - s.gap / 18) * 120}px ${Math.max(0, 1 - s.gap / 18) * 12}px rgba(255,52,24,${Math.max(0, 1 - s.gap / 18) * 0.38})` }} />
      {/* a quick green or red flash on each call */}
      {ev && s.tau - ev.at < 0.5 && <div key={ev.i} className={`flash absolute inset-0 ${ev.right ? "bg-buy/25" : "bg-sell/30"}`} />}
      {/* coin pickups: real gains while the price rose */}
      {s.status === "running" && s.tau - s.coinFx.at < 0.9 && s.coinFx.usd > 0 && (
        <div key={s.coinFx.n} className="float rise absolute top-[66px] left-4 text-[13px] font-semibold text-gold sm:top-[96px] sm:left-6 sm:text-[15px]">+{usd(s.coinFx.usd)} coins</div>
      )}
      {s.coinFx.n === 1 && s.tau - s.coinFx.at < 3.5 && !firstCoinSeen() && (
        <div className="float rise absolute right-3 bottom-[330px] w-[220px] rounded-2xl bg-ink/85 px-3 py-2 text-right text-[12px] font-semibold sm:right-5 sm:bottom-[360px]">
          Coins are real gains while the price rises. 10 coins refill a used hint.
        </div>
      )}
      {/* top left: your bag */}
      <div className="float absolute top-3 left-4 sm:top-5 sm:left-6">
        <div className="text-[12px] font-semibold text-paper/75">Your bag</div>
        <div className="wide text-[28px] leading-none text-gold sm:text-[40px]">{usd(s.usd)}</div>
        <div className={`mt-1 text-[13px] font-semibold ${change >= 0 ? "text-buy" : "text-sell"}`}>{pct(change)} today</div>
      </div>

      {/* top centre: you against them, live, and the moment count */}
      <div className="float absolute top-[86px] left-1/2 w-[min(70vw,340px)] -translate-x-1/2 text-center sm:top-5 sm:w-[min(40vw,340px)]">
        <div className={`text-[12px] font-bold tracking-wide sm:text-[13px] ${ahead >= 0 ? "text-buy" : "text-sell"}`}>
          {Math.abs(ahead) < 1 ? "EVEN WITH THEM" : `${ahead >= 0 ? "YOU'RE AHEAD" : "THEY'RE AHEAD"} · ${usd(Math.abs(ahead))}`}
        </div>
        <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-gold transition-all duration-300" style={{ width: `${share * 100}%` }} />
          <div className="h-full flex-1 bg-paper/40" />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-paper/70 sm:text-[12px]">
          <span>you</span>
          <span>{s.gi >= 0 ? `Moment ${s.gi + 1}/${p.gates.length}` : `${p.gates.length}/${p.gates.length} done`} · {clock(s.realNow)}</span>
          <span>them</span>
        </div>
      </div>

      {/* top right: the Dump */}
      <div className="float absolute top-3 right-4 text-right sm:top-5 sm:right-6">
        <div className="flex items-center justify-end gap-1.5 text-[12px] font-semibold text-dump">
          <span className={`inline-block h-2.5 w-2.5 rounded-full bg-dump ${dumpClose ? "animate-ping" : ""}`} />
          The Dump
        </div>
        <div className={`font-display text-[28px] leading-none sm:text-[40px] ${dumpClose ? "text-dump" : ""}`}>{Math.max(0, s.gap).toFixed(0)}m</div>
        {r.mode === "trenches" && <div className="mt-1 text-[12px] font-semibold text-dump">Trenches</div>}
      </div>

      {/* one compact hint card, top centre, fades after its gate */}
      {hintGate && s.revealed.length > 0 && (
        <div className="absolute top-[150px] left-1/2 w-[min(88vw,380px)] -translate-x-1/2 sm:top-[108px]">
          <div className="rise rounded-2xl bg-ink/[0.88] px-4 py-2.5 ring-1 ring-white/15">
            {s.revealed.map((k) => (
              <div key={k} className="flex items-baseline gap-2 py-0.5">
                <span className="text-base">{POWERUPS[k].icon}</span>
                <span className="text-[14px] font-semibold leading-snug sm:text-[15px]">{hintGate.hints[k].headline}</span>
              </div>
            ))}
            <div className="mt-1 text-[11px] text-paper/55">
              Real data up to {clock(Math.max(...s.revealed.map((k) => hintGate.hints[k].inputsUntil)))} · a hint, not the answer
            </div>
          </div>
        </div>
      )}

      {/* centre: only the right or wrong callout */}
      {ev && money && (
        <div className="absolute top-[38%] left-1/2 w-max -translate-x-1/2 text-center">
          <div className={`pop font-display float text-[26px] sm:text-[40px] ${ev.right ? "text-buy" : "text-sell"}`}>
            {ev.right ? "RIGHT CALL" : "WRONG CALL"} · {ev.right ? (Math.abs(money.vsHold) < 1 ? "safe" : `${money.vsHold >= 0 ? "+" : "-"}${usd(Math.abs(money.vsHold))}`) : `-${usd(Math.abs(money.vsBest))}`}
          </div>
          {!ev.right && <div className="pop float mt-1 text-[13px] font-bold text-dump sm:text-[15px]">THE DUMP IS CLOSING IN</div>}
        </div>
      )}

      {/* heads up: a moment is close and a hint is ready */}
      {s.status === "running" && !teaching && s.gateIn < 9 && s.gateIn > 0.6 && s.revealed.length === 0 && r.picked.some((k) => (s.charges[k] ?? 0) > 0) && (
        <div className="absolute right-3 bottom-[262px] w-max rounded-full bg-gold px-3 py-1.5 text-[12px] font-bold text-ink shadow-lg sm:right-5 sm:bottom-[296px] sm:text-[13px]">
          {s.pw >= 0 ? "Moment ahead · tap a hint ↓" : `Moment in ${Math.ceil(s.gateIn)}s · hints ready ↓`}
        </div>
      )}

      {/* right edge: the power up stack, with a coin ring that fills toward the next charge */}
      <div className="absolute right-3 bottom-14 flex flex-col items-end gap-2 sm:right-5 sm:bottom-16">
        <div className="float mb-1 flex items-center gap-2">
          <span className="text-right text-[11px] leading-tight text-paper/70">
            {s.coins} coin{s.coins === 1 ? "" : "s"}
            <br />
            <span className="text-gold">{toCharge}/{COURSE.coinsPerCharge}</span>
          </span>
          <svg viewBox="0 0 36 36" className="h-9 w-9">
            <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />
            <circle
              cx="18"
              cy="18"
              r="15"
              fill="none"
              stroke="#ffc83d"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${(toCharge / COURSE.coinsPerCharge) * 94.2} 94.2`}
              transform="rotate(-90 18 18)"
            />
            <circle cx="18" cy="18" r="6" fill="#ffc83d" />
          </svg>
        </div>
        {r.picked.map((k, idx) => {
          const n = s.charges[k] ?? 0;
          const can = s.status === "running" && s.pw >= 0 && n > 0 && !s.revealed.includes(k);
          return (
            <button
              key={k}
              className={`pointer-events-auto flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-3 transition ${
                can ? "bg-gold/20 ring-2 ring-gold" : "bg-ink/70 opacity-60 ring-1 ring-white/15"
              } ${can ? "animate-[pulse_1.6s_ease-in-out_infinite]" : ""} ${teaching ? "z-50 opacity-100 ring-2 ring-gold" : ""}`}
              onClick={() => {
                if (!r) return;
                firePowerup(r, k);
                endTeach(r);
              }}
              disabled={!can && !teaching}
              aria-label={`${POWERUPS[k].name}, key ${idx + 1}`}
            >
              <span className="hidden text-[12px] font-semibold sm:inline">{POWERUPS[k].name}</span>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-ink/60 text-lg">{POWERUPS[k].icon}</span>
              <span className="font-display grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[11px] text-ink">{n}</span>
            </button>
          );
        })}
      </div>

      {/* first run only: the first gate teaches power ups */}
      {teaching && (
        <button className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-ink/65 p-6" onClick={() => r && endTeach(r)}>
          <div className="rise max-w-sm rounded-3xl bg-ink/90 p-6 text-center ring-1 ring-gold/50">
            <p className="text-[17px] font-semibold leading-snug">Power ups read real CoinGecko data from before this moment.</p>
            <p className="mt-2 text-[14px] text-paper/70">Tap one on the right for a hint, or tap here to keep running.</p>
          </div>
        </button>
      )}

      {showTip && (
        <div className="float absolute top-[46%] left-1/2 w-max -translate-x-1/2 text-center">
          {s.status === "intro" && <div className="rise font-display text-4xl sm:text-6xl">RUN.</div>}
          <div className="rise mt-2 text-[16px] font-semibold sm:text-[20px]">Swipe or ← → to dodge and pick lanes</div>
        </div>
      )}
    </div>
  );
}

export { RUN_SECONDS };

function FpsMeter({ dpr, lite }: { dpr: number; lite: boolean }) {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let n = 0;
    let raf = 0;
    let t0 = performance.now();
    const f = (t: number) => {
      n++;
      if (t - t0 >= 1000) {
        setFps(Math.round((n * 1000) / (t - t0)));
        n = 0;
        t0 = t;
      }
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="pointer-events-none absolute top-24 right-3 z-40 rounded bg-ink/90 px-2 py-1 font-mono text-[11px] text-buy">
      {fps} fps · dpr {dpr.toFixed(2)}{lite ? " · lite" : ""}
    </div>
  );
}

/** While the dossier is up, the city behind it only needs a slow drift: render on request at a low rate. */

/**
 * Compile every material again once the reflection lighting is in place, with hidden things (gates, damage,
 * coins, hint effects) made visible for the pass. Without it the phone compiles them the moment the run
 * starts, and the game freezes for a third of a second.
 */
function WarmUp({ active, onReady }: { active: boolean; onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (!active) return; // only on the title and mission screens, never during a run
    const pass = () => {
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          hidden.push(o);
          o.visible = true;
        }
      });
      // compile for both outputs: the effects layer (an off screen target) and the screen
      const prev = gl.getRenderTarget();
      const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      gl.setRenderTarget(target);
      const a = gl.compileAsync(scene, camera);
      gl.setRenderTarget(prev);
      const b = gl.compileAsync(scene, camera);
      for (const o of hidden) o.visible = false;
      return Promise.all([a, b]).catch(() => {}).finally(() => target.dispose());
    };
    let gone = false;
    const ids = [
      setTimeout(() => void pass().then(() => !gone && onReady()), 300),
      setTimeout(pass, 1500),
    ];
    return () => {
      gone = true;
      ids.forEach(clearTimeout);
    };
  }, [gl, scene, camera, active, onReady]);
  return null;
}
