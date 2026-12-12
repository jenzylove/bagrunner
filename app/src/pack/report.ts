// The market half of the weekly Trench Report: what the real wallet days of the week show, from CoinGecko data only. Pure, unit tested.
import { bagUsd, priceBefore } from "./build";
import { MOMENT_KINDS, momentOf, type MomentKind } from "./moments";
import type { PlayersHalf } from "./profile";
import type { IdentityKind, RunPack } from "./types";

export type SignalRead = { kind: MomentKind; moments: number; fell: number; rose: number; flat: number; avgMovePct: number };

export type MarketHalf = {
  wallets: number;
  identities: Partial<Record<IdentityKind, number>>;
  holdWon: number; // wallet days where doing nothing (keeping the starting bag, often all cash) beat the real trades
  traderMoves: number;
  traderRight: number;
  signals: SignalRead[];
  worst: { packId: string; symbol: string; wallet: string; identity: string; lostUsd: number; lostPct: number } | null;
  moments: number;
};

export function marketHalf(packs: RunPack[]): MarketHalf | null {
  if (!packs.length) return null;
  const identities: Partial<Record<IdentityKind, number>> = {};
  const sig = new Map<MomentKind, { n: number; fell: number; rose: number; flat: number; move: number }>();
  let holdWon = 0;
  let traderMoves = 0;
  let traderRight = 0;
  let moments = 0;
  let worst: MarketHalf["worst"] = null;
  for (const p of packs) {
    identities[p.identity.kind] = (identities[p.identity.kind] ?? 0) + 1;
    const hold = bagUsd({ tokens: p.bag.tokens, cash: p.bag.cash }, priceBefore(p.prices, p.window.end));
    const theirs = p.ghost.final.usd;
    if (hold > theirs) holdWon++;
    const lost = hold - theirs;
    if (lost > 0 && (!worst || lost / (p.bag.startUsd || 1) > worst.lostPct / 100))
      worst = { packId: p.id, symbol: p.token.symbol, wallet: p.wallet.short, identity: p.identity.title, lostUsd: Math.round(lost), lostPct: Math.round((lost / (p.bag.startUsd || 1)) * 100) };
    for (const g of p.gates) {
      moments++;
      if (g.kind === "wallet" && g.ghost !== 0) {
        traderMoves++;
        if (g.ghost === g.best) traderRight++;
      }
      const k = momentOf(p, g);
      const s = sig.get(k) ?? { n: 0, fell: 0, rose: 0, flat: 0, move: 0 };
      s.n++;
      if (g.best === -1) s.fell++;
      else if (g.best === 1) s.rose++;
      else s.flat++;
      s.move += g.next.changePct;
      sig.set(k, s);
    }
  }
  const signals: SignalRead[] = MOMENT_KINDS.filter((k) => sig.has(k)).map((k) => {
    const s = sig.get(k)!;
    return { kind: k, moments: s.n, fell: s.fell, rose: s.rose, flat: s.flat, avgMovePct: Math.round((s.move / s.n) * 10) / 10 };
  });
  return { wallets: packs.length, identities, holdWon, traderMoves, traderRight, signals: signals.sort((a, b) => b.moments - a.moments), worst, moments };
}

/** The one line the week leads with: the strongest finding with enough data behind it. */
export function headlineOf(m: MarketHalf | null, pl: PlayersHalf | null): string | null {
  const lines: { score: number; text: string }[] = [];
  if (pl?.trap && pl.trap.accuracy < 50)
    lines.push({ score: 100 - pl.trap.accuracy, text: `Players got "${TRAP_NAME[pl.trap.kind]}" right only ${pl.trap.accuracy}% of the time.` });
  if (m && m.wallets >= 3 && m.holdWon / m.wallets >= 0.5) lines.push({ score: Math.round((m.holdWon / m.wallets) * 100), text: `Trading left ${m.holdWon} of ${m.wallets} real wallets worse off than doing nothing this week.` });
  if (m && m.traderMoves >= 10) lines.push({ score: 100 - Math.round((m.traderRight / m.traderMoves) * 100), text: `Real wallets called ${m.traderRight} of ${m.traderMoves} moves right this week.` });
  return lines.sort((a, b) => b.score - a.score)[0]?.text ?? null;
}

const TRAP_NAME: Record<MomentKind, string> = {
  whales_selling: "whales selling",
  whales_buying: "whales buying",
  bot_pump: "bot pumps",
  real_buyers: "real buyers piling in",
  sellers_rush: "sellers rushing out",
  exit_thinning: "liquidity being pulled",
  smart_selling: "winners selling",
  smart_buying: "winners buying",
  after_drop: "a fresh drop",
  after_pump: "a fresh pump",
  quiet: "quiet moments",
};
