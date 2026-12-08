"use client";

import { useEffect, useRef, useState } from "react";
import type { Lane, RunPack } from "@/pack/types";
import type { RunResult } from "./Game";
import { clock, LANE_CLASS, LANE_EMOJI, LANE_NAME, pct, usd } from "./format";
import { realT } from "./run";
import { Replay } from "./Replay";
import { runnerTitle, saveRun, TITLE_AFTER, type Title } from "./titles";

export function shareText(pack: RunPack, res: RunResult, url: string) {
  const strip = pack.gates.map((g, i) => (i < res.lanes.length ? LANE_EMOJI[res.lanes[i]] : "⬛")).join("");
  const theirs = pack.gates.map((g) => LANE_EMOJI[g.ghost]).join("");
  const head = res.caught ? `The Dump caught me at ${clock(realT(pack, res.caughtAt ?? 0))}.` : `I ran ${pack.wallet.short}'s real day.`;
  return `BAGRUNNER · ${pack.token.symbol}\n${head}\nMy bag ${usd(res.finalUsd)} · theirs ${usd(pack.ghost.final.usd)}\nThey were: ${pack.identity.title}\nme   ${strip}\nthem ${theirs}\n${url}`;
}

export function Finish({ pack, result, onAgain, cta, scoreId }: { pack: RunPack; result: RunResult; onAgain: () => void; cta?: React.ReactNode; scoreId?: string | null }) {
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [title, setTitle] = useState<{ t: Title | null; runs: number } | null>(null);
  const saved = useRef(false);
  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    const h = saveRun(result.lanes.map((lane, i) => ({ lane, best: pack.gates[i].best })));
    setTitle({ t: runnerTitle(h), runs: h.length });
  }, [pack, result]);
  const theirs = pack.ghost.final.usd;
  const beat = !result.caught && result.finalUsd > theirs;
  const right = result.lanes.filter((l, i) => l === pack.gates[i].best).length;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  // a scored run gets its own link with a result card; before the score lands, share the run itself
  const url = scoreId ? `${origin}/s/${scoreId}` : `${origin}/play?pack=${pack.id}`;

  const share = async () => {
    const text = shareText(pack, result, url);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };

  const saveImage = async () => {
    if (!scoreId) return;
    try {
      const blob = await fetch(`/api/og/score/${scoreId}`).then((r) => r.blob());
      const file = new File([blob], "bagrunner.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: shareText(pack, result, url) });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "bagrunner.png";
        a.click();
      }
    } catch {}
  };

  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-ink/80 p-3 backdrop-blur-sm sm:p-6">
      <div className="mx-auto flex max-w-2xl flex-col gap-3 pb-16">
        <div className="rise pt-2 text-center">
          <div className={`cond text-[11px] ${result.caught ? "text-dump" : "text-gold"}`}>
            {result.caught ? `CAUGHT AT ${clock(realT(pack, result.caughtAt ?? 0))}` : "24 HOURS SURVIVED"}
          </div>
          <h1 className="font-display mt-2 text-3xl leading-tight sm:text-5xl">
            {result.caught ? "The Dump got you." : beat ? "You beat them." : "They beat you."}
          </h1>
        </div>

        <div className="rise grid grid-cols-2 border-y border-white/10">
          <div className="p-4 sm:p-6">
            <div className="cond text-[11px] text-paper/55">Your bag</div>
            <div className={`wide mt-1 text-[clamp(1.35rem,6.6vw,3rem)] leading-tight ${result.finalUsd >= pack.bag.startUsd ? "text-buy" : "text-sell"}`}>{usd(result.finalUsd)}</div>
            <div className="text-xs text-paper/50">{pct((result.finalUsd / pack.bag.startUsd - 1) * 100)} · {right}/{result.lanes.length} right calls</div>
          </div>
          <div className="p-4 text-right sm:p-6">
            <div className="cond text-[11px] text-paper/55">Theirs, for real</div>
            <div className={`wide mt-1 text-[clamp(1.35rem,6.6vw,3rem)] leading-tight ${theirs >= pack.bag.startUsd ? "text-buy" : "text-sell"}`}>{usd(theirs)}</div>
            <div className="text-xs text-paper/50">{pct((theirs / pack.bag.startUsd - 1) * 100)} · from {usd(pack.bag.startUsd)}</div>
          </div>
        </div>

        {title && (
          <div className="rise flex items-baseline justify-between gap-3 border-b border-white/10 pb-3">
            <span className="cond text-[11px] text-paper/65">Runner title</span>
            {title.t ? (
              <span className="text-right">
                <span className="font-display text-gold">{title.t.name}</span>
                <span className="block text-[12px] text-paper/60">{title.t.why}</span>
              </span>
            ) : (
              <span className="text-[13px] text-paper/70">
                {TITLE_AFTER - title.runs} more run{TITLE_AFTER - title.runs === 1 ? "" : "s"} to earn yours
              </span>
            )}
          </div>
        )}

        <Replay pack={pack} result={result} />

        {/* lane by lane replay */}
        <div className="rise py-1">
          <div className="cond mb-2 grid grid-cols-[64px_1fr_1fr_1fr] gap-2 text-[10px] text-paper/50">
            <span>TIME</span>
            <span>YOU</span>
            <span>THEM</span>
            <span className="text-right">PRICE AFTER</span>
          </div>
          {pack.gates.map((g, i) => {
            const mine = result.lanes[i] as Lane | undefined;
            return (
              <div key={i} className="grid grid-cols-[64px_1fr_1fr_1fr] items-center gap-2 border-t border-white/5 py-2 text-[13px]">
                <span className="text-paper/60">{clock(g.t).slice(0, 5)}</span>
                <span className={mine === undefined ? "text-paper/30" : LANE_CLASS[mine]}>
                  {mine === undefined ? "caught" : `${LANE_EMOJI[mine]} ${LANE_NAME[mine]}`} {mine !== undefined && (mine === g.best ? "✓" : "")}
                </span>
                <span className={LANE_CLASS[g.ghost]}>
                  {LANE_EMOJI[g.ghost]} {LANE_NAME[g.ghost]} {g.ghostUsd > 0 && <span className="text-paper/40">({usd(g.ghostUsd)})</span>}
                </span>
                <span className={`text-right ${g.next.changePct >= 0 ? "text-buy" : "text-sell"}`}>{pct(g.next.changePct, 0)}</span>
              </div>
            );
          })}
        </div>

        {/* identity flip */}
        <button className="flip rise h-56 w-full text-left sm:h-52" onClick={() => setFlipped(true)} aria-label="Reveal who they were">
          <div className={`flip-inner relative h-full w-full ${flipped ? "flipped" : ""}`}>
            <div className="flip-face glass absolute inset-0 grid place-items-center rounded-3xl ring-1 ring-gold/40">
              <div className="text-center">
                <div className="cond text-[11px] text-paper/65">Wallet <span className="normal-case">{pack.wallet.short}</span></div>
                <div className="font-display mt-2 text-2xl sm:text-3xl">Who were they?</div>
                <div className="mt-2 text-xs text-gold">Tap to reveal</div>
              </div>
            </div>
            <div className="flip-face flip-back glass absolute inset-0 rounded-3xl p-5 ring-2 ring-gold">
              <div className="cond text-[11px] text-paper/65">Wallet <span className="normal-case">{pack.wallet.short}</span> · SIGNAL, NOT AN ACCUSATION</div>
              <div className="font-display mt-1 text-3xl text-gold sm:text-4xl">{pack.identity.title}</div>
              <div className="mt-1 text-sm text-paper/80">{pack.identity.rule}</div>
              <div className="mt-3 grid gap-1">
                {pack.identity.receipts.map((r) => (
                  <div key={r.label} className="flex justify-between gap-3 text-xs">
                    <span className="text-paper/50">{r.label}</span>
                    <span>{r.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </button>

        {cta}

        <div className="grid grid-cols-3 gap-2">
          <button onClick={onAgain} className="font-display rounded-full bg-gold py-3.5 text-ink">
            RUN AGAIN
          </button>
          <button onClick={share} className="font-display rounded-full bg-white/10 py-3.5">
            {copied ? "COPIED" : "SHARE"}
          </button>
          <button onClick={saveImage} disabled={!scoreId} className="font-display rounded-full bg-white/10 py-3.5 disabled:opacity-40">
            CARD
          </button>
        </div>
        <div className="flex justify-center gap-5 text-xs text-paper/55">
          <a href={result.mode === "trenches" ? "/play?next=1&mode=trenches" : "/play?next=1"} className="hover:text-paper">
            Another wallet →
          </a>
          <a href={`/proof/${pack.id}`} className="hover:text-paper">
            See the data behind this run →
          </a>
        </div>
        <p className="text-center text-[10px] text-paper/35">
          Simulated on the real price path with slippage from pool depth. No real trades, no money moved. Data by CoinGecko API.
        </p>
      </div>
    </div>
  );
}
