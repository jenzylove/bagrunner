import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { headlineOf, marketHalf } from "./report";
import type { RunPack } from "./types";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe("market half", () => {
  it("adds up across real wallet days", () => {
    const m = marketHalf(packs)!;
    expect(m.wallets).toBe(packs.length);
    expect(Object.values(m.identities).reduce((a, b) => a + (b ?? 0), 0)).toBe(packs.length);
    expect(m.moments).toBe(packs.reduce((s, p) => s + p.gates.length, 0));
    expect(m.signals.reduce((s, x) => s + x.moments, 0)).toBe(m.moments);
    for (const s of m.signals) expect(s.fell + s.flat + s.rose).toBe(s.moments);
    expect(m.traderRight).toBeLessThanOrEqual(m.traderMoves);
    expect(marketHalf([])).toBeNull();
  });

  it("every signal can be read against all moments", () => {
    const m = marketHalf(packs)!;
    expect(m.base.moments).toBe(m.moments);
    expect(m.base.fell + m.base.flat + m.base.rose).toBe(m.base.moments);
    expect(m.signals.reduce((s, x) => s + x.fell, 0)).toBe(m.base.fell);
    expect(m.horizonMin).toBeGreaterThan(0);
  });

  it("the headline never calls doing nothing 'holding' or bots 'traders'", () => {
    const h = headlineOf(marketHalf(packs), null) ?? "";
    expect(h).not.toMatch(/simply holding|real traders/i);
  });

  it("the headline only states what has data behind it", () => {
    expect(headlineOf(null, null)).toBeNull();
    const m = marketHalf(packs)!;
    const h = headlineOf(m, null);
    if (h) expect(h).toMatch(/\d/);
  });
});
