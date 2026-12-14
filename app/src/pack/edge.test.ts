import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EDGE_Z, edgeOf, edgeSentence, edgesOf } from "./edge";
import { mergeWeeks, emptyWeek } from "./moments";
import { HEADLINE_MIN_CALLS, headlineOf, marketHalf, marketHalfOf, summarize } from "./report";
import type { PlayersHalf } from "./profile";
import type { RunPack } from "./types";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

const base = { moments: 300, fell: 105, rose: 105, flat: 90 }; // 35% fell, 35% rose

describe("edge against the base rate", () => {
  it("finds a real edge only with enough moments and a big enough lead", () => {
    const strong = edgeOf({ kind: "whales_selling", moments: 60, fell: 36, rose: 10, flat: 14, medianMovePct: -9 }, base);
    expect(strong.lean).toBe(-1);
    expect(strong.rate).toBe(60);
    expect(strong.baseRate).toBe(35);
    expect(strong.points).toBe(25);
    expect(strong.z).toBeGreaterThanOrEqual(EDGE_Z);
    expect(strong.real).toBe(true);
    expect(strong.call).toBe(-1);
    expect(edgeSentence(strong)).toMatch(/fell next 36 of 60 times \(60%\), against 35%.*real edge/);

    const same = edgeOf({ kind: "quiet", moments: 60, fell: 22, rose: 21, flat: 17, medianMovePct: 0 }, base);
    expect(same.real).toBe(false);
    expect(edgeSentence(same)).toMatch(/no clear edge/);

    const few = edgeOf({ kind: "bot_pump", moments: 4, fell: 4, rose: 0, flat: 0, medianMovePct: -20 }, base);
    expect(few.real).toBe(false);
    expect(edgeSentence(few)).toMatch(/Too few/);

    const up = edgeOf({ kind: "smart_buying", moments: 50, fell: 5, rose: 32, flat: 13, medianMovePct: 12 }, base);
    expect(up.lean).toBe(1);
    expect(up.call).toBe(1);
  });

  it("covers every signal in real data, real edges first", () => {
    const m = marketHalf(packs);
    const edges = edgesOf(m);
    expect(edges.length).toBe(m?.signals.length ?? 0);
    const firstFake = edges.findIndex((e) => !e.real);
    if (firstFake >= 0) expect(edges.slice(firstFake).every((e) => !e.real)).toBe(true);
    for (const e of edges) expect(e.hits).toBeLessThanOrEqual(e.n);
  });
});

describe("day summaries and rolling tallies", () => {
  it("a summary gives the same market half as the full packs", () => {
    expect(marketHalfOf(packs.map(summarize))).toEqual(marketHalf(packs));
    const s = summarize(packs[0]);
    expect(JSON.stringify(s).length).toBeLessThan(JSON.stringify(packs[0]).length / 10);
  });

  it("merges day tallies into one window", () => {
    const a = { ...emptyWeek("2026-12-13"), runs: 2, caught: 1, players: ["x"], packs: ["p1"], byMoment: { quiet: { calls: 3, right: 1, lanes: [1, 1, 1] as [number, number, number], impactPct: -2 } } };
    const b = { ...emptyWeek("2026-12-14"), runs: 1, players: ["x", "y"], packs: ["p2"], byMoment: { quiet: { calls: 2, right: 2, lanes: [0, 2, 0] as [number, number, number], impactPct: 1 } } };
    const m = mergeWeeks("7d", [a, null, b])!;
    expect(m.runs).toBe(3);
    expect(m.players).toEqual(["x", "y"]);
    expect(m.byMoment.quiet).toEqual({ calls: 5, right: 3, lanes: [1, 3, 1], impactPct: -1 });
    expect(mergeWeeks("7d", [null])).toBeNull();
  });

  it("names a players' trap only with enough calls behind it", () => {
    const trap = (calls: number) => ({ trap: { kind: "whales_selling", calls, accuracy: 30, usual: 1, usualShare: 60, lostPct: -5 } }) as unknown as PlayersHalf;
    expect(headlineOf(null, trap(HEADLINE_MIN_CALLS - 1))).toBeNull();
    expect(headlineOf(null, trap(HEADLINE_MIN_CALLS), "in the last 7 days")).toMatch(/30% of the time in the last 7 days, across 30 calls/);
  });
});
