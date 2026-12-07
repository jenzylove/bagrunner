"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const RunnerScene = dynamic(() => import("@/game/RunnerScene"), { ssr: false });

export default function PlayClient() {
  const [lane, setLane] = useState("HOLD");
  return (
    <main className="fixed inset-0 bg-[#05040c] touch-none select-none">
      <RunnerScene onLane={setLane} />
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 text-white/80 text-sm tracking-[0.3em]">{lane}</div>
      <div className="pointer-events-none absolute bottom-3 right-4 text-[11px] text-white/40">Data by CoinGecko API</div>
    </main>
  );
}
