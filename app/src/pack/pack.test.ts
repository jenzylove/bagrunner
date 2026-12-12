import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assemble, type RawDay } from "./assemble";
import { applyLane, chooseWindow, clusterTrades, EARLY_GATE_MIN, labelGates, laneFromChange, planGates, priceBefore, priceSeries, replayTrades, simulate, startBag } from "./build";
import { botWallets, hintsFor, realisedProfit } from "./hints";
import { identify } from "./identity";
import { DEFAULT_RULES, type Candle, type RunPack, type Trade } from "./types";

const T0 = 1_796_000_000 - (1_796_000_000 % 60);
const tr = (t: number, side: "buy" | "sell", tokenAmount: number, price: number, wallet = "W"): Trade => ({
  t,
  wallet,
  side,
  tokenAmount,
  usd: tokenAmount * price,
  price,
  tx: `${wallet}${t}${side}`,
  pool: "P",
});

// A synthetic day: price 1.0, pumps to 2.0 at hour 6, dumps to 0.5 at hour 14, recovers to 1.0 at hour 20.
function synthDay(): RawDay {
  const candles: Candle[] = [];
  for (let m = -60; m < 24 * 60; m++) {
    const h = m / 60;
    const p = h < 6 ? 1 + h / 6 : h < 14 ? 2 - ((h - 6) / 8) * 1.5 : h < 20 ? 0.5 + ((h - 14) / 6) * 0.5 : 1;
    candles.push([T0 + m * 60, p, p, p, p, m % 97 === 0 ? 50000 : 100]);
  }
  const walletTrades = [tr(T0 + 2 * 3600, "buy", 100, 1.33), tr(T0 + 6 * 3600, "sell", 150, 2), tr(T0 + 14 * 3600, "buy", 200, 0.5), tr(T0 + 20.5 * 3600, "sell", 100, 1)];
  const marketTrades: Trade[] = [];
  for (let m = -120; m < 24 * 60; m += 3) marketTrades.push(tr(T0 + m * 60, m % 2 ? "buy" : "sell", 50, 1, `M${m % 17}`));
  return {
    wallet: "W",
    token: { address: "TOK", symbol: "TOK", name: "Token", image: null, developer: "DEV" },
    pool: { address: "P", dex: "pumpswap", name: "TOK / SOL", reserveUsd: 100000 },
    window: { start: T0, end: T0 + 86400 },
    candles,
    walletTrades,
    marketTrades,
    holders: Array.from({ length: 96 }, (_, k) => [T0 - 3600 + k * 900, 1000 + k] as [number, number]),
    liquidity: [],
    pnl: { realizedUsd: 1000, unrealizedUsd: 0, tokens: 40 },
    recentTradeTimes: walletTrades.map((x) => x.t),
    builtAt: T0 + 90000,
  };
}

describe("price series", () => {
  it("fills forward across minutes with no candle and never reads the current minute for priceBefore", () => {
    const c: Candle[] = [
      [T0 - 60, 1, 1, 1, 1, 5],
      [T0 + 120, 2, 2, 2, 2, 7],
    ];
    const s = priceSeries(c, T0, T0 + 300);
    expect(s.close).toEqual([1, 1, 2, 2, 2]);
    expect(s.vol).toEqual([0, 0, 7, 0, 0]);
    expect(priceBefore(s, T0 + 150)).toBe(1); // minute 2's close is not known at 2:30
  });
});

describe("wallet moments", () => {
  it("clusters close trades into one moment with a net direction", () => {
    const cl = clusterTrades([tr(T0, "buy", 10, 1), tr(T0 + 300, "buy", 5, 1), tr(T0 + 3600, "sell", 3, 1)], 20);
    expect(cl.length).toBe(2);
    expect(cl[0].netTokens).toBe(15);
    expect(cl[1].netTokens).toBe(-3);
  });

  it("chooses a 24 hour window that ends before now", () => {
    const cl = clusterTrades([tr(T0, "buy", 1, 1), tr(T0 + 5 * 3600, "sell", 1, 1)], 20);
    const w = chooseWindow(cl, T0 + 10 * 3600)!;
    expect(w.end).toBeLessThanOrEqual(T0 + 10 * 3600);
    expect(w.end - w.start).toBe(86400);
  });
});

