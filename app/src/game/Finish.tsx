"use client";

import { CoinGeckoBadge } from "./CoinGecko";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lane, RunPack } from "@/pack/types";
import { habitTitle, LEAK_LABEL, leakOf, mirrorLeaks, verdict, type LeakKind } from "@/pack/verdict";
import type { RunResult } from "./Game";
import { clock, LANE_CLASS, LANE_EMOJI, LANE_NAME, pct, usd } from "./format";
import { gateRights } from "@/pack/build";
import { realT } from "./run";
import { Replay } from "./Replay";
import { CrowdCard } from "./Crowd";
import { Lesson } from "./Lesson";
import { BoardSlot } from "./AfterRun";
import { runnerTitle, saveRun, TITLE_AFTER, type Title } from "./titles";

export function shareText(pack: RunPack, res: RunResult, url: string) {
  const strip = pack.gates.map((g, i) => (i < res.lanes.length ? LANE_EMOJI[res.lanes[i]] : "⬛")).join("");
  const theirs = pack.gates.map((g) => LANE_EMOJI[g.ghost]).join("");
  const head = res.caught ? `The Dump caught me at ${clock(realT(pack, res.caughtAt ?? 0))}.` : `I ran ${pack.wallet.short}'s real day.`;
  return `BAGRUNNER · ${pack.token.symbol}\n${head}\nMy bag ${usd(res.finalUsd)} · theirs ${usd(pack.ghost.final.usd)}\nThey were: ${pack.identity.title}\nme   ${strip}\nthem ${theirs}\n${url}`;
}

/** Training progress per device: how often the trained habit showed up in each training run. */
function trainProgress(leak: LeakKind, count: number): number[] {
  try {
    const key = `bagrunner.train.${leak}`;
    const list = [...(JSON.parse(localStorage.getItem(key) ?? "[]") as number[]), count].slice(-20);
    localStorage.setItem(key, JSON.stringify(list));
    localStorage.setItem("bagrunner.loop.train", "1");
    return list;
  } catch {
    return [count];
  }
}

