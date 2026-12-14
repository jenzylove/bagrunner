import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { edgesOf } from "./edge";
import { gradeTrades, habitLabel, habitSentence } from "./grade";
import { marketHalf } from "./report";
import type { RunPack } from "./types";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe("grading real trades", () => {
  const now = Math.max(...packs.map((p) => p.window.end));
  const g = gradeTrades(packs, now, edgesOf(marketHalf(packs)));

  it("grades every real buy and sell, and only those", () => {
    const real = packs.reduce((s, p) => s + p.gates.filter((x) => x.kind === "wallet" && x.ghost !== 0).length, 0);
    expect(g.total).toBe(real);
    expect(g.trades.every((x) => x.lane === -1 || x.lane === 1)).toBe(true);
    expect(g.right).toBe(g.trades.filter((x) => x.lane === x.best).length);
    expect(g.byKind.reduce((s, k) => s + k.trades, 0)).toBe(g.total);
    // every trade is right, against a move of 5% or more, or into a smaller move
    expect(g.against).toBe(g.trades.filter((x) => !x.right && x.best !== 0).length);
    expect(g.right + g.against).toBeLessThanOrEqual(g.total);
  });

  it("charges a wrong trade its own dollars times the move, and a flat move nothing", () => {
    for (const x of g.trades) {
      if (x.best === 0) expect(x.costUsd).toBe(0);
      else if (!x.right) expect(x.costUsd).toBeGreaterThan(0);
      else expect(x.costUsd).toBeLessThanOrEqual(0);
    }
    expect(g.costUsd).toBe(Math.round(g.trades.reduce((s, x) => s + Math.max(0, x.costUsd), 0)));
    expect(g.worst.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < g.worst.length; i++) expect(g.worst[i - 1].costUsd).toBeGreaterThanOrEqual(g.worst[i].costUsd);
  });

  it("names a habit in plain words with the count and the dollars", () => {
    if (!g.habit) return;
    expect(g.habit.wrong).toBeGreaterThan(0);
    const s = habitSentence(g.habit, "you");
    expect(s).toMatch(/^When .+, you (sold|bought) \d+ times?, and \d+ of those went the wrong way, costing about \$[\d,]+/);
  });

  it("calls one wrong trade a call, not a habit", () => {
    const one = { kind: "after_pump" as const, lane: 1 as const, trades: 1, wrong: 1, costUsd: 120, edge: null };
    expect(habitSentence(one, "they")).toMatch(/, they bought, and the price went the other way, costing about \$120 on the move that followed\.$/);
    expect(habitLabel(one, "they")).toBe("Their costliest call");
    expect(habitLabel({ ...one, trades: 4, wrong: 2 }, "you")).toBe("Your costliest habit");
    expect(habitSentence({ ...one, trades: 4, wrong: 2 })).toMatch(/you bought 4 times, and 2 of those went the wrong way/);
  });

  it("splits the last two weeks", () => {
    expect(g.weeks.thisWeek.trades + g.weeks.lastWeek.trades).toBeLessThanOrEqual(g.total);
    expect(gradeTrades([], now).total).toBe(0);
    expect(gradeTrades([], now).habit).toBeNull();
  });
});
