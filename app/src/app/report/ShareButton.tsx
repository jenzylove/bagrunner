"use client";

import { useState } from "react";

export function ShareButton({ text, path, label }: { text: string; path: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const go = async () => {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };
  return (
    <button onClick={go} className="font-display rounded-full bg-white/10 py-3.5">
      {copied ? "LINK COPIED" : label}
    </button>
  );
}
