// Android wallets through the Solana Mobile Wallet Adapter: Android shows its own picker of the
// installed wallets (Phantom, Jupiter, Solflare and others). Loaded only on demand, in the browser,
// so the desktop bundle and the server render never pull it in.
import { PublicKey, Transaction } from "@solana/web3.js";

const TOKEN_KEY = "bagrunner.mwa";
const CHAIN = "solana:mainnet";

type Saved = { token: string; address: string; b64: string };

/** True on Android Chrome (or any Android browser) with no wallet injected into the page. */
export const isAndroid = () => typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);

const identity = () => ({ name: "BAGRUNNER", uri: window.location.origin, icon: "icon.png" });
const load = () => import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");

function saved(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}
const save = (s: Saved) => {
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(s));
  } catch {}
};
export const forgetMobile = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
};

const toBase58 = (b64: string) => new PublicKey(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))).toBase58();

/** Turn any adapter failure into one plain sentence. Never shows a code. */
function reason(e: unknown, action: "connect" | "sign"): string {
  const code = String((e as { code?: string | number })?.code ?? "");
  if (code === "ERROR_WALLET_NOT_FOUND") return "No Solana wallet app answered. Install Phantom or Solflare, then try again.";
  if (code === "ERROR_SECURE_CONTEXT_REQUIRED" || code === "ERROR_BROWSER_NOT_SUPPORTED") return "This browser cannot reach your wallet. Open the game in Chrome and try again.";
  if (code === "ERROR_ASSOCIATION_CANCELLED" || code === "ERROR_SESSION_CLOSED" || code === "-1" || code === "-3")
    return action === "connect" ? "You closed the wallet. Tap Connect again and approve." : PHANTOM_TIP;
  return action === "connect" ? "The wallet did not connect. Try again." : PHANTOM_TIP;
}

/** Phantom refuses to sign for a website reached through the Android wallet list; inside Phantom's own browser it signs. */
const PHANTOM_TIP = "The wallet did not sign. On Phantom, tap Switch wallet, then Connect Phantom to open the game inside Phantom.";

type Auth = { accounts: readonly { address: string }[]; auth_token: string };

/** Open the Android wallet picker and return the chosen wallet's address (base58). Throws a plain sentence. */
export async function connectMobile(): Promise<string> {
  try {
    const { transact } = await load();
    const r = (await transact((w) => w.authorize({ chain: CHAIN, identity: identity() }))) as Auth;
    const b64 = r.accounts[0]?.address;
    if (!b64) throw new Error("no account");
    const address = toBase58(b64);
    save({ token: r.auth_token, address, b64 });
    return address;
  } catch (e) {
    throw new Error(reason(e, "connect"));
  }
}

/** Sign a base64 legacy transaction with the connected Android wallet and return it base64, other signatures kept. */
export async function signMobile(txB64: string, address: string): Promise<string> {
  const s = saved();
  try {
    const { transact } = await load();
    const tx = Transaction.from(Uint8Array.from(atob(txB64), (c) => c.charCodeAt(0)));
    const signed = await transact(async (w) => {
      let r: Auth;
      try {
        // reuse the stored authorization so the wallet does not ask to connect again
        r = (await w.authorize({ chain: CHAIN, identity: identity(), auth_token: s?.token })) as Auth;
      } catch {
        r = (await w.authorize({ chain: CHAIN, identity: identity() })) as Auth;
      }
      const b64 = r.accounts[0]?.address;
      if (!b64 || toBase58(b64) !== address) throw new Error("wrong account");
      save({ token: r.auth_token, address, b64 });
      const [out] = await w.signTransactions({ transactions: [tx] });
      return out;
    });
    const bytes = signed.serialize({ requireAllSignatures: false, verifySignatures: false });
    return btoa(String.fromCharCode(...bytes));
  } catch (e) {
    if ((e as Error)?.message === "wrong account") throw new Error("That wallet is not the one you signed in with. Sign out and connect again.");
    throw new Error(reason(e, "sign"));
  }
}
