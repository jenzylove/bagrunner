"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { AccountProvider } from "@/wallet/Account";

const Game = dynamic(() => import("@/game/Game"), { ssr: false });

export default function PlayClient({ pack, next, own }: { pack?: string; next?: boolean; own?: boolean }) {
  const [id, setId] = useState<string | undefined>(next ? undefined : pack);
  const [ready, setReady] = useState(!next);
  useEffect(() => {
    if (!next) return;
    fetch("/api/daily")
      .then((r) => r.json())
      .then((idx: { daily: string; pool: string[] }) => {
        const others = idx.pool.filter((p) => p !== pack);
        setId(others[Math.floor(Math.random() * others.length)] ?? idx.daily);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [next, pack]);
  if (!ready) return <main className="fixed inset-0 bg-ink" />;
  return (
    <AccountProvider>
      <Game packId={id} own={own} />
    </AccountProvider>
  );
}
