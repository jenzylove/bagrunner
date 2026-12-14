"use client";

import { CoinGeckoCredit } from "./CoinGecko";
import { PerformanceMonitor, Preload } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import dynamic from "next/dynamic";
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { applyLane, bagAt, bagUsd, ghostUsdAt } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import * as THREE from "three";
import { Sound } from "./audio";
import { Mission, Title } from "./Screens";
import { Finish } from "./Finish";
import { clock, pct, usd } from "./format";
import { steer, swipeDir } from "./lanes";
import { HIT_STREAK, realT, RUN_SECONDS, type Mode, type Timeline } from "./run";
import { buyHint, createRuntime, nextGate, powerWindow, recordJump, recordLane, type Runtime, type Status } from "./runtime";
import { tierHint, TIER_COST, TIER_NAME, TIERS, type Tier } from "./tiers";
import { preloadModels } from "./Models";
import type { LeakKind } from "@/pack/verdict";
import type { Pending } from "./pending";
import World from "./World";
import { LoadingShell } from "./LoadingShell";
import { ReadDay } from "./ReadDay";
import { canRenderHalfFloat, reportClientError } from "./webgl";

if (typeof window !== "undefined") preloadModels();

const AfterRun = dynamic(() => import("./AfterRunWithAccount"), { ssr: false, loading: () => <div className="h-24" /> });