describe("pacing", () => {
  it("adds a real early market moment when the wallet's first move comes late in the day", () => {
    const candles: Candle[] = [];
    for (let m = 0; m < 24 * 60; m++) candles.push([T0 + m * 60, 1, 1, 1, 1, m === 60 ? 90000 : 100]);
    const s = priceSeries(candles, T0, T0 + 86400);
    const late = clusterTrades([tr(T0 + 6 * 3600, "buy", 10, 1), tr(T0 + 12 * 3600, "sell", 10, 1)], 20);
    const plans = planGates(late, s, { start: T0, end: T0 + 86400 }, DEFAULT_RULES);
    expect(plans[0].kind).toBe("volume");
    expect(plans[0].t).toBeLessThanOrEqual(T0 + EARLY_GATE_MIN * 60);
    expect(plans.filter((g) => g.kind === "wallet").length).toBe(2);
  });
});

describe("bags", () => {
  it("rebuilds the smallest starting bag that pays for every trade", () => {
    const xs = [tr(T0, "sell", 40, 2), tr(T0 + 60, "buy", 100, 1), tr(T0 + 120, "sell", 90, 1)];
    const b = startBag(xs);
    expect(b.tokens).toBe(40);
    expect(b.cash).toBe(20); // 80 from the first sell, 100 needed for the buy
    const end = replayTrades(b, xs);
    expect(end.tokens).toBeCloseTo(10);
    expect(end.cash).toBeCloseTo(90);
  });

  it("applies lanes with slippage that grows with size", () => {
    const small = applyLane({ tokens: 100, cash: 0 }, -1, 1, 1_000_000, DEFAULT_RULES);
    const big = applyLane({ tokens: 1_000_000, cash: 0 }, -1, 1, 1_000_000, DEFAULT_RULES);
    expect(small.cash / 50).toBeGreaterThan(big.cash / 500_000);
    expect(applyLane({ tokens: 0, cash: 0 }, -1, 1, 1e6, DEFAULT_RULES)).toEqual({ tokens: 0, cash: 0 });
  });

  it("labels lanes from the move until the next decision", () => {
    expect(laneFromChange(-6, 5)).toBe(-1);
    expect(laneFromChange(4.9, 5)).toBe(0);
    expect(laneFromChange(5, 5)).toBe(1);
  });
});

describe("assembled pack", () => {
  const pack = assemble(synthDay());

  it("has gates at the wallet's real moments with the wallet's real lanes", () => {
    const wallet = pack.gates.filter((g) => g.kind === "wallet");
    expect(wallet.length).toBe(4);
    expect(wallet.map((g) => g.ghost)).toEqual([1, -1, 1, -1]);
    const g6 = pack.gates.find((g) => g.t === T0 + 6 * 3600)!;
    expect(g6.best).toBe(-1); // the price fell after the top
  });

  it("scores the same lanes the same way every time, and different lanes differently", () => {
    const best = pack.gates.map((g) => g.best);
    const a = simulate(pack, best);
    const b = simulate(pack, best);
    expect(a.finalUsd).toBe(b.finalUsd);
    expect(a.correct.every(Boolean)).toBe(true);
    const worst = best.map((l) => (l === 1 ? -1 : 1) as -1 | 1);
    expect(simulate(pack, worst).finalUsd).toBeLessThan(a.finalUsd);
  });

  it("values the ghost with the wallet's real trades", () => {
    expect(pack.ghost.trades.length).toBe(4);
    expect(pack.ghost.final.usd).toBeGreaterThan(0);
  });
});