export function Finish({
  pack,
  result,
  onAgain,
  cta,
  scoreId,
  own = false,
  train = null,
}: {
  pack: RunPack;
  result: RunResult;
  onAgain: () => void;
  cta?: React.ReactNode;
  scoreId?: string | null;
  /** Kept for callers; the folded part now starts closed either way. */
  startRevealed?: boolean;
  own?: boolean;
  train?: LeakKind | null;
}) {
  const [more, setMore] = useState(false);
  const [boardEl, setBoardEl] = useState<HTMLElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [title, setTitle] = useState<{ t: Title | null; runs: number; train: number[] | null } | null>(null);
  const saved = useRef(false);
  // game seconds of each Dump shake out (older stored runs have none), and the same moments in real time
  const shakes = useMemo(() => result.shakes ?? [], [result]);
  const shakeTimes = useMemo(() => shakes.map((x) => realT(pack, x)), [shakes, pack]);
  const rights = useMemo(() => gateRights(pack, result.lanes, shakeTimes), [pack, result, shakeTimes]);
  const trainCount = useMemo(() => (train ? result.lanes.filter((l, i) => leakOf(l, pack.gates[i].best) === train).length : 0), [train, result, pack]);
  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    const h = saveRun(result.lanes.map((lane, i) => ({ lane, best: rights[i] ? lane : pack.gates[i].best })));
    if (own) {
      try {
        localStorage.setItem("bagrunner.loop.mirror", "1");
      } catch {}
    }
    // one state update with everything read from this device
    setTitle({ t: runnerTitle(h), runs: h.length, train: train ? trainProgress(train, trainCount) : null });
  }, [pack, result, own, train, trainCount, rights]);
  const trainList = title?.train ?? null;
  const theirs = pack.ghost.final.usd;
  const beat = !result.caught && result.finalUsd > theirs;
  // a win by a few cents on a calm day is not a win: say it plainly
  const even = !result.caught && Math.abs(result.finalUsd - theirs) < Math.max(0.5, theirs * 0.005);
  const right = rights.filter(Boolean).length;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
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
    <div className="absolute inset-0 z-20 overflow-y-auto bg-ink/85 p-3 backdrop-blur-sm sm:p-6">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-16">
        {/* the result, big */}
        <div className="rise pt-4 text-center">
          <div className={`text-[13px] font-bold tracking-wide ${result.caught ? "text-dump" : "text-gold"}`}>
            {result.caught ? `CAUGHT AT ${clock(realT(pack, result.caughtAt ?? 0))}` : "24 HOURS SURVIVED"}
            {train && <span className="text-paper/60"> · TRAINING: {LEAK_LABEL[train].toUpperCase()}</span>}
          </div>
          <h1 className="font-display mt-2 text-[34px] leading-none sm:text-6xl">{result.caught ? (result.finalUsd >= pack.bag.startUsd ? "UP, BUT THE DUMP GOT YOU." : "THE DUMP GOT YOU.") : even ? "DEAD EVEN WITH THEM." : beat ? "YOU BEAT THEM." : "THEY BEAT YOU."}</h1>
          <div className="mt-4 flex items-end justify-center gap-6 sm:gap-10">
            <div>
              <div className="text-[13px] font-semibold text-paper/70">{result.caught ? "You had" : own ? "Game you" : "You"}</div>
              <div className={`wide text-[clamp(1.25rem,6.4vw,3.2rem)] leading-none ${result.caught ? "text-paper/45 line-through decoration-dump/70 decoration-2" : result.finalUsd >= pack.bag.startUsd ? "text-buy" : "text-sell"}`}>{usd(result.finalUsd)}</div>
            </div>
            <div className="pb-2 text-[13px] text-paper/50">vs</div>
            <div>
              <div className="text-[13px] font-semibold text-paper/70">{own ? "Real you" : "Them, for real"}</div>
              <div className={`wide text-[clamp(1.25rem,6.4vw,3.2rem)] leading-none ${theirs >= pack.bag.startUsd ? "text-buy" : "text-sell"}`}>{usd(theirs)}</div>
            </div>
          </div>
          {result.caught && (
            <div className="mt-3 text-[15px] text-paper/80">
              {result.finalUsd > theirs
                ? `You were ahead of them by ${usd(result.finalUsd - theirs)}, but the Dump caught you, so this run is a loss. Stay ahead of the Dump to the end to win.`
                : `You were behind them and the Dump caught you. Stay ahead of it to the end to win.`}
            </div>
          )}
          {!result.caught && shakes.length > 0 && (
            <div className="mt-3 text-[15px] text-paper/80">
              {shakes.length === 1
                ? `The Dump shook you out once, at ${clock(realT(pack, shakes[0]))}, and sold your bag to cash.`
                : `The Dump shook you out ${shakes.length} times and sold your bag to cash each time.`}
            </div>
          )}
          <div className="mt-2 text-[13px] text-paper/60">
            From {usd(pack.bag.startUsd)} · {right}/{result.lanes.length} right calls · {pct((result.finalUsd / pack.bag.startUsd - 1) * 100)}
            {result.coinUsd > 0.5 && <> · {usd(result.coinUsd)} from coins</>}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[12px] text-paper/60">
            <CoinGeckoBadge label="Data by CoinGecko" />
            <span>Every price, pool and trade in this run is real CoinGecko onchain data.</span>
          </div>
        </div>


        <Lesson pack={pack} lanes={result.lanes} hints={result.hints} shakes={shakeTimes} />

        {/* always mounted so the score is saved the moment the run ends; its leaderboard moves into Show more */}
        <BoardSlot.Provider value={{ el: boardEl }}>{cta}</BoardSlot.Provider>

        <button onClick={() => setMore((m) => !m)} aria-expanded={more} className="font-display rounded-full bg-white/10 py-3.5">
          {more ? "SHOW LESS" : "SHOW MORE"}
        </button>

        {more && (
          <>
            {own && <MirrorReport pack={pack} result={result} />}

            {!own && (
              <div className="rise rounded-3xl bg-white/[0.04] p-5 ring-2 ring-gold/70">
                <div className="text-[12px] font-semibold text-paper/65">
                  Wallet <span className="normal-case">{pack.wallet.short}</span> · a signal from public data, not an accusation
                </div>
                <div className="font-display mt-1 text-4xl text-gold">{pack.identity.title}</div>
                <div className="mt-1 text-[15px] text-paper/85">{pack.identity.rule}</div>
                <div className="mt-3 grid gap-1">
                  {pack.identity.receipts.map((r) => (
                    <div key={r.label} className="flex justify-between gap-3 text-[13px]">
                      <span className="text-paper/55">{r.label}</span>
                      <span>{r.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Replay pack={pack} result={result} />

            <div className="rise py-1">
              <div className="mb-2 grid grid-cols-[64px_1fr_1fr_1fr] gap-2 text-[12px] font-semibold text-paper/55">
                <span>Time</span>
                <span>You</span>
                <span>{own ? "Real you" : "Them"}</span>
                <span className="text-right">Price after</span>
              </div>
              {pack.gates.map((g, i) => {
                const mine = result.lanes[i] as Lane | undefined;
                return (
                  <div key={i} className="grid grid-cols-[64px_1fr_1fr_1fr] items-center gap-2 border-t border-white/5 py-2 text-[13px]">
                    <span className="text-paper/60">{clock(g.t).slice(0, 5)}</span>
                    <span className={mine === undefined ? "text-paper/30" : LANE_CLASS[mine]}>
                      {mine === undefined ? "caught" : `${LANE_EMOJI[mine]} ${LANE_NAME[mine]}`} {mine !== undefined && (rights[i] ? "✓" : "")}
                    </span>
                    <span className={LANE_CLASS[g.ghost]}>
                      {LANE_EMOJI[g.ghost]} {LANE_NAME[g.ghost]} {g.ghostUsd > 0 && <span className="text-paper/40">({usd(g.ghostUsd)})</span>}
                    </span>
                    <span className={`text-right ${g.next.changePct >= 0 ? "text-buy" : "text-sell"}`}>{pct(g.next.changePct, 0)}</span>
                  </div>
                );
              })}
            </div>

            {result.lanes.length > 0 && <CrowdCard pack={pack} lanes={result.lanes} shakes={shakeTimes} scoreId={scoreId} isPublic={!own && !/^(own|mine|bag|prac|demo)-/.test(pack.id)} />}

            {/* the leaderboard from the sign step renders here */}
            <div ref={setBoardEl} />

            {train && trainList && (
              <div className="rise rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10">
                <div className="text-[13px] font-bold text-gold">TRAINING · {LEAK_LABEL[train].toUpperCase()}</div>
                <div className="mt-1 text-[17px] font-semibold">
                  {LEAK_LABEL[train]} this run: {trainCount}
                  {trainList.length > 1 && (
                    <span className="text-paper/70">
                      {" "}
                      · first training run {trainList[0]} → now {trainList[trainList.length - 1]}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[13px] text-paper/60">Run your own wallet again after your next real trades to see if it carried over.</p>
                <a href={`/play?train=${train}`} className="font-display mt-3 inline-block rounded-full bg-white/10 px-5 py-2.5 text-sm">
                  TRAIN AGAIN
                </a>
              </div>
            )}

            {title && (
              <div className="rise flex items-baseline justify-between gap-3 border-y border-white/10 py-3">
                <span className="text-[13px] font-semibold text-paper/70">Runner title</span>
                {title.t ? (
                  <span className="text-right">
                    <span className="font-display text-gold">{title.t.name}</span>
                    <span className="block text-[13px] text-paper/60">{title.t.why}</span>
                  </span>
                ) : (
                  <span className="text-[13px] text-paper/70">
                    {TITLE_AFTER - title.runs} more run{TITLE_AFTER - title.runs === 1 ? "" : "s"} to earn yours
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button onClick={onAgain} className="font-display rounded-full bg-white/10 py-3.5">
                PLAY AGAIN
              </button>
              <button onClick={share} className="font-display rounded-full bg-white/10 py-3.5">
                {copied ? "COPIED" : "SHARE"}
              </button>
            </div>
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-paper/60">
              {scoreId && (
                <button onClick={saveImage} className="hover:text-paper">
                  Save the result card →
                </button>
              )}
              <a href={result.mode === "trenches" ? "/play?next=1&mode=trenches" : "/play?next=1"} className="hover:text-paper">
                Another wallet →
              </a>
              <a href={`/proof/${pack.id}`} className="hover:text-paper">
                See the data behind this run →
              </a>
              <a href="/me" className="hover:text-paper">
                Your Trench Profile →
              </a>
              <a href="/report" className="hover:text-paper">
                This week&apos;s report →
              </a>
            </div>
          </>
        )}
        <p className="text-center text-[11px] text-paper/40">
          Simulated on the real price path with slippage from pool depth. No real trades, no money moved.
        </p>
      </div>
    </div>
  );
}

/** Mirror Report: shown first after an own wallet run. Real you against game you, and where the money leaked. */
function MirrorReport({ pack, result }: { pack: RunPack; result: RunResult }) {
  const v = useMemo(() => verdict(pack, pack.id.startsWith("own-") ? "you" : "wallet"), [pack]);
  const leaks = useMemo(() => mirrorLeaks(pack), [pack]);
  const habit = habitTitle(leaks);
  const top = leaks.length ? [...leaks.reduce((m, l) => m.set(l.kind, (m.get(l.kind) ?? 0) + 1), new Map<LeakKind, number>())].sort((a, b) => b[1] - a[1])[0][0] : null;
  return (
    <div className="rise rounded-3xl bg-white/[0.05] p-5 ring-2 ring-gold sm:p-6">
      <div className="text-[13px] font-bold text-gold">MIRROR REPORT · YOUR REAL TRADES</div>
      <div className="mt-2 text-[19px] font-semibold leading-snug sm:text-[22px]">
        Real you: {usd(v.theirUsd)} · Game you: {usd(result.finalUsd)} · You left {usd(v.cost)} on the table.
      </div>
      <div className="mt-3">
        <span className="font-display text-2xl text-gold">{habit.name}</span>
        <span className="ml-2 text-[14px] text-paper/75">{habit.why}</span>
      </div>
      {leaks.length > 0 && (
        <div className="mt-4 space-y-2">
          {leaks.map((l) => (
            <div key={l.gate} className="border-t border-white/10 pt-2 text-[14px] leading-snug">
              <span className="font-semibold">
                {clock(l.t).slice(0, 5)} · {l.text}.
              </span>{" "}
              {l.catcher ? (
                <span className="text-paper/75">
                  📡 A CoinGecko signal showed: {l.catcher.headline}.
                </span>
              ) : (
                <span className="text-paper/50">No signal saw this one coming.</span>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {top && (
          <a href={`/play?train=${top}`} className="font-display rounded-full bg-gold px-5 py-3 text-sm text-ink">
            TRAIN YOUR WEAK SPOT
          </a>
        )}
        <a href={`/api/og/mirror/${pack.id}`} target="_blank" rel="noreferrer" className="font-display rounded-full bg-white/10 px-5 py-3 text-sm">
          SHARE THE MIRROR CARD
        </a>
      </div>
      <p className="mt-3 text-[11px] text-paper/45">Best lanes follow BAGRUNNER&apos;s rules (half the bag per move, real price path). Past trades only, not advice.</p>
    </div>
  );
}
