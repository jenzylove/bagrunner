"use client";

import { useEffect, useRef, useState } from "react";
import type { RunPack } from "@/pack/types";
import type { Verdict } from "@/pack/verdict";
import { useAccount } from "@/wallet/Account";
import type { RunResult } from "./Game";
import { clearPending, savePending, type Pending } from "./pending";
import { usd } from "./format";

type Entry = { id: string; name: string; finalUsd: number; caught: boolean; memoTx?: string; perfect?: boolean };
type Board = { plays: number; beatThem: number; entries: Entry[] };

// Every message a player can see is a plain sentence written here or by our server, never a raw library error.
class Plain extends Error {}

const post = async <T,>(url: string, body: unknown): Promise<T> => {
  let r: Response;
  try {
    r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Plain("Could not reach BAGRUNNER. Check your connection and try again.");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Plain(typeof j.error === "string" ? j.error : "Something went wrong. Try again.");
  return j as T;
};

const plain = (e: unknown, fallback: string) => {
  if (e instanceof Plain) return e.message;
  const m = e instanceof Error ? e.message.toLowerCase() : "";
  if (m.includes("reject") || m.includes("cancel") || m.includes("denied")) return "Signing was cancelled.";
  return fallback;
};

export function AfterRun({ pack, result, own, onScore, restored }: { pack: RunPack; result: RunResult; own: boolean; onScore?: (id: string) => void; restored?: Pending | null }) {
  const { account, privyEnabled, connectPhantom, loginPrivy, signTx, error: accErr } = useAccount();
  const [score, setScore] = useState<{ id: string; rank: number | null; player: string | null; memoTx?: string } | null>(restored ? { id: restored.scoreId, rank: restored.rank, player: null } : null);
  const [board, setBoard] = useState<Board | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const sent = useRef(false);
  const claimToken = useRef<string | null>(restored?.claimToken ?? null);

  // submit once: the server recomputes the bag from the lanes
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const boardUrl = `/api/board/${result.mode === "trenches" ? `${result.packId}--trenches` : result.packId}`;
    if (own) fetch(`/api/verdict/${pack.id}`).then((r) => r.json()).then(setVerdict).catch(() => {});
    if (restored) {
      // back from Google or email sign in: the score is already saved, only the claim is left
      onScore?.(restored.scoreId);
      fetch(boardUrl).then((r) => r.json()).then(setBoard).catch(() => {});
      return;
    }
    post<{ entry: { id: string; player: string | null }; rank: number | null; claimToken: string }>("/api/score", {
      packId: result.packId,
      timeline: result.timeline,
      claimedUsd: result.finalUsd,
      mode: result.mode,
      player: account?.address ?? null,
    })
      .then((r) => {
        claimToken.current = r.claimToken;
        setScore({ id: r.entry.id, rank: r.rank, player: r.entry.player });
        onScore?.(r.entry.id);
        savePending({ packId: result.packId, mode: result.mode, own, result, scoreId: r.entry.id, claimToken: r.claimToken, rank: r.rank });
      })
      .catch((e) => setMsg(plain(e, "Your score could not be saved. Your run still counts here.")))
      .finally(() => fetch(boardUrl).then((r) => r.json()).then(setBoard).catch(() => {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // signing in after a guest run claims the score
  useEffect(() => {
    if (!account || !score || score.player) return;
    post<{ entry: { player: string } }>("/api/score/claim", { scoreId: score.id, player: account.address, claimToken: claimToken.current })
      .then((r) => {
        setScore((s) => (s ? { ...s, player: r.entry.player } : s));
        clearPending();
        // tidy the address bar after a Google or email round trip
        if (/privy_oauth_/.test(window.location.search)) window.history.replaceState(null, "", window.location.pathname + (result.packId ? `?pack=${result.packId}` : ""));
      })
      .catch(() => {});
  }, [account, score]);

  const signScore = async () => {
    if (!score || !account) return;
    setBusy("sign");
    setMsg(null);
    try {
      const { tx } = await post<{ tx: string }>("/api/memo/prepare", { scoreId: score.id, player: account.address });
      const signed = await signTx(tx);
      const { memoTx } = await post<{ memoTx: string }>("/api/memo/submit", { scoreId: score.id, player: account.address, tx: signed });
      setScore({ ...score, memoTx });
    } catch (e) {
      setMsg(plain(e, "The signature did not go through. Try again."));
    }
    setBusy(null);
  };

  const runOwn = async () => {
    if (!account) return;
    setBusy("own");
    setMsg(null);
    try {
      const { id } = await post<{ id: string }>("/api/own", { address: account.address });
      window.location.href = `/play?pack=${id}&own=1`;
    } catch (e) {
      setMsg(plain(e, "We could not build your run right now. Try again in a minute."));
      setBusy(null);
    }
  };

  const beatPct = board && board.plays ? Math.round((board.beatThem / board.plays) * 100) : null;

  return (
    <div className="flex flex-col gap-3">
      {own && verdict && (
        <div className="glass rise rounded-3xl p-5 ring-2 ring-gold">
          <div className="cond text-[11px] text-gold">YOUR DOLLAR VERDICT · YOUR REAL TRADES</div>
          <p className="mt-2 text-lg font-semibold leading-snug sm:text-xl">{verdict.headline}</p>
          <p className="mt-2 text-sm text-gold">{verdict.habit}</p>
          <div className="mt-3 grid gap-1">
            {verdict.leaks.map((l) => (
              <div key={l.gate} className="text-xs text-paper/70">
                · {l.text}
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-paper/40">
            Best lanes follow BAGRUNNER&apos;s rules (half the bag per move, real price path). Past trades only, not advice.
          </p>
        </div>
      )}

      <div className="glass rise rounded-3xl p-4 sm:p-5">
        <div className="flex items-baseline justify-between cond text-[11px] text-paper/65">
          <span>LEADERBOARD · THIS WALLET DAY</span>
          {board && <span>{board.plays} runs{beatPct !== null ? ` · ${beatPct}% beat them` : ""}</span>}
        </div>
        {score?.rank && <div className="font-display mt-1 text-lg">You are #{score.rank}</div>}
        <div className="mt-2 grid gap-1">
          {(board?.entries ?? []).slice(0, 5).map((e, i) => (
            <div key={e.id} className={`flex justify-between text-xs ${e.id === score?.id ? "text-gold" : "text-paper/70"}`}>
              <span>
                {i + 1}. {e.name} {e.memoTx && <span title="Signed on Solana">✍️</span>} {e.perfect && <span className="text-gold">perfect run</span>}
              </span>
              <span>{e.caught ? `caught · ${usd(e.finalUsd)}` : usd(e.finalUsd)}</span>
            </div>
          ))}
          {!board && <div className="text-xs text-paper/40">Loading…</div>}
        </div>
      </div>

      {!account ? (
        <div className="glass rise rounded-3xl p-5">
          <div className="font-display text-lg">Run again? Save your bag.</div>
          <p className="mt-1 text-xs text-paper/60">Sign in to keep your score on the board and sign it on Solana.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {privyEnabled && (
              <button onClick={loginPrivy} className="font-display rounded-2xl bg-paper py-3 text-sm text-ink">
                Google or email
              </button>
            )}
            <button onClick={connectPhantom} className="font-display rounded-2xl bg-[#ab9ff2] py-3 text-sm text-ink">
              Phantom
            </button>
          </div>
        </div>
      ) : (
        <div className="glass rise rounded-3xl p-5">
          <div className="cond text-[11px] text-paper/65">
            SIGNED IN · <span className="normal-case">{account.address.slice(0, 4)}…{account.address.slice(-4)}</span>
          </div>
          {score?.memoTx ? (
            <a href={`https://solscan.io/tx/${score.memoTx}`} target="_blank" rel="noreferrer" className="mt-2 block text-sm text-buy underline">
              Score signed on Solana. View the memo transaction →
            </a>
          ) : (
            <button onClick={signScore} disabled={!score || busy !== null} className="font-display mt-3 w-full rounded-2xl bg-white/10 py-3 text-sm disabled:opacity-40">
              {busy === "sign" ? "Signing…" : "Sign my score on Solana"}
            </button>
          )}
          {!own && (
            <button onClick={runOwn} disabled={busy !== null} className="font-display mt-2 w-full rounded-2xl bg-gold py-4 text-ink disabled:opacity-60">
              {busy === "own" ? "Reading your last 3 days from CoinGecko…" : "Now run your own wallet"}
            </button>
          )}
          <p className="mt-2 text-[10px] text-paper/40">Signed scores rank first and show your wallet. Signing is free for you: it proves who played, and the server checks the number.</p>
        </div>
      )}
      {(msg || accErr) && <p className="text-center text-xs text-sell">{msg ?? accErr}</p>}
    </div>
  );
}