describe("no lookahead", () => {
  it("adding trades, holders and liquidity after a gate never changes its hints", () => {
    const raw = synthDay();
    const base = assemble(raw);
    for (const g of base.gates) {
      // flood everything from the gate's own second onward with loud, misleading data
      const trades = [...raw.marketTrades];
      for (let k = 0; k < 40; k++) trades.push(tr(g.t + k * 7, k % 2 ? "buy" : "sell", 1e6, 9, `F${k}`));
      const holders = [...raw.holders, [g.t, 1] as [number, number]].sort((a, b) => a[0] - b[0]);
      const liquidity = [...raw.liquidity!, { t: g.t, kind: "remove" as const, usd: 1e9 }];
      const h = hintsFor({ gateT: g.t, wallet: raw.wallet, trades, holders, liquidity, rules: base.rules });
      expect(h).toEqual(g.hints);
    }
  });

  const dir = path.join(__dirname, "../../public/packs");
  const packs: RunPack[] = readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "index.json")
    .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

  it.runIf(packs.length > 0)(`every hint in the ${packs.length} built packs read only data from before its gate`, () => {
    let n = 0;
    for (const p of packs)
      for (const g of p.gates)
        for (const h of Object.values(g.hints)) {
          expect(h.cutoff).toBe(g.t);
          expect(h.inputsUntil).toBeLessThan(h.cutoff);
          n++;
        }
    expect(n).toBeGreaterThan(0);
  });

  it.runIf(packs.length > 0)("every built pack re-scores its ghost lanes deterministically", () => {
    for (const p of packs) {
      const lanes = p.gates.map((g) => g.ghost);
      expect(simulate(p, lanes).finalUsd).toBe(simulate(p, lanes).finalUsd);
      expect(labelGates(p.gates, p.prices, p.window, p.rules).map((g) => g.best)).toEqual(p.gates.map((g) => g.best));
    }
  });
});

describe("hint parts", () => {
  it("flags wallets that trade the same size on both sides as bots", () => {
    const xs = [tr(T0, "buy", 10, 1, "B"), tr(T0 + 1, "sell", 10, 1, "B"), tr(T0 + 2, "buy", 10, 1, "B"), tr(T0 + 3, "buy", 3, 1, "H")];
    const bots = botWallets(xs);
    expect(bots.has("B")).toBe(true);
    expect(bots.has("H")).toBe(false);
  });

  it("works out realised profit from average cost", () => {
    const pr = realisedProfit([tr(T0, "buy", 10, 1, "A"), tr(T0 + 1, "buy", 10, 3, "A"), tr(T0 + 2, "sell", 10, 4, "A")]);
    expect(pr.get("A")!.profit).toBeCloseTo(20); // avg cost 2, sold 10 at 4
  });

  it("returns a null lean when the data says nothing", () => {
    const h = hintsFor({ gateT: T0, wallet: "W", trades: [], holders: [], liquidity: null, rules: DEFAULT_RULES });
    expect(h.whale.lean).toBeNull();
    expect(h.crowd.lean).toBeNull();
    expect(h.smart.lean).toBeNull();
  });
});

describe("identity", () => {
  const base = { wallet: "W", developer: null, pnl: { realizedUsd: 100, unrealizedUsd: 0, tokens: 30 }, recentTradeTimes: [], startUsd: 1000, finalUsd: 1000, buyPrices: [], dayHigh: 2 };
  it("finds the dev, the bot, the legend and exit liquidity by their rules", () => {
    expect(identify({ ...base, developer: "W" }).kind).toBe("dev");
    expect(identify({ ...base, pnl: { ...base.pnl, tokens: 5000 } }).kind).toBe("bot");
    expect(identify({ ...base, pnl: { ...base.pnl, realizedUsd: 30000 } }).kind).toBe("legend");
    expect(identify({ ...base, finalUsd: 1400 }).kind).toBe("trader"); // a big day on the smallest bag is not a Legend
    expect(identify({ ...base, finalUsd: 900, buyPrices: [1.9] }).kind).toBe("exit");
    expect(identify(base).kind).toBe("trader");
  });
});
