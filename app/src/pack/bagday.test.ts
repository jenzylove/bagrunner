import { describe, expect, it } from "vitest";
import { addSwapLine, buildBagDay, collapseSwaps, onPaperOnly, startHoldings, type BagDayInput } from "./bagday";
import { simulate } from "./build";
import { verifyScore } from "./verdict";
import { outcome, timelineFromLanes } from "@/game/run";
import type { Candle } from "./types";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const start = 1_800_000_000 - (1_800_000_000 % 60);
const end = start + 86400;

/** Minute candles from a price function, with a volume bump at a few minutes. */
function candles(f: (i: number) => number): Candle[] {
  const out: Candle[] = [];
  for (let i = -120; i < 1440; i++) {
    const p = f(Math.max(i, 0));
    out.push([start + i * 60, p, p, p, p, 100 + (i % 97 === 0 ? 5000 : 0)]);
  }
  return out;
}

const A = candles((i) => 1 + i / 1440); // rises from 1 to 2
const B = candles((i) => (i > 600 && i < 700 ? 0.6 : 1)); // a sharp dip and recovery
const t1 = start + 3 * 3600;
const t2 = start + 10 * 3600;
const pA = (t: number) => 1 + (t - start) / 60 / 1440;

const input: BagDayInput = {
  wallet: "Wa11et111111111111111111111111111111111111",
  window: { start, end },
  holdingsNow: [
    { token: "A", symbol: "AAA", amount: 50, priceUsd: 2 },
    { token: "B", symbol: "BBB", amount: 100, priceUsd: 1 },
    { token: USDC, symbol: "USDC", amount: 50, priceUsd: 1 },
  ],
  swaps: [
    { t: t1, from: USDC, fromAmount: 50, to: "A", toAmount: 50 / pA(t1), usd: 50, tx: "s1", fromPrice: 1, toPrice: pA(t1) },
    { t: t2, from: "A", fromAmount: 20, to: USDC, toAmount: 20 * pA(t2), usd: 20 * pA(t2), tx: "s2", fromPrice: pA(t2), toPrice: 1 },
  ],
  prices: [
    { token: "A", symbol: "AAA", pool: "PA", reserveUsd: 100_000, candles: A },
    { token: "B", symbol: "BBB", pool: "PB", reserveUsd: 50_000, candles: B },
  ],
  builtAt: end + 60,
};

describe("Bagday", () => {
  const { pack, day } = buildBagDay(input);

  it("rewinds today's holdings through the swaps to the starting bag", () => {
    const { amounts } = startHoldings(input.holdingsNow, input.swaps, start);
    expect(amounts.get("A")).toBeCloseTo(50 - 50 / pA(t1) + 20, 6);
    expect(amounts.get(USDC)).toBeCloseTo(50 + 50 - 20 * pA(t2), 6);
    expect(amounts.get("B")).toBe(100);
  });

  it("the digest adds up: every holding's move plus the swaps equals the bag's real change", () => {
    const parts = day.contributions.reduce((s, c) => s + c.changeUsd, 0) + day.swapEffectUsd;
    expect(parts).toBeCloseTo(day.endUsd - day.startUsd, 1);
    expect(day.lines.length).toBeGreaterThanOrEqual(2);
    for (const l of day.lines) expect(l.source.length).toBeGreaterThan(5);
  });

  it("the real you ends at the real bag, and HOLD all the way equals simply holding", () => {
    expect(pack.ghost.path!.at(-1)).toBeCloseTo(day.endUsd, 1);
    expect(pack.ghost.final.usd).toBeCloseTo(day.endUsd, 1);
    const hold = simulate(pack, pack.gates.map(() => 0));
    expect(hold.finalUsd).toBeCloseTo(day.holdUsd, 0);
  });

  it("your swaps become moments, and the bag's swings fill the rest", () => {
    expect(pack.gates.length).toBeGreaterThanOrEqual(3);
    expect(pack.gates.some((g) => g.kind === "wallet" && Math.abs(g.t - t1) < 60)).toBe(true);
    expect(pack.gates.find((g) => Math.abs(g.t - t1) < 60)!.ghost).toBe(1); // cash into a token: BUY MORE
    expect(pack.gates.find((g) => Math.abs(g.t - t2) < 60)!.ghost).toBe(-1); // token into cash: SELL
  });

  it("the server plays and checks a Bagday run like any other", () => {
    const tl = timelineFromLanes(pack, pack.gates.map((g) => g.best));
    const o = outcome(pack, tl);
    expect(verifyScore(pack, tl, o.finalUsd).ok).toBe(true);
  });

  it("value that left without a swap is reported, not hidden", () => {
    const moved = buildBagDay({ ...input, holdingsNow: input.holdingsNow.map((h) => (h.token === "B" ? { ...h, amount: 0 } : h)), swaps: [...input.swaps, { t: start + 5 * 3600, from: "X", fromAmount: 1, to: "B", toAmount: 40, usd: 40, tx: "s3", fromPrice: 40, toPrice: 1 }] });
    expect(moved.day.unexplainedUsd).toBeGreaterThan(0);
  });
});

describe("Bagday data rules", () => {
  it("a routed swap collapses to what really left and arrived, keeping every token's net amount", () => {
    // OPCAT -> WBTC -> cbBTC, where part of the WBTC is kept: two real outputs
    const legs = [
      { t: 1, from: "WBTC", fromAmount: 0.004, to: "cbBTC", toAmount: 0.004, usd: 354, tx: "x", fromPrice: 88500, toPrice: 88500 },
      { t: 1, from: "OPCAT", fromAmount: 779326, to: "WBTC", toAmount: 0.00909, usd: 784, tx: "x", fromPrice: 0.001006, toPrice: 86250 },
    ];
    const out = collapseSwaps(legs);
    const net = (tok: string) => out.reduce((s, x) => s + (x.to === tok ? x.toAmount : 0) - (x.from === tok ? x.fromAmount : 0), 0);
    expect(net("OPCAT")).toBeCloseTo(-779326, 3);
    expect(net("WBTC")).toBeCloseTo(0.00509, 6);
    expect(net("cbBTC")).toBeCloseTo(0.004, 6);
  });

  it("hold mode holds today's bag through the day, so the real you equals simply holding", () => {
    const { pack, day } = buildBagDay({ ...input, swaps: [], holdMode: true });
    expect(day.holdMode).toBe(true);
    expect(day.startUsd).toBeCloseTo(50 * 1 + 100 * 1 + 50, 1);
    expect(day.endUsd).toBeCloseTo(day.holdUsd, 6);
    expect(pack.ghost.final.usd).toBeCloseTo(day.holdUsd, 1);
    addSwapLine(day, 2, -12.5);
    expect(day.lines.at(-1)!.text).toContain("cost you $12.50");
  });

  it("holdings whose pool cannot absorb a sale are on paper only", () => {
    expect(onPaperOnly({ token: "S", symbol: "STONK", amount: 98_000, priceUsd: 0.12, reserveUsd: 0.04 })).toBe(true);
    expect(onPaperOnly({ token: "B", symbol: "BONK", amount: 1e6, priceUsd: 0.00002, reserveUsd: 5_000_000 })).toBe(false);
    expect(onPaperOnly({ token: "D", symbol: "DUST", amount: 1, priceUsd: 1, reserveUsd: 0 })).toBe(false); // too small to matter
  });
});
