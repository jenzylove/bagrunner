"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { priceBefore } from "@/pack/build";
import type { HintKind, Lane, RunPack } from "@/pack/types";
import { Sound } from "./audio";
import { AfterRun } from "./AfterRun";
import { Brief } from "./Brief";
import { Finish } from "./Finish";
import { clock, HINT_ORDER, LANE_NAME, pct, POWERUPS, usd } from "./format";
import { laneName, steer, swipeDir } from "./lanes";
import { realT, RUN_SECONDS } from "./run";
import { createRuntime, nextGate, powerWindow, usePowerup, type Runtime, type Status } from "./runtime";
import World from "./World";

export type RunResult = {
  packId: string;
  lanes: Lane[];
  caught: boolean;
  caughtAt: number | null;
  finalUsd: number;
  coins: number;
  powerupsUsed: number;
};

export default function Game({ packId, own = false, onResult }: { packId?: string; own?: boolean; onResult?: (r: RunResult, pack: RunPack) => void }) {
  const [pack, setPack] = useState<RunPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("brief");
  const [picked, setPicked] = useState<HintKind[]>(["whale", "crowd", "smart"]);
  const [runId, setRunId] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [muted, setMuted] = useState(false);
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
        rt.current = createRuntime(p, picked, sound!);
        setPack(p);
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
    rt.current = createRuntime(pack, picked, sound);
    rt.current.status = "intro";
    sound.roar();
    setResult(null);
    setStatus("intro");
    setRunId((n) => n + 1);
  }, [pack, picked, sound]);

  const onStatus = useCallback(
    (s: Status) => {
      setStatus(s);
      const r = rt.current;
      if (!r || (s !== "caught" && s !== "finished")) return;
      const res: RunResult = {
        packId: r.pack.id,
        lanes: r.lanes.slice(0, r.frame.passed),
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
          dpr={[1, 1.6]}
          camera={{ fov: 62, near: 0.1, far: 400, position: [0, 3, 8] }}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          className="!absolute inset-0"
        >
          <Suspense fallback={null}>
            <World rt={rt} onStatus={onStatus} />
          </Suspense>
        </Canvas>
      )}

      {!pack && (
        <div className="absolute inset-0 grid place-items-center">
          <p className="font-display animate-pulse text-paper/70">Loading today&apos;s wallet…</p>
        </div>
      )}

      {pack && status === "brief" && <Brief pack={pack} picked={picked} setPicked={setPicked} onRun={start} own={own} />}
      {pack && (status === "intro" || status === "running" || ((status === "caught" || status === "finished") && !result)) && (
        <Hud rt={rt} key={runId} />
      )}
      {pack && result && <Finish pack={pack} result={result} onAgain={start} cta={<AfterRun key={runId} pack={pack} result={result} own={own} />} />}

      <button
        className="pointer-events-auto absolute bottom-2 left-3 z-30 text-[11px] text-paper/45 hover:text-paper"
        onClick={() => {
          setMuted((m) => !m);
          sound?.setMuted(!muted);
        }}
        aria-label={muted ? "Sound on" : "Sound off"}
      >
        {muted ? "🔇 sound off" : "🔊 sound on"}
      </button>
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="absolute right-3 bottom-2 z-30 text-[11px] text-paper/45 hover:text-paper">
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
      if (r.lane.lane !== before) r.sound.whoosh();
    };
    const power = (k: number) => {
      const r = rt.current;
      if (!r || r.status !== "running") return;
      const kind = r.picked[k];
      if (kind) usePowerup(r, kind);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") go(-1);
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") go(1);
      else if (e.key === "1" || e.key === "2" || e.key === "3") power(Number(e.key) - 1);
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
};

