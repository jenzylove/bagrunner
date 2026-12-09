"use client";

// A finished run opened inside a wallet app (or any browser): connect, save it to the wallet, sign it, run your own.
import Link from "next/link";
import { useEffect, useState } from "react";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { SignIn } from "@/game/SignIn";
import { AccountProvider, useAccount } from "@/wallet/Account";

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
  return m.includes("reject") || m.includes("cancel") || m.includes("denied") ? "Signing was cancelled." : fallback;
};

function Claim({ scoreId, token, packId }: { scoreId: string; token: string; packId: string }) {
  const { account, signTx, error: accErr } = useAccount();
  const [claimed, setClaimed] = useState(false);
  const [memoTx, setMemoTx] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!account || claimed || !scoreId) return;
    post("/api/score/claim", { scoreId, player: account.address, claimToken: token })
      .then(() => setClaimed(true))
      .catch((e) => setMsg(plain(e, "We could not save this run to your wallet.")));
  }, [account, claimed, scoreId, token]);

  const sign = async () => {
    if (!account) return;
    setBusy("sign");
    setMsg(null);
    try {
      const { tx } = await post<{ tx: string }>("/api/memo/prepare", { scoreId, player: account.address });
      const signed = await signTx(tx);
      const r = await post<{ memoTx: string }>("/api/memo/submit", { scoreId, player: account.address, tx: signed });
      setMemoTx(r.memoTx);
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

  if (!scoreId) {
    return (
      <div className="text-center">
        <p className="font-display text-2xl">No run to save here.</p>
        <Link href="/" className="font-display mt-6 inline-block rounded-full bg-gold px-8 py-3 text-ink">Play BAGRUNNER</Link>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <div className="text-center">
        <div className="font-display text-2xl">Your run</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/og/score/${scoreId}`} alt="Your run card" className="mt-3 w-full rounded-2xl ring-1 ring-white/10" />
      </div>
      {!account ? (
        <SignIn title="Save it to your wallet" note="Connect to put this score on the board under your wallet." handoff={null} />
      ) : (
        <div className="glass rounded-3xl p-5">
          <div className="cond text-[11px] text-paper/65">
            SIGNED IN · <span className="normal-case">{account.address.slice(0, 4)}…{account.address.slice(-4)}</span>
          </div>
          <p className="mt-2 text-sm text-paper/80">{claimed ? "Saved. This run is on the board under your wallet." : "Saving your run…"}</p>
          {memoTx ? (
            <a href={`https://solscan.io/tx/${memoTx}`} target="_blank" rel="noreferrer" className="mt-2 block text-sm text-buy underline">
              Score signed on Solana. View the memo transaction →
            </a>
          ) : (
            <button onClick={sign} disabled={!claimed || busy !== null} className="font-display mt-3 w-full rounded-2xl bg-white/10 py-3 text-sm disabled:opacity-40">
              {busy === "sign" ? "Saving…" : "Save my score on Solana (free)"}
            </button>
          )}
          <button onClick={runOwn} disabled={busy !== null} className="font-display mt-2 w-full rounded-2xl bg-gold py-4 text-ink disabled:opacity-60">
            {busy === "own" ? "Reading your last 3 days from CoinGecko…" : "Now run your own wallet"}
          </button>
          {packId && (
            <Link href={`/play?pack=${encodeURIComponent(packId)}`} className="mt-3 block text-center text-[12px] text-paper/60 underline">
              Run this wallet day again
            </Link>
          )}
        </div>
      )}
      {(msg || accErr) && <p className="text-center text-xs text-sell">{msg ?? accErr}</p>}
      <div className="flex justify-center">
        <CoinGeckoBadge />
      </div>
    </div>
  );
}

export default function ClaimClient(props: { scoreId: string; token: string; packId: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <AccountProvider>
        <Claim {...props} />
      </AccountProvider>
    </main>
  );
}
