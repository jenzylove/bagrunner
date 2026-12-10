// The lightest possible wallet connect, for the front door: it only reads your address (no signing, no sign in library).
// Signing a score still goes through Account.tsx, loaded after a run.

export type LiteWallet = "phantom" | "solflare";
type Provider = { connect(): Promise<{ publicKey: { toString(): string } }>; publicKey?: { toString(): string } | null };

function provider(w: LiteWallet): Provider | null {
  if (typeof window === "undefined") return null;
  const g = window as unknown as { phantom?: { solana?: Provider & { isPhantom?: boolean } }; solana?: Provider & { isPhantom?: boolean }; solflare?: Provider & { isSolflare?: boolean } };
  if (w === "phantom") return g.phantom?.solana ?? (g.solana?.isPhantom ? g.solana : null);
  return g.solflare?.isSolflare ? g.solflare : null;
}

export const LITE_LABEL: Record<LiteWallet, string> = { phantom: "Phantom", solflare: "Solflare" };
export const liteWalletsHere = (): LiteWallet[] => (["phantom", "solflare"] as LiteWallet[]).filter((w) => !!provider(w));
export const isPhoneLite = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

type StdWallet = { name: string; features: Record<string, unknown>; accounts?: readonly { address: string }[] };

/** Wallets that announce themselves through Wallet Standard (Phantom, Solflare, Backpack all do). */
function standardWallet(name: string): StdWallet | null {
  if (typeof window === "undefined") return null;
  const found: StdWallet[] = [];
  const api = { register: (...ws: StdWallet[]) => (found.push(...ws), () => {}) };
  try {
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
  } catch {}
  const nav = (window.navigator as unknown as { wallets?: unknown }).wallets;
  if (Array.isArray(nav)) for (const cb of nav) if (typeof cb === "function") try { cb(api); } catch {}
  return found.find((w) => w.name.toLowerCase() === name.toLowerCase() && "standard:connect" in w.features) ?? null;
}

/** Turn a wallet's error into one plain sentence the player can act on. */
export function walletReason(w: LiteWallet, e: unknown): string {
  const n = LITE_LABEL[w];
  const code = (e as { code?: number })?.code;
  const text = String((e as { message?: string })?.message ?? "").toLowerCase();
  if (code === 4001 || text.includes("reject") || text.includes("denied") || text.includes("cancel")) return `You closed the ${n} window. Tap Connect again and approve.`;
  if (code === -32002 || text.includes("pending") || text.includes("already")) return `${n} already has a request waiting. Click the ${n} icon in your browser bar to finish it.`;
  if (text === "timeout") return `${n} did not open. Click the ${n} icon in your browser bar, unlock it, then tap Connect again.`;
  return `${n} did not connect. Unlock ${n} from your browser bar, then tap Connect again.`;
}

const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

/** Connect and return the address. Tries the injected wallet first, then Wallet Standard. Throws a plain sentence. */
export async function walletAddress(w: LiteWallet): Promise<string> {
  const p = provider(w);
  const std = standardWallet(LITE_LABEL[w]);
  if (!p && !std) throw new Error(`${LITE_LABEL[w]} is not in this browser.`);
  let first: unknown = null;
  if (p) {
    try {
      const r = (await withTimeout(p.connect(), 25000)) as { publicKey?: { toString(): string } } | undefined;
      const key = r?.publicKey ?? p.publicKey;
      if (key) return key.toString();
    } catch (e) {
      first = e;
      if ((e as { code?: number })?.code === 4001) throw new Error(walletReason(w, e));
    }
  }
  if (std) {
    try {
      const f = std.features["standard:connect"] as { connect(): Promise<{ accounts: readonly { address: string }[] }> };
      const r = await withTimeout(f.connect(), 25000);
      const a = r.accounts[0]?.address ?? std.accounts?.[0]?.address;
      if (a) return a;
    } catch (e) {
      first = first ?? e;
    }
  }
  throw new Error(walletReason(w, first));
}

/** Ask the wallet for its address. Throws a plain sentence when it does not connect. */
export const connectLite = walletAddress;

/** On a phone, open this page inside the wallet app's browser, where the wallet can connect. */
export function openInWalletLite(w: LiteWallet, path: string) {
  const url = encodeURIComponent(window.location.origin + path);
  const ref = encodeURIComponent(window.location.origin);
  window.location.href = w === "phantom" ? `https://phantom.app/ul/browse/${url}?ref=${ref}` : `https://solflare.com/ul/v1/browse/${url}?ref=${ref}`;
}

/** A stable id for this device, used for a practice bag before any wallet is connected. */
export function deviceId(): string {
  try {
    const k = "bagrunner.device";
    let id = localStorage.getItem(k);
    if (!id) {
      id = `dev-${Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join("")}`;
      localStorage.setItem(k, id);
    }
    return id;
  } catch {
    return "dev-anonymous0000";
  }
}
