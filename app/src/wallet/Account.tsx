"use client";

// Sign in after the first run: Google or email through Privy (a Solana wallet is made silently), or Phantom.
import { PrivyProvider, usePrivy } from "@privy-io/react-auth";
import { useSignTransaction, useWallets } from "@privy-io/react-auth/solana";
import { Transaction } from "@solana/web3.js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type Kind = "phantom" | "privy";
export type Account = { address: string; kind: Kind } | null;

type Ctx = {
  account: Account;
  privyEnabled: boolean;
  connectPhantom: () => Promise<void>;
  loginPrivy: () => void;
  logout: () => Promise<void>;
  signTx: (b64: string) => Promise<string>;
  error: string | null;
};

const AccountCtx = createContext<Ctx | null>(null);
export const useAccount = () => useContext(AccountCtx)!;

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toString(): string };
  connect(o?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  signTransaction(tx: Transaction): Promise<Transaction>;
};
const phantom = (): PhantomProvider | null => {
  const w = window as unknown as { phantom?: { solana?: PhantomProvider }; solana?: PhantomProvider };
  return w.phantom?.solana ?? (w.solana?.isPhantom ? w.solana : null);
};

const KEY = "bagrunner.account";
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

type PrivyHooks = { login: () => void; logout: () => Promise<void>; address: string | null; sign: ((bytes: Uint8Array) => Promise<Uint8Array>) | null };

function PrivyBridge({ onChange }: { onChange: (h: PrivyHooks) => void }) {
  const { login, logout, authenticated } = usePrivy();
  const { wallets } = useWallets();
  const { signTransaction } = useSignTransaction();
  const w = authenticated ? wallets[0] : undefined;
  useEffect(() => {
    onChange({
      login,
      logout,
      address: w?.address ?? null,
      sign: w ? async (bytes) => (await signTransaction({ transaction: bytes, wallet: w, chain: "solana:mainnet" })).signedTransaction : null,
    });
  }, [login, logout, w, signTransaction, onChange]);
  return null;
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
  const [account, setAccount] = useState<Account>(null);
  const [error, setError] = useState<string | null>(null);
  const privy = useRef<PrivyHooks | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Account;
      if (saved?.kind === "phantom") {
        phantom()
          ?.connect({ onlyIfTrusted: true })
          .then((r) => setAccount({ address: r.publicKey.toString(), kind: "phantom" }))
          .catch(() => localStorage.removeItem(KEY));
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (account) localStorage.setItem(KEY, JSON.stringify(account));
  }, [account]);

  const onPrivy = useCallback((h: PrivyHooks) => {
    // keep the latest functions without re-rendering; only an address change updates state
    privy.current = h;
    if (!h.address) return;
    setAccount((a) => (a?.kind === "phantom" || (a?.kind === "privy" && a.address === h.address) ? a : { address: h.address!, kind: "privy" }));
  }, []);

  const connectPhantom = useCallback(async () => {
    setError(null);
    const p = phantom();
    if (!p) {
      // on a phone without the extension, open this page inside Phantom's browser
      if (/Android|iPhone|iPad/i.test(navigator.userAgent)) {
        window.location.href = `https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`;
        return;
      }
      setError("Phantom is not installed in this browser.");
      return;
    }
    try {
      const r = await p.connect();
      setAccount({ address: r.publicKey.toString(), kind: "phantom" });
    } catch {
      setError("Phantom did not connect.");
    }
  }, []);

  const loginPrivy = useCallback(() => {
    setError(null);
    privy.current?.login();
  }, []);

  const logout = useCallback(async () => {
    if (account?.kind === "phantom") await phantom()?.disconnect().catch(() => {});
    if (account?.kind === "privy") await privy.current?.logout().catch(() => {});
    localStorage.removeItem(KEY);
    setAccount(null);
  }, [account]);

  const signTx = useCallback(
    async (txB64: string) => {
      if (!account) throw new Error("Sign in first.");
      if (account.kind === "phantom") {
        const p = phantom();
        if (!p) throw new Error("Phantom is not available.");
        const signed = await p.signTransaction(Transaction.from(unb64(txB64)));
        return b64(signed.serialize({ requireAllSignatures: false, verifySignatures: false }));
      }
      const sign = privy.current?.sign;
      if (!sign) throw new Error("Your wallet is still being set up. Try again in a moment.");
      return b64(await sign(unb64(txB64)));
    },
    [account],
  );

  const value = useMemo<Ctx>(
    () => ({ account, privyEnabled: !!appId, connectPhantom, loginPrivy, logout, signTx, error }),
    [account, appId, connectPhantom, loginPrivy, logout, signTx, error],
  );

  const inner = <AccountCtx.Provider value={value}>{children}</AccountCtx.Provider>;
  if (!appId) return inner;
  return (
    <PrivyProvider
      appId={appId}
      config={{
        loginMethods: ["google", "email"],
        appearance: { theme: "dark", accentColor: "#ffc83d", walletChainType: "solana-only" },
        embeddedWallets: { solana: { createOnLogin: "all-users" } },
      }}
    >
      <PrivyBridge onChange={onPrivy} />
      {inner}
    </PrivyProvider>
  );
}
