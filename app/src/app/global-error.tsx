"use client";

import { useEffect } from "react";
import { reportClientError } from "@/game/webgl";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError("global", error), [error]);
  return (
    <html lang="en">
      <body style={{ background: "#07050f", color: "#f3efff", fontFamily: "system-ui", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 32 }}>
          <p style={{ fontSize: 24, fontWeight: 800 }}>The run stumbled.</p>
          <p style={{ opacity: 0.65 }}>Something on this page did not load. Try again.</p>
          <button onClick={reset} style={{ marginTop: 24, background: "#ffc83d", color: "#07050f", border: 0, borderRadius: 999, padding: "12px 32px", fontWeight: 800 }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
