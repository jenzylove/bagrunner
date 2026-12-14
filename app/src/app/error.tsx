"use client";

import { useEffect } from "react";
import { reportClientError } from "@/game/webgl";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError("route", error), [error]);
  return (
    <main className="fixed inset-0 grid place-items-center bg-ink p-8 text-center">
      <div>
        <p className="font-display text-2xl">The run stumbled.</p>
        <p className="mt-3 text-paper/65">Something on this page did not load. Try again.</p>
        <button onClick={reset} className="font-display mt-6 rounded-full bg-gold px-8 py-3 text-ink">
          Try again
        </button>
      </div>
    </main>
  );
}
