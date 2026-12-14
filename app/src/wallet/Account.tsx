"use client";

// Sign in after a run: Google or email through Privy (a Solana wallet is made silently), or a wallet
// (Phantom or Solflare). On Android, the Mobile Wallet Adapter opens the system picker of installed wallets.
// On iPhone a wallet only exists inside its own app, so we open this page there.
import { PrivyProvider, usePrivy } from "@privy-io/react-auth";
import { useSignTransaction, useWallets } from "@privy-io/react-auth/solana";
import { Transaction } from "@solana/web3.js";
import { walletAddress } from "@/wallet/lite";
import { connectMobile, forgetMobile, isAndroid, signMobile } from "@/wallet/mobile";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type WalletName = "phantom" | "solflare";
/** "mobile" is any Android wallet reached through the Mobile Wallet Adapter (Phantom, Jupiter, Solflare...). */
export type Connector = WalletName | "mobile";
type Kind = Connector | "privy";
export type Account = { address: string; kind: Kind } | null;

type Ctx = {
  account: Account;
  privyEnabled: boolean;
  connectWallet: (w: Connector) => Promise<void>;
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
const solflare = (): PhantomProvider | null => {
  const w = window as unknown as { solflare?: PhantomProvider & { isSolflare?: boolean } };
  return w.solflare?.isSolflare ? w.solflare : null;
};
const provider = (w: WalletName) => (w === "phantom" ? phantom() : solflare());

/** Wallets present in this browser (a desktop extension, or a wallet app's own browser). */
export const walletsHere = (): WalletName[] => (["phantom", "solflare"] as WalletName[]).filter((w) => !!provider(w));
/** Android with no wallet in the page: use the system wallet picker instead of a wallet's own browser. */
export const mobileAdapterHere = () => typeof window !== "undefined" && isAndroid() && walletsHere().length === 0;
export const isPhone = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
/** Open a page of this site inside the wallet app's browser (works when the app is installed). */
export const openInWallet = (w: WalletName, path: string) => {
  const url = encodeURIComponent(window.location.origin + path);
  const ref = encodeURIComponent(window.location.origin);
  // on Android an intent names the Phantom app itself, so an in app browser (X, Telegram) opens Phantom instead of the store
  if (w === "phantom" && isAndroid()) {
    const fallback = encodeURIComponent("https://phantom.com/download");
    window.location.href = `intent://phantom.app/ul/browse/${url}?ref=${ref}#Intent;scheme=https;package=app.phantom;S.browser_fallback_url=${fallback};end`;
    return;
  }
  window.location.href = w === "phantom" ? `https://phantom.app/ul/browse/${url}?ref=${ref}` : `https://solflare.com/ul/v1/browse/${url}?ref=${ref}`;
};
export const WALLET_LABEL: Record<WalletName, string> = { phantom: "Phantom", solflare: "Solflare" };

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
      if (saved?.kind === "solflare") localStorage.removeItem(KEY); // Solflare asks again each visit
      // an Android wallet keeps its authorization token; it is reused when the next signature is asked for
      if (saved?.kind === "mobile" && saved.address) Promise.resolve(saved).then(setAccount);
    } catch {}
  }, []);

  useEffect(() => {
    if (account) localStorage.setItem(KEY, JSON.stringify(account));
  }, [account]);

  const onPrivy = useCallback((h: PrivyHooks) => {
    // keep the latest functions without re-rendering; only an address change updates state
    privy.current = h;
    if (!h.address) return;
    setAccount((a) => (a?.kind === "phantom" || a?.kind === "solflare" || a?.kind === "mobile" || (a?.kind === "privy" && a.address === h.address) ? a : { address: h.address!, kind: "privy" }));
  }, []);

  const connectWallet = useCallback(async (w: Connector) => {
    setError(null);
    try {
      setAccount({ address: w === "mobile" ? await connectMobile() : await walletAddress(w), kind: w });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const loginPrivy = useCallback(() => {
    setError(null);
    privy.current?.login();
  }, []);

  const logout = useCallback(async () => {
    if (account?.kind === "phantom" || account?.kind === "solflare") await provider(account.kind)?.disconnect().catch(() => {});
    if (account?.kind === "privy") await privy.current?.logout().catch(() => {});
    if (account?.kind === "mobile") forgetMobile(); // dropping the token is enough; no need to open the wallet
    localStorage.removeItem(KEY);
    setAccount(null);
  }, [account]);

  const signTx = useCallback(
    async (txB64: string) => {
      if (!account) throw new Error("Sign in first.");
      if (account.kind === "mobile") return signMobile(txB64, account.address);
      if (account.kind === "phantom" || account.kind === "solflare") {
        const p = provider(account.kind);
        if (!p) throw new Error(`${WALLET_LABEL[account.kind]} is not available.`);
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
    () => ({ account, privyEnabled: !!appId, connectWallet, loginPrivy, logout, signTx, error: account ? null : error }),
    // a connect error only matters while no wallet is connected; a later success clears it from view
    [account, appId, connectWallet, loginPrivy, logout, signTx, error],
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
