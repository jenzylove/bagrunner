"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { loadPending, returningFromSignIn, type Pending } from "@/game/pending";
import type { LeakKind } from "@/pack/verdict";

let resumeCache: Pending | null | undefined;
const readResume = () => (resumeCache === undefined ? (resumeCache = returningFromSignIn() ? loadPending() : null) : resumeCache);
const noop = () => () => {};

const Game = dynamic(() => import("@/game/Game"), { ssr: false, loading: () => <LoadingShell /> });

/** What shows while the 3D city loads: the name and the promise, never a black screen. */
export function LoadingShell() {
  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center bg-ink text-paper">
      <span className="font-display whitespace-nowrap text-[11vw] leading-none opacity-30 sm:text-[110px]" aria-label="BAGRUNNER">
        BAG<span className="text-gold">RUNNER</span>
      </span>
      <span className="mt-8 px-6 text-center text-[15px] text-paper/50">Run a real Solana wallet&apos;s real day.</span>
      <span className="mt-10 animate-pulse text-[12px] uppercase tracking-[0.3em] text-paper/35">Loading the city</span>
    </main>
  );
}


export default function PlayClient({
  pack,
  next,
  own,
  mode = "daily",
  train = null,
}: {
  pack?: string;
  next?: boolean;
  own?: boolean;
  mode?: "daily" | "trenches";
  train?: LeakKind | null;
}) {
  const pick = next || (mode === "trenches" && !pack) || !!train;
  const [id, setId] = useState<string | undefined>(pick ? undefined : pack);
  const [ready, setReady] = useState(!pick);
  useEffect(() => {
    if (!pick) return;
    // a training run asks the server for a real day whose gates test this leak
    (train ? fetch(`/api/train?leak=${train}&not=${pack ?? ""}`) : fetch("/api/daily"))
      .then((r) => r.json())
      .then((idx: { daily?: string; pool?: string[]; trenches?: string[]; id?: string }) => {
        if (train && idx.id) {
          setId(idx.id);
          setReady(true);
          return;
        }
        const from = mode === "trenches" && idx.trenches?.length ? idx.trenches : (idx.pool ?? []);
        const others = from.filter((p) => p !== pack);
        setId(others[Math.floor(Math.random() * others.length)] ?? idx.daily);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [pick, pack, mode, train]);
  // coming back from Google or email sign in: resume the finished run instead of a fresh dossier
  const resume = useSyncExternalStore(noop, readResume, () => undefined);
  if (!ready || resume === undefined) return <LoadingShell />;
  if (resume) return <Game packId={resume.packId} own={resume.own} mode={resume.mode} resume={resume} />;
  return <Game packId={id} own={own} mode={mode} train={train} />;
}
