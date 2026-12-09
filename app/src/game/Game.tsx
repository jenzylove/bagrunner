"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { priceBefore } from "@/pack/build";
import type { HintKind, Lane, RunPack } from "@/pack/types";
import { Sound } from "./audio";
import { Mission, Title } from "./Screens";
import { Finish } from "./Finish";
import { clock, HINT_ORDER, LANE_NAME, pct, POWERUPS, usd } from "./format";
import { laneName, steer, swipeDir } from "./lanes";
import { realT, RUN_SECONDS } from "./run";
import { COURSE, type Mode, type Timeline } from "./run";
import { createRuntime, nextGate, powerWindow, recordLane, spareCharges, firePowerup, type Runtime, type Status } from "./runtime";
import { preloadModels } from "./Models";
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
  caught: boolean;
  caughtAt: number | null;
  finalUsd: number;
  coins: number;
  powerupsUsed: number;
};

export default function Game({ packId, own = false, mode = "daily", onResult, resume = null }: { packId?: string; own?: boolean; mode?: Mode; onResult?: (r: RunResult, pack: RunPack) => void; resume?: Pending | null }) {
  const [pack, setPack] = useState<RunPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("brief");
  // every run starts with one charge of each power up; no picker
  const picked: HintKind[] = HINT_ORDER;
  const [stage, setStage] = useState<"title" | "mission">(own || resume ? "mission" : "title");
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [scoreId, setScoreId] = useState<string | null>(null);
  // adaptive quality: phones that cannot hold the frame rate get a lower resolution and lighter effects
  const [dpr, setDpr] = useState(1.5);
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
    rt.current = createRuntime(pack, picked, sound, mode);
    rt.current.status = "intro";
    sound.roar();
    setResult(null);
    setScoreId(null);
    setStatus("intro");
    setRunId((n) => n + 1);
  }, [pack, picked, sound, mode]);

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
          frameloop={status === "brief" ? "demand" : "always"}
          dpr={dpr}
          camera={{ fov: 62, near: 0.1, far: 400, position: [0, 3, 8] }}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          className="!absolute inset-0"
        >
          <Suspense fallback={null}>
            <PerformanceMonitor
              onDecline={() => {
                if (statusRef.current === "brief") return; // the dossier renders slowly on purpose
                setLite(true);
                setDpr((d) => Math.max(0.75, d - 0.35));
              }}
              onIncline={() => setDpr((d) => Math.min(1.5, d + 0.25))}
              flipflops={3}
              onFallback={() => {
                if (statusRef.current === "brief") return;
                setLite(true);
                setDpr(0.75);
              }}
            >
              <World rt={rt} onStatus={onStatus} lite={lite} />
              {status === "brief" && <IdleTicker fps={20} />}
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
      {pack && status === "brief" && stage === "mission" && <Mission pack={pack} onRun={start} own={own} mode={mode} />}
      {pack && (status === "intro" || status === "running" || ((status === "caught" || status === "finished") && !result)) && (
        <Hud rt={rt} key={runId} />
      )}
      {pack && result && (
        <Finish pack={pack} result={result} onAgain={start} scoreId={scoreId} cta={<AfterRun key={runId} pack={pack} result={result} own={own} onScore={setScoreId} restored={resume && resume.scoreId === scoreId ? resume : null} />} />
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
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="absolute right-3 bottom-2 z-30 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] text-paper/60 hover:text-paper">
        Data by CoinGecko API
      </a>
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
  gap: number;
  realNow: number;
  gi: number;
  gateIn: number;
  pw: number;
  charges: Record<HintKind, number>;
  picked: HintKind[];
  revealed: HintKind[];
  lane: Lane;
  lastEvent: Runtime["events"][number] | null;
  passed: number;
  coins: number;
  spare: number;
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
      setSnap({
        status: r.status,
        tau: r.tau,
        usd: r.frame.usd,
        gap: r.frame.gap,
        realNow: realT(r.pack, r.tau),
        gi,
        gateIn: gi >= 0 ? r.gateTaus[gi] - r.tau : Infinity,
        pw,
        charges: { ...r.charges },
        picked: r.picked,
        revealed: pw >= 0 ? (r.revealed.get(pw) ?? []) : [],
        lane: r.lane.lane,
        lastEvent: r.events[r.events.length - 1] ?? null,
        passed: r.frame.passed,
        coins: r.frame.coins,
        spare: spareCharges(r),
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rt]);
  return snap;
}

function Hud({ rt }: { rt: React.MutableRefObject<Runtime | null> }) {
  const s = useSnap(rt);
  const r = rt.current;
  if (!s || !r) return null;
  const p = r.pack;
  const change = p.bag.startUsd > 0 ? Math.round((s.usd / p.bag.startUsd - 1) * 1000) / 10 : 0;
  const dumpClose = s.gap < 10;
  const ev = s.lastEvent && s.tau - s.lastEvent.at < 2.2 ? s.lastEvent : null;
  const evGate = ev ? p.gates[ev.i] : null;
  const hintGate = s.pw >= 0 ? p.gates[s.pw] : null;
  const toCharge = COURSE.coinsPerCharge - (s.coins % COURSE.coinsPerCharge);
  const dumpPct = Math.max(0, Math.min(100, (1 - s.gap / 40) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* the Dump: a red band across the very top that fills as it closes in */}
      <div className="absolute inset-x-0 top-0 h-1 bg-white/5">
        <div className={`h-full bg-dump transition-all duration-200 ${dumpClose ? "shadow-[0_0_18px_4px_rgba(255,42,42,0.7)]" : ""}`} style={{ width: `${dumpPct}%` }} />
      </div>

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="float">
          <div className="cond text-[11px] text-paper/80">Your bag</div>
          <div className="wide text-[26px] leading-none sm:text-4xl">{usd(s.usd)}</div>
          <div className={`mt-1 text-sm font-semibold ${change >= 0 ? "text-buy" : "text-sell"}`}>{pct(change)} today</div>
        </div>

        <div className="float hidden w-[min(34vw,380px)] sm:block">
          <div className="cond flex justify-between text-[10px] text-paper/60">
            <span>{p.token.symbol} · real price so far</span>
            <span className="text-paper">{clock(s.realNow)}</span>
          </div>
          <Spark pack={p} until={s.realNow} />
        </div>

        <div className={`float text-right ${dumpClose ? "text-dump" : ""}`}>
          <div className="cond text-[11px] text-dump">The Dump</div>
          <div className={`font-display text-[26px] leading-none sm:text-4xl ${dumpClose ? "animate-pulse" : ""}`}>{Math.max(0, s.gap).toFixed(0)}m</div>
          {r.mode === "trenches" && <div className="cond mt-1 text-[11px] text-dump">Trenches</div>}
          <div className="cond mt-1 text-[10px] text-paper/60 sm:hidden">{clock(s.realNow)}</div>
        </div>
      </div>

      {/* decision ahead */}
      {s.status === "running" && s.gi >= 0 && s.gateIn < 4.5 && (
        <div className="float absolute top-[24%] left-1/2 w-max -translate-x-1/2 text-center">
          <div className="pop font-display text-lg text-gold sm:text-2xl">
            Moment {s.gi + 1}/{p.gates.length}
          </div>
          <div className="mt-1 text-[13px] text-paper/80">
            {p.gates[s.gi].kind === "wallet" ? "The wallet made a move here" : "The market moved hard here"} · {clock(p.gates[s.gi].t)}
          </div>
        </div>
      )}

      {/* gate result: the real move after it */}
      {ev && evGate && (
        <div className="absolute top-[33%] left-1/2 -translate-x-1/2">
          <div className={`pop font-display float rounded-full px-5 py-1.5 text-base sm:text-lg ${ev.right ? "text-buy" : "text-sell"}`}>
            {LANE_NAME[ev.lane]} · {pct(evGate.next.changePct, 0)} next
          </div>
        </div>
      )}

      {/* hint cards for revealed power ups */}
      {hintGate && s.revealed.length > 0 && (
        <div className="absolute top-[108px] left-4 flex max-w-[min(72vw,340px)] flex-col gap-2 sm:top-[38%] sm:left-6">
          {s.revealed.map((k) => {
            const h = hintGate.hints[k];
            return (
              <div key={k} className="rise rounded-2xl border-l-2 border-cyan bg-ink/85 px-3 py-2">
                <div className="cond flex items-center gap-1.5 text-[11px] text-cyan">
                  <span className="text-sm">{POWERUPS[k].icon}</span>
                  {POWERUPS[k].name}
                </div>
                <div className="mt-0.5 text-[14px] font-semibold leading-snug sm:text-[15px]">{h.headline}</div>
                <div className="mt-1 hidden text-[11px] text-paper/55 sm:block">{h.facts.slice(0, 2).map((f) => `${f.label}: ${f.value}`).join(" · ")}</div>
                <div className="mt-0.5 text-[10px] text-paper/40">Data up to {clock(h.inputsUntil)} · a hint, not the answer</div>
              </div>
            );
          })}
        </div>
      )}

      {/* bottom: power up tokens, coins, lane */}
      <div className="absolute inset-x-0 bottom-9 flex flex-col items-center gap-2">
        {s.status === "running" && s.pw >= 0 && s.revealed.length === 0 && (HINT_ORDER.some((k) => s.charges[k] > 0) || s.spare > 0) && (
          <div className="cond float text-[11px] text-gold">Decision ahead · use a power up?</div>
        )}
        <div className="flex items-end gap-3">
          {s.picked.map((k, idx) => {
            const n = (s.charges[k] ?? 0) + s.spare;
            const can = s.status === "running" && s.pw >= 0 && n > 0 && !s.revealed.includes(k);
            return (
              <button
                key={k}
                className={`pointer-events-auto relative grid h-14 w-14 place-items-center rounded-full text-2xl transition sm:h-16 sm:w-16 ${
                  can ? "bg-gold/15 shadow-[0_0_24px_rgba(255,200,61,0.45)] ring-2 ring-gold" : "bg-ink/60 opacity-50 ring-1 ring-white/15"
                }`}
                onClick={() => r && firePowerup(r, k)}
                disabled={!can}
                aria-label={`${POWERUPS[k].name}, key ${idx + 1}`}
              >
                {POWERUPS[k].icon}
                <span className="font-display absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] text-ink">{n}</span>
                <span className="cond absolute -bottom-5 hidden text-[10px] text-paper/70 sm:block">key {idx + 1}</span>
              </button>
            );
          })}
        </div>
        <div className="float mt-3 flex items-center gap-4 text-[12px]">
          <span className="text-gold">● {s.coins} coin{s.coins === 1 ? "" : "s"}</span>
          <span className="text-paper/55">{toCharge} to a free power up</span>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-[150px] text-center sm:bottom-[160px]">
        <span className="font-display float text-sm text-paper/70">{laneName(s.lane)}</span>
      </div>

      {s.status === "intro" || (s.status === "running" && s.tau < 6) ? (
        <div className="float absolute top-[42%] left-1/2 w-max -translate-x-1/2 text-center">
          <div className="rise font-display text-2xl sm:text-4xl">{s.status === "intro" ? "RUN." : "Swipe or ← → to switch lanes"}</div>
          {s.status === "running" && <div className="mt-2 text-sm text-paper/75">Dodge red candles · grab coins · pick a lane at each moment</div>}
        </div>
      ) : null}
    </div>
  );
}

/** Price so far (only the past), with the moments passed marked. */
function Spark({ pack, until }: { pack: RunPack; until: number }) {
  const W = 300,
    H = 34;
  const { start, end } = pack.window;
  const pts: [number, number][] = [];
  for (let t = start; t <= Math.min(until, end); t += 600) pts.push([t, priceBefore(pack.prices, t)]);
  if (pts.length < 2) pts.push([until, priceBefore(pack.prices, until)]);
  const all = pack.prices.close.filter((x) => x > 0);
  const lo = Math.log(Math.min(...all)),
    hi = Math.log(Math.max(...all));
  const X = (t: number) => ((t - start) / (end - start)) * W;
  const Y = (p: number) => H - 3 - ((Math.log(Math.max(p, 1e-30)) - lo) / Math.max(1e-9, hi - lo)) * (H - 6);
  const d = pts.map(([t, p], i) => `${i ? "L" : "M"}${X(t).toFixed(1)},${Y(p).toFixed(1)}`).join("");
  const up = pts[pts.length - 1][1] >= pts[0][1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-9 w-full">
      {pack.gates.map((g) => (
        <line key={g.i} x1={X(g.t)} x2={X(g.t)} y1={0} y2={H} stroke={g.t <= until ? "#ffc83d" : "rgba(255,255,255,0.18)"} strokeDasharray="2 3" />
      ))}
      <path d={d} fill="none" stroke={up ? "#39ff88" : "#ff3b5c"} strokeWidth={1.6} />
      <circle cx={X(Math.min(until, end))} cy={Y(pts[pts.length - 1][1])} r={2.6} fill="#fff" />
    </svg>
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
function IdleTicker({ fps }: { fps: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const id = setInterval(() => invalidate(), 1000 / fps);
    return () => clearInterval(id);
  }, [invalidate, fps]);
  return null;
}
