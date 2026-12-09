import { describe, expect, it } from "vitest";
import { mergeRecord, type Watched } from "./recorder";

const w: Watched = { token: "T", pool: "P", symbol: "TOK", since: 0, why: "test" };

describe("recorder", () => {
  it("adds snapshots, keeps each large trade once, and drops anything older than 48 hours", () => {
    const now = 200_000;
    const a = mergeRecord(null, w, { t: now - 600, reserveUsd: 100, priceUsd: 1 }, [{ t: now - 700, side: "sell", usd: 900, wallet: "W", tx: "x1" }], now - 600);
    const b = mergeRecord(a, w, { t: now, reserveUsd: 90, priceUsd: 0.9 }, [
      { t: now - 700, side: "sell", usd: 900, wallet: "W", tx: "x1" },
      { t: now - 60, side: "buy", usd: 700, wallet: "V", tx: "x2" },
    ], now);
    expect(b.snaps.map((s) => s.reserveUsd)).toEqual([100, 90]);
    expect(b.big.map((t) => t.tx)).toEqual(["x1", "x2"]);
    const later = now + 49 * 3600;
    const c = mergeRecord(b, w, { t: later, reserveUsd: 80, priceUsd: 0.8 }, [], later);
    expect(c.snaps).toHaveLength(1);
    expect(c.big).toHaveLength(0);
  });
});
