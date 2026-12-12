// Identity reveal, shown after the finish. Hindsight is allowed here; every card shows its numbers.
import type { Identity } from "./types";

export type IdentityInputs = {
  wallet: string;
  developer: string | null; // token developer address from CoinGecko token info
  pnl: { realizedUsd: number; unrealizedUsd: number; tokens: number } | null;
  recentTradeTimes: number[]; // the wallet's latest trades on any token
  dayTradeTimes?: number[]; // the wallet's trades on this token during the run's day
  startUsd: number;
  finalUsd: number;
  buyPrices: number[]; // prices the wallet bought at during the day
  dayHigh: number;
};

/**
 * A wallet on a timer: most of its trades land in the same one minute slot of a fixed cycle
 * (every 5, 10, 15, 30 or 60 minutes). People do not trade like that; schedulers and DCA bots do.
 * Returns the cycle in minutes, or null.
 */
export function timerCycle(times: number[]): number | null {
  if (times.length < 8) return null;
  for (const period of [3600, 1800, 900, 600, 300]) { // longest first: a 30 minute cadence also fits a 5 minute cycle
    const phases = times.map((t) => ((t % period) + period) % period).sort((a, b) => a - b);
    for (let i = 0; i < phases.length; i++) {
      // how many phases fall in the 60 s slot starting at this one (wrapping around the cycle)
      const inSlot = phases.filter((x) => (x - phases[i] + period) % period <= 60).length;
      if (inSlot / phases.length >= 0.8) return period / 60;
    }
  }
  return null;
}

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
  const cycle = timerCycle(p.dayTradeTimes ?? []);
  if (cycle) {
    return {
      kind: "bot",
      title: "A Bot",
      rule: `Traded on a timer: most trades landed in the same minute of every ${cycle} minute cycle.`,
      receipts: [{ label: "Trades that day", value: String(p.dayTradeTimes!.length) }, { label: "Cycle", value: `every ${cycle} minutes` }, dayLine],
    };
  }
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

  if (p.pnl && p.pnl.realizedUsd >= 25000) {
    return {
      kind: "legend",
      title: "Legend",
      rule: "Over $25,000 in realised profit on Solana.",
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