/** If the 3D scene fails (no GPU, lost context, a driver bug), the player gets the same real day as cards, never an error page. */
class CanvasBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    reportClientError("canvas", e);
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export type RunResult = {
  packId: string;
  lanes: Lane[];
  mode: Mode;
  timeline: Timeline;
  hits: number;
  coinUsd: number;
  caught: boolean;
  caughtAt: number | null;
  /** Game seconds the Dump shook you out and sold the bag to cash. */
  shakes?: number[];
  finalUsd: number;
  coins: number;
  powerupsUsed: number;
  /** Per moment, the strongest hint bought before the call (0 Clue, 1 Peek, 2 Answer) or -1 for a blind call. */
  hints: number[];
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
  const [stage, setStage] = useState<"title" | "mission">(own || resume || train ? "mission" : "title");
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [scoreId, setScoreId] = useState<string | null>(null);
  const [no3d, setNo3d] = useState(false);
  const fail3d = useCallback(() => setNo3d(true), []);
  // adaptive quality: phones that cannot hold the frame rate get a lower resolution and lighter effects
  // phones get a fixed resolution: resizing the canvas mid run reads as a jolt
  const [phone] = useState(() => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const slow = useRef(0);
  // the run can start only once the city is loaded and its shaders compiled, or the first seconds stutter
  const [worldReady, setWorldReady] = useState(false);
  const markReady = useCallback(() => setWorldReady(true), []);
  // the title waits until the city also draws smoothly, so the first thing a player sees never stutters
  const [settled, setSettled] = useState(false);
  const markSettled = useCallback(() => setSettled(true), []);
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
        rt.current = createRuntime(p, sound!, mode);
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

  const stale = useStale();
  const start = useCallback(() => {
    if (!pack || !sound) return;
    // a tab left open across an update runs old code: load the new game before the next run
    if (stale.current) {
      window.location.reload();
      return;
    }
    sound.start();
    sound.pauseMusic(false);
    // a device that struggled last run starts this one lighter, before anything moves
    if (slow.current) {
      setLite(true);
      if (!phone) setDpr(slow.current === 2 ? 0.75 : 1.1);
    }
    rt.current = createRuntime(pack, sound, mode);
    rt.current.status = "intro";
    setPaused(false);
    setResult(null);
    setScoreId(null);
    setStatus("intro");
    setRunId((n) => n + 1);
  }, [pack, sound, mode, phone, stale]);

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
        shakes: r.step.shakes(),
        finalUsd: Math.round(r.frame.usd * 100) / 100,
        coins: r.coinsCollected,
        powerupsUsed: r.powerupsUsed,
        hints: r.step.lanes().map((_, i) => Math.max(-1, ...(r.revealed.get(i) ?? []))),
      };
      setTimeout(() => {
        sound?.pauseMusic(true);
        setResult(res);
        onResult?.(res, r.pack);
      }, s === "caught" ? 1700 : 2200);
    },
    [onResult, sound],
  );

  const togglePause = useCallback(() => {
    const r = rt.current;
    if (!r || r.status !== "running") return;
    r.paused = !r.paused;
    setPaused(r.paused);
    sound?.pauseMusic(r.paused);
  }, [sound, rt, setPaused]);
  // leaving the tab or locking the phone pauses the run
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && rt.current?.status === "running" && !rt.current.paused) togglePause();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [togglePause]);

  useControls(rt, status, togglePause);

  if (error)
    return (
      <div className="fixed inset-0 grid place-items-center p-8 text-center">
        <div>
          <p className="font-display text-2xl">The run could not load.</p>
          <p className="mt-3 text-paper/60">Today&apos;s wallet is not ready yet. Try again in a minute.</p>
        </div>
      </div>
    );

  if (pack && (no3d || mode === "read")) return <ReadDay pack={pack} own={own} train={train} reason={no3d ? "no3d" : "chosen"} resume={resume && resume.packId === pack.id ? resume : null} />;

  return (
    <main className="fixed inset-0 touch-none select-none overflow-hidden bg-ink">
      {pack && (
        <CanvasBoundary onFail={fail3d}>
        <Canvas
          key={pack.id}
          frameloop="always"
          dpr={dpr}
          camera={{ fov: 62, near: 0.1, far: 400, position: [0, 3, 8] }}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              reportClientError("contextlost", new Error("WebGL context lost"));
              // mid run the world freezes; on the title or the finish screen the cards take over
              if (statusRef.current !== "running") fail3d();
            });
          }}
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
              {!settled && <Settle ready={worldReady} onSettled={markSettled} />}
            </PerformanceMonitor>
          </Suspense>
        </Canvas>
        </CanvasBoundary>
      )}

      {!pack && (
        <div className="absolute inset-0 grid place-items-center">
          <p className="font-display animate-pulse text-paper/70">Loading today&apos;s wallet…</p>
        </div>
      )}

      {pack && status === "brief" && stage === "title" && !settled && <LoadingShell over />}
      {pack && status === "brief" && stage === "title" && settled && (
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
        <Hud rt={rt} key={runId} onPause={togglePause} />
      )}
      {paused && status === "running" && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-ink/70 p-6">
          <div className="text-center">
            <p className="font-display text-4xl">Paused</p>
            <p className="mt-2 text-[14px] text-paper/70">The run waits for you.</p>
            <button className="font-display mt-6 rounded-full bg-gold px-10 py-3 text-xl text-ink" onClick={togglePause}>
              Resume
            </button>
          </div>
        </div>
      )}
      {pack && result && (
        <Finish pack={pack} result={result} onAgain={start} scoreId={scoreId} startRevealed={!!resume} own={own} train={train} cta={<AfterRun key={runId} pack={pack} result={result} own={own} onScore={setScoreId} restored={resume && resume.scoreId === scoreId ? resume : null} />} />
      )}

      {/* one flat bar along the bottom: sound and the data credit, sitting on the scene */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-between bg-gradient-to-t from-ink/85 via-ink/40 to-transparent px-4 pt-6 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <button
          className="pointer-events-auto text-[11px] text-paper/55 hover:text-paper"
          onClick={() => {
            setMuted((m) => !m);
            sound?.setMuted(!muted);
          }}
          aria-label={muted ? "Sound on" : "Sound off"}
        >
          {muted ? "🔇 Sound off" : "🔊 Sound on"}
        </button>
        <CoinGeckoCredit />
      </div>
      {showFps && <FpsMeter dpr={dpr} lite={lite} />}
    </main>
  );
}