function useSnap(rt: React.MutableRefObject<Runtime | null>): Snap | null {
  const [snap, setSnap] = useState<Snap | null>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 80) return;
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
  const change = p.bag.startUsd > 0 ? (s.usd / p.bag.startUsd - 1) * 100 : 0;
  const dumpClose = s.gap < 10;
  const ev = s.lastEvent && s.tau - s.lastEvent.at < 2.2 ? s.lastEvent : null;
  const evGate = ev ? p.gates[ev.i] : null;
  const hintGate = s.pw >= 0 ? p.gates[s.pw] : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {/* top bar */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="glass rounded-2xl px-3 py-2 sm:px-4">
          <div className="text-[10px] tracking-[0.25em] text-paper/50">YOUR BAG</div>
          <div className="font-display text-xl sm:text-2xl">{usd(s.usd)}</div>
          <div className={`text-xs ${change >= 0 ? "text-buy" : "text-sell"}`}>{pct(change)} today</div>
        </div>
        <div className="glass hidden min-w-0 flex-1 rounded-2xl px-4 py-2 sm:block sm:max-w-md">
          <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-paper/50">
            <span>{p.token.symbol} · REAL TIME</span>
            <span className="text-paper">{clock(s.realNow)}</span>
          </div>
          <Spark pack={p} until={s.realNow} />
        </div>
        <div className={`glass rounded-2xl px-3 py-2 text-right sm:px-4 ${dumpClose ? "pulse-red" : ""}`}>
          <div className="text-[10px] tracking-[0.25em] text-dump">THE DUMP</div>
          <div className="font-display text-xl sm:text-2xl">{Math.max(0, s.gap).toFixed(0)} m</div>
          <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/10 sm:w-32">
            <div className="h-full rounded-full bg-dump transition-all" style={{ width: `${Math.max(0, Math.min(100, (1 - s.gap / 40) * 100))}%` }} />
          </div>
        </div>
      </div>
      <div className="absolute top-[92px] left-1/2 -translate-x-1/2 text-[11px] text-paper/60 sm:hidden">{clock(s.realNow)}</div>

      {/* decision ahead */}
      {s.status === "running" && s.gi >= 0 && s.gateIn < 4.5 && (
        <div className="absolute top-[30%] left-1/2 w-max -translate-x-1/2 text-center">
          <div className="pop font-display text-sm tracking-[0.3em] text-gold sm:text-base">MOMENT {s.gi + 1} OF {p.gates.length}</div>
          <div className="mt-1 text-[11px] text-paper/70">{p.gates[s.gi].kind === "wallet" ? "The wallet made a move here" : "The market moved hard here"} · {clock(p.gates[s.gi].t)}</div>
        </div>
      )}

      {/* gate result: the real move after it */}
      {ev && evGate && (
        <div className="absolute top-[34%] left-1/2 -translate-x-1/2">
          <div className={`pop rounded-full px-4 py-1.5 font-display text-sm ${ev.right ? "bg-buy/15 text-buy" : "bg-sell/15 text-sell"}`}>
            {LANE_NAME[ev.lane]} · price {pct(evGate.next.changePct, 0)} after
          </div>
        </div>
      )}

      {/* hint cards for revealed power ups */}
      {hintGate && s.revealed.length > 0 && (
        <div className="absolute top-[124px] left-3 flex max-w-[min(70vw,340px)] flex-col gap-1.5 sm:top-[40%] sm:left-6 sm:gap-2">
          {s.revealed.map((k) => {
            const h = hintGate.hints[k];
            return (
              <div key={k} className="glass rise rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2">
                <div className="flex items-center gap-2 text-[10px] tracking-[0.2em] text-cyan">
                  <span>{POWERUPS[k].icon}</span>
                  {POWERUPS[k].name.toUpperCase()}
                </div>
                <div className="font-display mt-0.5 text-xs sm:text-sm">{h.headline}</div>
                <div className="mt-1 hidden text-[10px] text-paper/50 sm:block">
                  {h.facts.slice(0, 2).map((f) => `${f.label}: ${f.value}`).join(" · ")}
                </div>
                <div className="mt-0.5 text-[10px] text-paper/40">Data up to {clock(h.inputsUntil)} · a hint, not the answer</div>
              </div>
            );
          })}
        </div>
      )}

      {/* power ups */}
      <div className="absolute inset-x-0 bottom-9 flex justify-center gap-2 px-3">
        {s.picked.map((k, idx) => {
          const can = s.status === "running" && s.pw >= 0 && s.charges[k] > 0 && !s.revealed.includes(k);
          return (
            <button
              key={k}
              className={`pointer-events-auto glass flex items-center gap-2 rounded-2xl px-3 py-2 text-left transition ${can ? "ring-2 ring-gold" : "opacity-45"}`}
              onClick={() => r && usePowerup(r, k)}
              disabled={!can}
            >
              <span className="text-xl">{POWERUPS[k].icon}</span>
              <span className="hidden sm:block">
                <span className="block text-[11px]">{POWERUPS[k].name}</span>
                <span className="block text-[10px] text-paper/50">key {idx + 1}</span>
              </span>
              <span className="font-display text-xs text-gold">×{s.charges[k]}</span>
            </button>
          );
        })}
      </div>
      {s.status === "running" && s.pw >= 0 && s.revealed.length === 0 && HINT_ORDER.some((k) => s.charges[k] > 0) && (
        <div className="absolute inset-x-0 bottom-[92px] text-center text-[11px] text-gold">Decision ahead. Use a power up?</div>
      )}

      {/* lane and first run tips */}
      <div className="absolute inset-x-0 bottom-[118px] text-center">
        <span className="font-display text-xs tracking-[0.3em] text-paper/70">{laneName(s.lane)}</span>
      </div>
      {s.status === "intro" || (s.status === "running" && s.tau < 6) ? (
        <div className="absolute top-[44%] left-1/2 -translate-x-1/2 text-center">
          <div className="rise font-display text-lg sm:text-2xl">{s.status === "intro" ? "RUN." : "Swipe or ← → to change lanes"}</div>
          {s.status === "running" && <div className="mt-1 text-[11px] text-paper/60">Left SELL · centre HOLD · right BUY MORE</div>}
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
