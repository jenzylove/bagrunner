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

/** Ask the wallet for its address. Throws a plain sentence when the person says no. */
export async function connectLite(w: LiteWallet): Promise<string> {
  const p = provider(w);
  if (!p) throw new Error(`${LITE_LABEL[w]} is not in this browser.`);
  try {
    const r = await p.connect();
    return r.publicKey.toString();
  } catch {
    throw new Error("The wallet did not connect. Try again.");
  }
}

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
