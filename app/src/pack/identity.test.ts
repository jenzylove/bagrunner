import { describe, expect, it } from "vitest";
import { identify, timerCycle } from "./identity";

const base = { wallet: "W", developer: null, pnl: null, recentTradeTimes: [], startUsd: 100, finalUsd: 100, buyPrices: [], dayHigh: 1 };

describe("identity", () => {
  it("spots a wallet that trades on a timer", () => {
    // the real pattern seen on a daily wallet: trades at :00:11 to :00:24 and :30:11 to :30:24 of each half hour
    const t0 = 1_797_000_000 - (1_797_000_000 % 1800);
    const times = Array.from({ length: 16 }, (_, i) => t0 + i * 1800 + 11 + (i % 4) * 4);
    expect(timerCycle(times)).toBe(30);
    expect(identify({ ...base, dayTradeTimes: times, pnl: { realizedUsd: 1_100_000, unrealizedUsd: 0, tokens: 40 } }).kind).toBe("bot");
  });

  it("never calls ordinary, uneven trading a timer", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 50; k++) {
      let t = 1_797_000_000;
      const times = Array.from({ length: 12 }, () => (t += Math.floor(300 + rnd() * 5400)));
      expect(timerCycle(times)).toBeNull();
    }
    expect(timerCycle([1, 2, 3])).toBeNull();
  });

  it("a Legend needs real all time profit, not a big return on the smallest bag", () => {
    expect(identify({ ...base, finalUsd: 200 }).kind).not.toBe("legend");
    expect(identify({ ...base, pnl: { realizedUsd: 30_000, unrealizedUsd: 0, tokens: 40 } }).kind).toBe("legend");
  });
});
