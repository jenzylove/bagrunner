// Identity reveal, shown after the finish. Hindsight is allowed here; every card shows its numbers.
import type { Identity } from "./types";

export type IdentityInputs = {
  wallet: string;
  developer: string | null; // token developer address from CoinGecko token info
  pnl: { realizedUsd: number; unrealizedUsd: number; tokens: number } | null;
  recentTradeTimes: number[]; // the wallet's latest trades on any token
  startUsd: number;
  finalUsd: number;
  buyPrices: number[]; // prices the wallet bought at during the day
  dayHigh: number;
};

const usd = (x: number) => `${x < 0 ? "-" : ""}$${Math.abs(x).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

export function identify(p: IdentityInputs): Identity {
  const ret = p.startUsd > 0 ? (p.finalUsd / p.startUsd - 1) * 100 : 0;
  const dayLine = { label: "Their day", value: `${usd(p.startUsd)} to ${usd(p.finalUsd)} (${ret >= 0 ? "+" : ""}${ret.toFixed(1)}%)` };

  if (p.developer && p.developer === p.wallet) {
    return {
      kind: "dev",
      title: "The Dev",
      rule: "This wallet created the token.",
      receipts: [{ label: "Token developer (CoinGecko token info)", value: "Matches this wallet" }, dayLine],
    };
  }

  const ts = [...p.recentTradeTimes].sort((a, b) => a - b);
  const spanH = ts.length > 1 ? (ts[ts.length - 1] - ts[0]) / 3600 : Infinity;
  const perHour = ts.length > 1 && spanH > 0 ? ts.length / spanH : 0;
  if ((p.pnl && p.pnl.tokens >= 2000) || (ts.length >= 100 && perHour >= 50)) {
    return {
      kind: "bot",
      title: "A Bot",
      rule: "Traded far faster and wider than a person can.",
      receipts: [
        { label: "Tokens traded, all time", value: p.pnl ? p.pnl.tokens.toLocaleString("en-US") : "Unknown" },
        { label: "Trades per hour, latest", value: perHour ? perHour.toFixed(0) : "Unknown" },
        dayLine,
      ],
    };
  }

  if ((p.pnl && p.pnl.realizedUsd >= 25000) || ret >= 30) {
    return {
      kind: "legend",
      title: "Legend",
      rule: p.pnl && p.pnl.realizedUsd >= 25000 ? "Over $25,000 in realised profit on Solana." : "Grew the bag 30% or more in this one day.",
      receipts: [{ label: "Realised profit, all time (Solana)", value: p.pnl ? usd(p.pnl.realizedUsd) : "Unknown" }, dayLine],
    };
  }

  const nearTop = p.dayHigh > 0 && p.buyPrices.some((b) => b >= p.dayHigh * 0.85);
  if (ret <= -20 || (nearTop && ret < 0)) {
    return {
      kind: "exit",
      title: "Exit Liquidity",
      rule: nearTop ? "Bought within 15% of the day's top and ended down." : "Lost 20% or more of the bag in one day.",
      receipts: [
        { label: "Highest price they paid", value: p.buyPrices.length ? `$${Math.max(...p.buyPrices).toPrecision(3)}` : "No buys" },
        { label: "The day's top", value: `$${p.dayHigh.toPrecision(3)}` },
        dayLine,
      ],
    };
  }

  return {
    kind: "trader",
    title: "The Trader",
    rule: "None of the other signals fired. A regular trader on a regular day.",
    receipts: [{ label: "Realised profit, all time (Solana)", value: p.pnl ? usd(p.pnl.realizedUsd) : "Unknown" }, dayLine],
  };
}
