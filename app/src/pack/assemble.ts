// Turns raw CoinGecko inputs for one wallet day into a Run Pack. Pure: no network.
import { bagUsd, clusterTrades, drama, labelGates, planGates, priceBefore, priceSeries, replayTrades, round2, shortAddr, startBag } from "./build";
import { hintsFor } from "./hints";
import { identify } from "./identity";
import type { Candle, LiquidityEvent, Rules, RunPack, Trade } from "./types";
import { DEFAULT_RULES } from "./types";

export type RawDay = {
  wallet: string;
  token: { address: string; symbol: string; name: string; image: string | null; developer: string | null };
  pool: { address: string; dex: string; name: string; reserveUsd: number };
  window: { start: number; end: number };
  candles: Candle[];
  walletTrades: Trade[]; // the wallet's trades on this token (any time; filtered to the window here)
  marketTrades: Trade[]; // token trades fetched for the hint windows
  holders: [number, number][];
  liquidity: LiquidityEvent[] | null;
  pnl: { realizedUsd: number; unrealizedUsd: number; tokens: number } | null;
  recentTradeTimes: number[];
  builtAt: number;
};

/** First pass, before market trades are fetched: which gates will this day have? */
export function planDay(raw: Pick<RawDay, "walletTrades" | "candles" | "window">, rules: Rules = DEFAULT_RULES) {
  const inWin = raw.walletTrades.filter((x) => x.t >= raw.window.start && x.t < raw.window.end);
  const clusters = clusterTrades(inWin, rules.clusterMinutes);
  const s = priceSeries(raw.candles, raw.window.start, raw.window.end);
  return { clusters, series: s, plans: planGates(clusters, s, raw.window, rules) };
}

export function assemble(raw: RawDay, rules: Rules = DEFAULT_RULES): RunPack {
  const { series: s, plans } = planDay(raw, rules);
  const dayTrades = raw.walletTrades.filter((x) => x.t >= raw.window.start && x.t < raw.window.end).sort((a, b) => a.t - b.t);
  if (!dayTrades.length) throw new Error("no wallet trades in the window");
  if (plans.length < 3) throw new Error(`only ${plans.length} gates in the window`);

  const labelled = labelGates(plans, s, raw.window, rules);
  const gates = labelled.map((g) => ({
    ...g,
    hints: hintsFor({ gateT: g.t, wallet: raw.wallet, trades: raw.marketTrades, holders: raw.holders, liquidity: raw.liquidity, rules }),
  }));

  const bag0 = startBag(dayTrades);
  const startPrice = priceBefore(s, raw.window.start + 60);
  const startUsd = bagUsd(bag0, startPrice);
  const ghostFinal = replayTrades(bag0, dayTrades);
  const endPrice = priceBefore(s, raw.window.end);
  const ghostUsd = bagUsd(ghostFinal, endPrice);

  const identity = identify({
    wallet: raw.wallet,
    developer: raw.token.developer,
    pnl: raw.pnl,
    recentTradeTimes: raw.recentTradeTimes,
    dayTradeTimes: dayTrades.map((x) => x.t),
    startUsd,
    finalUsd: ghostUsd,
    buyPrices: dayTrades.filter((x) => x.side === "buy").map((x) => x.price),
    dayHigh: Math.max(...s.close),
  });

  const day = new Date(raw.window.start * 1000).toISOString().slice(0, 10);
  return {
    v: 1,
    id: `${raw.wallet.slice(0, 6)}-${raw.token.symbol.replace(/[^a-z0-9]/gi, "").slice(0, 10).toLowerCase() || "token"}-${day}`,
    builtAt: raw.builtAt,
    wallet: { address: raw.wallet, short: shortAddr(raw.wallet) },
    token: { address: raw.token.address, symbol: raw.token.symbol, name: raw.token.name, image: raw.token.image },
    pool: raw.pool,
    window: raw.window,
    prices: { ...s, close: s.close.map(sig), vol: s.vol.map((v) => Math.round(v)) },
    bag: {
      tokens: bag0.tokens,
      cash: round2(bag0.cash),
      startPrice,
      startUsd: round2(startUsd),
      tokenPct: startUsd > 0 ? Math.round(((bag0.tokens * startPrice) / startUsd) * 100) : 0,
    },
    rules,
    gates,
    ghost: { trades: dayTrades, final: { ...ghostFinal, usd: round2(ghostUsd) } },
    identity,
    drama: drama({ gates: labelled, startUsd, ghostUsd, s }),
    sources: [
      "GET /onchain/networks/solana/wallets/{wallet}/trades",
      "GET /onchain/wallets/{wallet}/pnl",
      "GET /onchain/networks/solana/pools/{pool}/ohlcv/minute",
      "GET /onchain/networks/solana/pools/{pool}",
      "GET /onchain/networks/solana/tokens/{token}/info",
      "GET /onchain/networks/solana/tokens/{token}/trades/range",
      "GET /onchain/networks/solana/tokens/{token}/holders_chart",
      ...(raw.liquidity ? ["GET /onchain/networks/solana/pools/{pool}/liquidity_events"] : []),
    ],
  };
}

/** Keep 6 significant digits so packs stay small without changing what a player sees. */
const sig = (x: number) => (x === 0 ? 0 : Number(x.toPrecision(6)));
