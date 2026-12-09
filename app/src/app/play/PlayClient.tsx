"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { loadPending, returningFromSignIn, type Pending } from "@/game/pending";

let resumeCache: Pending | null | undefined;
const readResume = () => (resumeCache === undefined ? (resumeCache = returningFromSignIn() ? loadPending() : null) : resumeCache);
const noop = () => () => {};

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
  // coming back from Google or email sign in: resume the finished run instead of a fresh dossier
  const resume = useSyncExternalStore(noop, readResume, () => undefined);
  if (!ready || resume === undefined) return <main className="fixed inset-0 bg-ink" />;
  if (resume) return <Game packId={resume.packId} own={resume.own} mode={resume.mode} resume={resume} />;
  return (
<Game packId={id} own={own} mode={mode} />
  );
}
