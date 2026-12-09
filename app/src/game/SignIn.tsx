"use client";

// Sign in, in two steps: one Sign in button, then Google or a wallet. On a phone without a wallet in the
// browser, the wallet choice opens this run inside the wallet app instead of sending anyone to a store.
import { useState } from "react";
import { isPhone, openInWallet, useAccount, WALLET_LABEL, walletsHere, type WalletName } from "@/wallet/Account";

const WALLET_STYLE: Record<WalletName, string> = { phantom: "bg-[#ab9ff2] text-ink", solflare: "bg-[#fc7227] text-ink" };

export function SignIn({ title, note, handoff }: { title: string; note: string; handoff: string | null }) {
  const { privyEnabled, connectWallet, loginPrivy } = useAccount();
  const [step, setStep] = useState<"start" | "choose" | "wallet">("start");
  const [here] = useState<WalletName[]>(() => (typeof window === "undefined" ? [] : walletsHere()));
  const phone = typeof window !== "undefined" && isPhone();

  return (
    <div className="glass rise rounded-3xl p-5">
      <div className="font-display text-lg">{title}</div>
      <p className="mt-1 text-xs text-paper/60">{note}</p>

      {step === "start" && (
        <button onClick={() => setStep("choose")} className="font-display mt-3 w-full rounded-2xl bg-gold py-3.5 text-ink">
          Sign in
        </button>
      )}

      {step === "choose" && (
        <div className="mt-3 grid gap-2">
          {privyEnabled && (
            <button onClick={loginPrivy} className="font-display flex items-center justify-center gap-2 rounded-2xl bg-paper py-3.5 text-sm text-ink">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[13px] font-bold text-[#4285f4]">G</span>
              Continue with Google or email
            </button>
          )}
          <button onClick={() => setStep("wallet")} className="font-display rounded-2xl bg-white/10 py-3.5 text-sm ring-1 ring-white/20">
            Connect a wallet
          </button>
          {privyEnabled && <p className="text-center text-[11px] text-paper/50">No wallet yet? Google makes one for you, free.</p>}
        </div>
      )}

      {step === "wallet" && (
        <div className="mt-3 grid gap-2">
          {here.length > 0 ? (
            here.map((w) => (
              <button key={w} onClick={() => connectWallet(w)} className={`font-display rounded-2xl py-3.5 text-sm ${WALLET_STYLE[w]}`}>
                Connect {WALLET_LABEL[w]}
              </button>
            ))
          ) : phone && handoff ? (
            <>
              <p className="text-[13px] text-paper/80">On a phone, your wallet lives in its app. Pick yours and this run opens inside it, ready to save.</p>
              {(["phantom", "solflare"] as WalletName[]).map((w) => (
                <button key={w} onClick={() => openInWallet(w, handoff)} className={`font-display rounded-2xl py-3.5 text-sm ${WALLET_STYLE[w]}`}>
                  Open in {WALLET_LABEL[w]}
                </button>
              ))}
            </>
          ) : (
            <p className="text-[13px] text-paper/80">
              No wallet found in this browser. Add the{" "}
              <a className="text-gold underline" href="https://phantom.com/download" target="_blank" rel="noreferrer">
                Phantom
              </a>{" "}
              or{" "}
              <a className="text-gold underline" href="https://solflare.com/download" target="_blank" rel="noreferrer">
                Solflare
              </a>{" "}
              extension, or sign in with Google instead.
            </p>
          )}
          <button onClick={() => setStep("choose")} className="mt-1 text-[12px] text-paper/50">
            ← Back
          </button>
        </div>
      )}
    </div>
  );
}