/** True once the server runs a newer build than this tab. Checked on load, on return to the tab and every two minutes. */
function useStale() {
  const stale = useRef(false);
  useEffect(() => {
    const mine = process.env.NEXT_PUBLIC_BUILD;
    const check = () => {
      if (document.hidden || stale.current || !mine) return;
      fetch("/api/version", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((v: { build?: string } | null) => {
          if (v?.build && v.build !== mine) stale.current = true;
        })
        .catch(() => {});
    };
    check();
    const id = setInterval(check, 120000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return stale;
}

// ---------------- input ----------------

function useControls(rt: React.MutableRefObject<Runtime | null>, status: Status, togglePause: () => void) {
  useEffect(() => {
    const live = () => (rt.current?.status === "running" || rt.current?.status === "intro") && !rt.current?.paused;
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
    const jump = () => {
      const r = rt.current;
      if (!r || !live()) return;
      if (recordJump(r)) r.sound.whoosh();
    };
    const hint = (k: number) => {
      const r = rt.current;
      if (!r || !live()) return;
      buyHint(r, TIERS[k]);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") go(-1);
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") go(1);
      else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
        e.preventDefault();
        jump();
      } else if (e.key === "1" || e.key === "2" || e.key === "3") hint(Number(e.key) - 1);
      else if (e.key === "p" || e.key === "P" || e.key === "Escape") togglePause();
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
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (dy < -26 && Math.abs(dy) > Math.abs(dx)) {
        jump();
        st = 0;
        return;
      }
      const d = swipeDir(dx, dy, 26);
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
  }, [rt, status, togglePause]);
}

// ---------------- HUD ----------------

type Snap = {
  status: Status;
  paused: boolean;
  tau: number;
  usd: number;
  theirs: number;
  gap: number;
  realNow: number;
  gi: number;
  gateIn: number;
  pw: number;
  wallet: number;
  revealed: Tier[];
  hintGate: number;
  lastEvent: Runtime["events"][number] | null;
  hitFx: Runtime["hitFx"];
  hitsNear: number;
};

function useSnap(rt: React.MutableRefObject<Runtime | null>): Snap | null {
  const [snap, setSnap] = useState<Snap | null>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 100) return;
      last = t;
      const r = rt.current;
      if (!r) return;
      const gi = nextGate(r);
      const pw = powerWindow(r);
      const realNow = realT(r.pack, r.tau);
      // the hint card stays up from the hint window until shortly after its gate
      const hintGate = pw >= 0 ? pw : gi >= 0 && r.gateTaus[gi] - r.tau < 0.6 ? gi : gi > 0 && r.tau - r.gateTaus[gi - 1] < 1.4 ? gi - 1 : gi < 0 && r.gateTaus.length && r.tau - r.gateTaus[r.gateTaus.length - 1] < 1.4 ? r.gateTaus.length - 1 : -1;
      const hitsNear = [...r.itemState.entries()].filter(([, v]) => v === "hit").length ? countRecentHits(r) : 0;
      setSnap({
        status: r.status,
        paused: r.paused,
        tau: r.tau,
        usd: r.frame.usd,
        theirs: theirBagAt(r.pack, realNow),
        gap: r.frame.gap,
        realNow,
        gi,
        gateIn: gi >= 0 ? r.gateTaus[gi] - r.tau : Infinity,
        pw,
        wallet: r.wallet,
        revealed: hintGate >= 0 ? (r.revealed.get(hintGate) ?? []) : [],
        hintGate,
        lastEvent: r.events[r.events.length - 1] ?? null,
        hitFx: { ...r.hitFx },
        hitsNear,
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rt]);
  return snap;
}

/** Hits inside the streak window: three and the Dump catches you. */
function countRecentHits(r: Runtime) {
  const items = r.step.items();
  let n = 0;
  for (const it of items) if (r.itemState.get(it.id) === "hit" && r.tau - it.tau <= HIT_STREAK.within) n++;
  return n;
}

/** Their real bag at a moment: their actual trades up to then, valued at the price then. */
function theirBagAt(p: RunPack, t: number) {
  return ghostUsdAt(p, t);
}

/** What a gate choice was worth in dollars by the next decision: against holding when right, against the best lane when wrong. */
function gateDollars(p: RunPack, lanes: Lane[], i: number, shakes: number[] = []) {
  const bag = bagAt(p, i, lanes, shakes);
  const g = p.gates[i];
  const val = (l: Lane) => bagUsd(applyLane(bag, l, g.price, p.pool.reserveUsd, p.rules), g.next.price);
  const mine = val(lanes[i] ?? 0);
  return { vsHold: mine - val(0), vsBest: mine - val(g.best) };
}

/** The strongest hint bought for a moment: what it read, in one line, and the lane it points to. */
function HintCard({ p, gate, tier, lanes, shakes }: { p: RunPack; gate: number; tier: Tier; lanes: Lane[]; shakes: number[] }) {
  const h = tierHint(p, gate, tier, lanes, shakes);
  const lane = h.lean;
  const out = h.out;
  return (
    <div className="pop flex w-[min(92vw,380px)] items-center gap-3 rounded-2xl bg-ink/[0.92] px-3.5 py-2 ring-1 ring-white/15 lg:w-[520px] lg:px-5 lg:py-3">
      <span className="text-[18px]">{TIER_ICON[tier]}</span>
      <div className="min-w-0 flex-1">
        <div className={`text-[14px] leading-tight font-semibold lg:text-[18px] ${tier === 2 ? "text-gold" : ""}`}>{h.line}</div>
        <div className="mt-0.5 truncate text-[10px] text-paper/50">{h.source}</div>
      </div>
      {lane !== null && (
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${lane === 1 ? "bg-buy text-ink" : lane === -1 ? "bg-sell text-ink" : "bg-paper text-ink"}`}>
          {lane === 1 ? "BUY MORE →" : lane === -1 ? "← SELL" : "HOLD"}
        </span>
      )}
      {out !== undefined && (
        <span className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold text-sell ring-1 ring-sell/70 line-through decoration-2">
          {out === 1 ? "BUY MORE" : out === -1 ? "SELL" : "HOLD"}
        </span>
      )}
    </div>
  );
}

const TIER_RING: Record<Tier, string> = { 0: "#22e4ff", 1: "#5b8cff", 2: "#ffc83d" };
const TIER_ICON: Record<Tier, string> = { 0: "🔍", 1: "👁", 2: "🎯" };

function Hud({ rt, onPause }: { rt: React.MutableRefObject<Runtime | null>; onPause: () => void }) {
  const s = useSnap(rt);
  const [note, setNote] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 1600);
    return () => clearTimeout(id);
  }, [note]);
  const say = (text: string) => setNote((o) => ({ text, n: (o?.n ?? 0) + 1 }));
  const r = rt.current;
  if (!s || !r) return null;
  const p = r.pack;
  const change = p.bag.startUsd > 0 ? Math.round((s.usd / p.bag.startUsd - 1) * 1000) / 10 : 0;
  const dumpClose = s.gap < 10;
  const ev = s.lastEvent && s.tau - s.lastEvent.at < 2.2 ? s.lastEvent : null;
  const shakeTimes = r.step.shakes().map((x) => realT(p, x));
  const money = ev ? gateDollars(p, r.step.lanes(), ev.i, shakeTimes) : null;
  const ahead = s.usd - s.theirs;
  const share = s.usd + s.theirs > 0 ? s.usd / (s.usd + s.theirs) : 0.5;
  const hit = s.status === "running" && s.tau - s.hitFx.at < 1.3 ? s.hitFx : null;
  const running = s.status === "running";
  const shakeList = r.step.shakes();
  const lastShake = shakeList.length ? shakeList[shakeList.length - 1] : null;
  const shook = running && lastShake !== null && s.tau - lastShake < 2.6 ? lastShake : null;
  const showTip = s.status === "intro" || (running && s.tau < 4.5 && s.pw < 0 && s.gateIn > 3);
  const bought = s.hintGate >= 0 ? [...s.revealed].sort() : [];
  // only the strongest hint bought is shown: one line, one lane
  const top = bought.length ? bought[bought.length - 1] : null;
  // a moment arrives in two short beats, each gone after a second or so: first the moment, then the nudge
  // the beats start 7.5 s before the moment, or as soon as it becomes the next one (a moment right after the start or after another)
  const gateTau = s.gi >= 0 ? r.gateTaus[s.gi] : 0;
  const beatFrom = s.gi < 0 ? 0 : Math.max(gateTau - 7.5, s.gi > 0 ? r.gateTaus[s.gi - 1] + 0.8 : 0);
  const since = s.tau - beatFrom;
  const beat = !running || s.gi < 0 || bought.length || since < 0 || s.gateIn < 0.6 ? null : since < 1.5 ? "coming" : since < 3 && s.wallet >= TIER_COST[0] ? "hint" : null;

  const tap = (t: Tier) => {
    if (!running) return;
    if (s.revealed.includes(t) && s.pw >= 0) return;
    if (s.pw < 0) return say("Hints open as the next moment comes up");
    if (s.wallet < TIER_COST[t]) return say(`Still filling · ${s.wallet} of ${TIER_COST[t]} coins`);
    buyHint(r, t);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* the Dump closing in: the screen edges glow red */}
      <div className="absolute inset-0 transition-shadow duration-300" style={{ boxShadow: `inset 0 0 ${60 + Math.max(0, 1 - s.gap / 18) * 120}px ${Math.max(0, 1 - s.gap / 18) * 12}px rgba(255,52,24,${Math.max(0, 1 - s.gap / 18) * 0.38})` }} />
      {/* a quick green or red flash on each call, red on each hit */}
      {ev && s.tau - ev.at < 0.5 && <div key={ev.i} className={`flash absolute inset-0 ${ev.right ? "bg-buy/25" : "bg-sell/30"}`} />}
      {hit && s.tau - hit.at < 0.5 && <div key={`h${hit.n}`} className="flash absolute inset-0 bg-sell/35" />}
      {/* the Dump behind you: lava glow rising from the bottom, stronger the closer it is, surging on every hit */}
      <div
        className="absolute inset-x-0 bottom-0 transition-[height,opacity] duration-200"
        style={{
          height: `${18 + Math.max(0, 1 - s.gap / 30) * 22 + (hit ? Math.max(0, 1 - (s.tau - hit.at) / 1.2) * 30 : 0)}%`,
          opacity: Math.min(1, Math.max(0, 1 - s.gap / 30) * 0.8 + (hit ? Math.max(0, 1 - (s.tau - hit.at) / 1.2) : 0)),
          background: "linear-gradient(to top, rgba(255,70,20,0.55), rgba(255,40,10,0.18) 55%, transparent)",
        }}
      />

      {/* top left: your bag */}
      <div className="float absolute top-3 left-4 sm:top-5 sm:left-6">
        <div className="text-[12px] font-semibold text-paper/75">Your bag</div>
        <div className="wide text-[28px] leading-none text-gold sm:text-[40px]">{usd(s.usd)}</div>
        <div className={`mt-1 text-[13px] font-semibold ${change >= 0 ? "text-buy" : "text-sell"}`}>{pct(change)} today</div>
      </div>

      {/* top centre: pause */}
      {running && (
        <button
          className="pointer-events-auto absolute top-3 left-1/2 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full bg-ink/70 text-[13px] font-bold ring-1 ring-white/20 sm:top-5"
          onClick={onPause}
          aria-label="Pause"
        >
          ❚❚
        </button>
      )}

      {/* top centre: you against them, live, and the moment count */}
      <div className="float absolute top-[86px] left-1/2 w-[min(70vw,340px)] -translate-x-1/2 text-center sm:top-16 sm:w-[min(40vw,340px)]">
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

      {/* top right: the Dump, with the hits that count toward a catch */}
      <div className="float absolute top-3 right-4 text-right sm:top-5 sm:right-6">
        <div className="flex items-center justify-end gap-1.5 text-[12px] font-semibold text-dump">
          <span className={`inline-block h-2.5 w-2.5 rounded-full bg-dump ${dumpClose ? "animate-ping" : ""}`} />
          The Dump
        </div>
        <div key={hit ? `d${hit.n}` : "d"} className={`font-display text-[28px] leading-none sm:text-[40px] ${dumpClose || hit ? "text-dump" : ""} ${hit ? "pop" : ""}`}>
          {Math.max(0, s.gap).toFixed(0)}m
        </div>
        {r.mode === "trenches" && <div className="mt-1 text-[12px] font-semibold text-dump">Trenches</div>}
        {s.hitsNear > 0 && running && (
          <div className="mt-1.5 flex items-center justify-end gap-1" aria-label={`${s.hitsNear} of ${HIT_STREAK.count} hits`}>
            {Array.from({ length: HIT_STREAK.count }, (_, k) => (
              <span key={k} className={`h-2 w-2 rounded-full ${k < s.hitsNear ? "bg-dump" : "bg-white/20"}`} />
            ))}
          </div>
        )}
        {hit && (
          <div key={`m${hit.n}`} className="pop mt-1 text-[14px] font-bold text-dump">
            −{Math.round(hit.metres)}m{hit.coins > 0 ? ` · −${hit.coins} coins` : ""}
          </div>
        )}
      </div>

      {/* centre: only the right or wrong callout */}
      {ev && money && (
        <div className="absolute top-[40%] left-1/2 w-max -translate-x-1/2 text-center">
          <div className={`pop font-display float text-[26px] sm:text-[40px] ${ev.right ? "text-buy" : "text-sell"}`}>
            {ev.right ? "RIGHT CALL" : "WRONG CALL"} · {ev.right ? (Math.abs(money.vsHold) < 1 ? "safe" : `${money.vsHold >= 0 ? "+" : "-"}${usd(Math.abs(money.vsHold))}`) : `missed ${usd(Math.abs(money.vsBest))}`}
          </div>
          {!ev.right && <div className="pop float mt-1 text-[13px] font-bold text-dump sm:text-[15px]">THE DUMP IS CLOSING IN</div>}
        </div>
      )}

      {shook !== null && !(ev && money) && (
        <div key={`s${shook}`} className="pointer-events-none absolute top-[38%] left-1/2 w-max -translate-x-1/2 text-center">
          <div className="pop font-display float text-[28px] text-dump sm:text-[44px]">SHAKEN OUT</div>
          <div className="pop float mt-1 text-[14px] font-bold sm:text-[17px]">The Dump caught you and sold your bag to cash</div>
        </div>
      )}

      {beat && (
        <div key={`${beat}${s.gi}`} className="pointer-events-none absolute top-[21%] left-1/2 w-max -translate-x-1/2 text-center sm:top-[20%]">
          {beat === "coming" ? (
            <div className="pop float">
              <div className="font-display text-[34px] leading-none text-gold sm:text-[48px]">MOMENT {s.gi + 1}</div>
              <div className="mt-1 text-[15px] font-bold tracking-[0.2em] sm:text-[18px]">COMING UP</div>
            </div>
          ) : (
            <div className="pop font-display float text-[24px] sm:text-[36px]">USE A HINT ↓</div>
          )}
        </div>
      )}

      {showTip && (
        <div className="float absolute top-[44%] left-1/2 w-max -translate-x-1/2 text-center">
          {s.status === "intro" && <div className="rise font-display text-4xl sm:text-6xl">RUN.</div>}
          <div className="rise mt-2 text-[15px] font-semibold sm:text-[19px]">Swipe ← → to switch lanes · swipe ↑ to jump</div>
        </div>
      )}

      {/* bottom: the hint dock. Coins fill each ring; a full ring is a hint you can buy for the moment ahead */}
      <div className="absolute inset-x-0 bottom-11 flex flex-col items-center gap-2 px-3 sm:bottom-14">
        {top !== null && s.hintGate >= 0 && <HintCard key={`${s.hintGate}-${top}`} p={p} gate={s.hintGate} tier={top} lanes={r.step.lanes().slice(0, s.hintGate)} shakes={shakeTimes} />}
        {note && (
          <div key={note.n} className="rise rounded-full bg-ink/90 px-3 py-1.5 text-[12px] font-semibold ring-1 ring-white/15">
            {note.text}
          </div>
        )}
        <div className="flex items-end gap-2.5 sm:gap-3">
          <div className="float mr-1 flex flex-col items-center pb-1">
            <span className="text-[18px] leading-none">🪙</span>
            <span key={hit ? `w${hit.n}` : "w"} className={`font-display mt-0.5 text-[15px] leading-none ${hit && hit.coins ? "pop text-dump" : "text-gold"}`}>
              {s.wallet}
            </span>
          </div>
          {TIERS.map((t) => {
            const cost = TIER_COST[t];
            const fill = Math.min(1, s.wallet / cost);
            const ready = s.wallet >= cost;
            const used = s.revealed.includes(t) && s.pw >= 0;
            const live = running && s.pw >= 0 && ready && !used;
            return (
              <button
                key={t}
                className={`pointer-events-auto flex w-[78px] flex-col items-center rounded-2xl py-1.5 transition sm:w-[92px] lg:w-[118px] lg:py-2.5 ${live ? "bg-gold/15 ring-2 ring-gold" : "bg-ink/70 ring-1 ring-white/15"} ${used ? "opacity-50" : ""}`}
                onClick={() => tap(t)}
                aria-label={`${TIER_NAME[t]} hint, ${cost} coins, key ${t + 1}`}
              >
                <span className="relative grid h-10 w-10 place-items-center lg:h-14 lg:w-14">
                <svg viewBox="0 0 36 36" className={`absolute inset-0 h-10 w-10 lg:h-14 lg:w-14 ${live ? "animate-[pulse_1.6s_ease-in-out_infinite]" : ""}`}>
                  <circle cx="18" cy="18" r="15" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.14)" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15" fill="none" stroke={TIER_RING[t]} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${fill * 94.2} 94.2`} transform="rotate(-90 18 18)" style={{ transition: "stroke-dasharray 0.3s" }} />
                </svg>
                <span className={`relative text-[15px] leading-none ${used ? "font-bold text-buy" : ""}`}>{used ? "✓" : ready ? TIER_ICON[t] : "🔒"}</span>
                </span>
                <span className="mt-0.5 text-[12px] font-bold leading-none lg:mt-1 lg:text-[15px]">{TIER_NAME[t]}</span>
                <span className="mt-0.5 text-[10px] leading-none text-paper/60">{used ? "used" : ready ? `${cost} coins` : `${s.wallet}/${cost}`}</span>
              </button>
            );
          })}
        </div>
      </div>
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
 * Calls onSettled once the city is compiled and has drawn 30 frames in a row without a hitch, or after
 * 8 seconds at most, so a slow device still gets in.
 */
function Settle({ ready, onSettled }: { ready: boolean; onSettled: () => void }) {
  const smooth = useRef(0);
  const done = useRef(false);
  useEffect(() => {
    const id = setTimeout(() => {
      done.current = true;
      onSettled();
    }, 8000);
    return () => clearTimeout(id);
  }, [onSettled]);
  useFrame((_, delta) => {
    if (done.current || !ready) return;
    smooth.current = delta < 0.1 ? smooth.current + 1 : 0;
    if (smooth.current >= 30) {
      done.current = true;
      onSettled();
    }
  });
  return null;
}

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
      const target = new THREE.WebGLRenderTarget(4, 4, { type: canRenderHalfFloat(gl) ? THREE.HalfFloatType : THREE.UnsignedByteType });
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
