"use client";

// The read-the-day entry: loads the same pack the 3D run would, without loading any 3D code.
import { useEffect, useState } from "react";
import type { RunPack } from "@/pack/types";
import type { LeakKind } from "@/pack/verdict";
import { LoadingShell } from "./LoadingShell";
import type { Pending } from "./pending";
import { ReadDay } from "./ReadDay";

export default function ReadGame({ packId, own = false, train = null, resume = null, reason = "chosen" }: { packId?: string; own?: boolean; train?: LeakKind | null; resume?: Pending | null; reason?: "no3d" | "chosen" }) {
  const [pack, setPack] = useState<RunPack | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        let id = packId;
        if (!id) id = (await fetch("/api/daily").then((r) => (r.ok ? r.json() : Promise.reject(new Error("no daily"))))).daily as string;
        const p: RunPack = await fetch(`/api/pack/${id}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("pack not found"))));
        if (!dead) setPack(p);
      } catch {
        if (!dead) setError(true);
      }
    })();
    return () => {
      dead = true;
    };
  }, [packId]);
  if (error)
    return (
      <div className="fixed inset-0 grid place-items-center p-8 text-center">
        <div>
          <p className="font-display text-2xl">The day could not load.</p>
          <p className="mt-3 text-paper/60">Today&apos;s wallet is not ready yet. Try again in a minute.</p>
        </div>
      </div>
    );
  if (!pack) return <LoadingShell />;
  return <ReadDay pack={pack} own={own} train={train} reason={reason} resume={resume && resume.packId === pack.id ? resume : null} />;
}
