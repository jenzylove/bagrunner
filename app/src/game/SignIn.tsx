"use client";

// Connect a wallet first: Solana is the front door, not an option. Phantom or Solflare in this browser,
// on Android the system picker of installed wallets, or on iPhone this run opens inside the wallet app. Google stays as a small fallback for people with no wallet.
import { useState } from "react";
import { isPhone, mobileAdapterHere, openInWallet, useAccount, WALLET_LABEL, walletsHere, type WalletName } from "@/wallet/Account";

const WALLET_STYLE: Record<WalletName, string> = { phantom: "bg-[#ab9ff2] text-ink", solflare: "bg-[#fc7227] text-ink" };

export function SignIn({ title, note, handoff }: { title: string; note: string; handoff: string | null }) {
  const { privyEnabled, connectWallet, loginPrivy, error } = useAccount();
  const [here] = useState<WalletName[]>(() => (typeof window === "undefined" ? [] : walletsHere()));
  const [android] = useState(() => mobileAdapterHere());
  const phone = typeof window !== "undefined" && isPhone() && !android;

  return (
    <div className="glass rise rounded-3xl p-5">
      <div className="font-display text-lg">{title}</div>
      <p className="mt-1 text-xs text-paper/60">{note}</p>

      <div className="mt-3 grid gap-2">
        {here.length > 0 ? (
          here.map((w) => (
            <button key={w} onClick={() => connectWallet(w)} className={`font-display rounded-2xl py-3.5 text-sm ${WALLET_STYLE[w]}`}>
              Connect {WALLET_LABEL[w]}
            </button>
          ))
        ) : android ? (
          <>
            {/* Phantom first, opened in its own browser: a normal connect, no warning about an unverified app */}
            <button onClick={() => openInWallet("phantom", handoff ?? window.location.pathname + window.location.search)} className={`font-display rounded-2xl py-3.5 text-sm ${WALLET_STYLE.phantom}`}>
              Connect Phantom
            </button>
            <button onClick={() => connectWallet("mobile")} className="rounded-2xl py-2.5 text-[13px] text-paper/70 underline decoration-white/20 underline-offset-4">
              Use another Solana wallet
            </button>
          </>
        ) : phone && handoff ? (
          (["phantom", "solflare"] as WalletName[]).map((w) => (
            <button key={w} onClick={() => openInWallet(w, handoff)} className={`font-display rounded-2xl py-3.5 text-sm ${WALLET_STYLE[w]}`}>
              Connect {WALLET_LABEL[w]}
            </button>
          ))
        ) : (
          <p className="text-[13px] text-paper/80">
            No Solana wallet in this browser. Add{" "}
            <a className="text-gold underline" href="https://phantom.com/download" target="_blank" rel="noreferrer">
              Phantom
            </a>{" "}
            or{" "}
            <a className="text-gold underline" href="https://solflare.com/download" target="_blank" rel="noreferrer">
              Solflare
            </a>
            , then come back.
          </p>
        )}
        {error && (
          <p role="alert" className="text-center text-[13px] text-sell">
            {error}
          </p>
        )}
        {phone && handoff && here.length === 0 && <p className="text-center text-[11px] text-paper/50">This run opens inside the wallet app, ready to save.</p>}
        {privyEnabled && (
          <button onClick={loginPrivy} className="mt-1 text-[12px] text-paper/55 underline decoration-white/20 underline-offset-4 hover:text-paper">
            No wallet yet? Make one free with Google
          </button>
        )}
      </div>
    </div>
  );
}
