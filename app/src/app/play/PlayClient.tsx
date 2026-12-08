"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Game = dynamic(() => import("@/game/Game"), { ssr: false });

export default function PlayClient({ pack, next, own, mode = "daily" }: { pack?: string; next?: boolean; own?: boolean; mode?: "daily" | "trenches" }) {
  const pick = next || (mode === "trenches" && !pack);
  const [id, setId] = useState<string | undefined>(pick ? undefined : pack);
  const [ready, setReady] = useState(!pick);
  useEffect(() => {
    if (!pick) return;
    fetch("/api/daily")
      .then((r) => r.json())
      .then((idx: { daily: string; pool: string[]; trenches?: string[] }) => {
        const from = mode === "trenches" && idx.trenches?.length ? idx.trenches : idx.pool;
        const others = from.filter((p) => p !== pack);
        setId(others[Math.floor(Math.random() * others.length)] ?? idx.daily);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [pick, pack, mode]);
  if (!ready) return <main className="fixed inset-0 bg-ink" />;
  return (
<Game packId={id} own={own} mode={mode} />
  );
}
