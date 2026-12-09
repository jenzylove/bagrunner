"use client";

// Split replay after the run: the real price over the whole day, and two bags racing on it, yours and theirs.
import { useEffect, useMemo, useState } from "react";
import { bagUsd, priceBefore, replayTrades } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import type { RunResult } from "./Game";
import { LANE_NAME, usd } from "./format";
import { realT, walk } from "./run";

const W = 640;
const H = 220;
const LANE_FILL: Record<Lane, string> = { [-1]: "#ff3b5c", 0: "#cfd8ff", 1: "#39ff88" };

export function Replay({ pack, result }: { pack: RunPack; result: RunResult }) {
  const data = useMemo(() => {
    const { start, end } = pack.window;
    const N = 120;
    const ts = Array.from({ length: N + 1 }, (_, k) => start + ((end - start) * k) / N);
    // yours: the same grid walk the server scored
    const frames = walk(pack, result.timeline).frames;
    const mine = ts.map((t) => {
      const tau = ((t - start) / (end - start)) * 90;
      const f = frames[Math.min(frames.length - 1, Math.max(0, Math.round(tau / 0.1)))];
      return f.usd;
    });
    // theirs: their real trades replayed up to each moment
    const bag0 = { tokens: pack.bag.tokens, cash: pack.bag.cash };
    const theirs = ts.map((t) => bagUsd(replayTrades(bag0, pack.ghost.trades.filter((x) => x.t <= t)), priceBefore(pack.prices, t)));
    const price = ts.map((t) => priceBefore(pack.prices, t));
    const caughtT = result.caughtAt !== null ? realT(pack, result.caughtAt) : null;
    return { ts, mine, theirs, price, caughtT };
  }, [pack, result]);

  const [k, setK] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      const p = Math.min(1, (performance.now() - t0) / 3200);
      setK(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [data]);

  const { start, end } = pack.window;
  const X = (t: number) => ((t - start) / (end - start)) * W;
  const bagVals = [...data.mine, ...data.theirs, pack.bag.startUsd];
  const lo = Math.min(...bagVals) * 0.97;
  const hi = Math.max(...bagVals) * 1.03;
  const Y = (v: number) => 28 + (1 - (v - lo) / Math.max(1e-9, hi - lo)) * (H - 70);
  const pl = data.price.filter((x) => x > 0);
  const plo = Math.log(Math.min(...pl));
  const phi = Math.log(Math.max(...pl));
  const PY = (p: number) => 28 + (1 - (Math.log(Math.max(p, 1e-30)) - plo) / Math.max(1e-9, phi - plo)) * (H - 70);
  const n = Math.max(2, Math.round(k * data.ts.length));
  const caughtIdx = data.caughtT !== null ? data.ts.findIndex((t) => t >= data.caughtT!) : -1;
  const path = (vals: number[], f: (v: number) => number, stopAt = -1) =>
    vals
      .slice(0, stopAt >= 0 ? Math.min(n, stopAt + 1) : n)
      .map((v, i) => `${i ? "L" : "M"}${X(data.ts[i]).toFixed(1)},${f(v).toFixed(1)}`)
      .join("");
  const last = (vals: number[], stopAt = -1) => vals[Math.min(n, stopAt >= 0 ? stopAt + 1 : n) - 1];

  return (
    <div className="rise">
      <div className="flex items-end justify-between">
        <div className="text-[13px] font-semibold text-paper/70">Replay · the whole day</div>
        <div className="flex gap-4 text-[12px]">
          <span className="text-gold">● you {usd(last(data.mine, caughtIdx))}</span>
          <span className="text-cyan">● them {usd(last(data.theirs))}</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full">
        <path d={path(data.price, PY)} fill="none" stroke="rgba(243,239,255,0.18)" strokeWidth={1.5} />
        <line x1={0} x2={W} y1={Y(pack.bag.startUsd)} y2={Y(pack.bag.startUsd)} stroke="rgba(243,239,255,0.12)" strokeDasharray="3 5" />
        {pack.gates.map((g, i) => {
          const x = X(g.t);
          const shown = g.t <= data.ts[n - 1];
          const mine = result.lanes[i];
          return (
            <g key={i} opacity={shown ? 1 : 0.15}>
              <line x1={x} x2={x} y1={18} y2={H - 38} stroke="rgba(255,200,61,0.25)" strokeDasharray="2 4" />
              {mine !== undefined && <rect x={x - 9} y={H - 34} width={18} height={10} rx={3} fill={LANE_FILL[mine]} />}
              <rect x={x - 9} y={H - 20} width={18} height={10} rx={3} fill={LANE_FILL[g.ghost]} opacity={0.75} />
            </g>
          );
        })}
        <text x={2} y={H - 26} fill="#ffc83d" fontSize={10}>
          you
        </text>
        <text x={2} y={H - 12} fill="#22e4ff" fontSize={10}>
          them
        </text>
        <path d={path(data.theirs, Y)} fill="none" stroke="#22e4ff" strokeWidth={2.4} />
        <path d={path(data.mine, Y, caughtIdx)} fill="none" stroke="#ffc83d" strokeWidth={2.8} />
        {caughtIdx >= 0 && n > caughtIdx && (
          <text x={X(data.ts[caughtIdx]) + 6} y={Y(data.mine[caughtIdx]) - 6} fill="#ff2a2a" fontSize={12} fontWeight={700}>
            caught
          </text>
        )}
      </svg>
      <div className="mt-1 text-[11px] text-paper/50">
        Grey line: {pack.token.symbol} price. Chips: your lane above, theirs below ({LANE_NAME[-1]} red, {LANE_NAME[0]} white, {LANE_NAME[1]} green).
      </div>
    </div>
  );
}
