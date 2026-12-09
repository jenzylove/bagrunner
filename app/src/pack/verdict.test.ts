import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { botTimeline, outcome } from "@/game/run";
import type { Lane, RunPack } from "./types";
import { verdict, verifyScore } from "./verdict";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe.runIf(packs.length > 0)("score check", () => {
  const p = packs[0];
  const lanes = p.gates.map((g) => g.best);
  const tl = botTimeline(p, lanes, 1);
  const honest = outcome(p, tl).finalUsd;

  it("accepts an honest score", () => {
    const c = verifyScore(p, tl, honest);
    expect(c.ok).toBe(true);
  });

  it("rejects a tampered score", () => {
    expect(verifyScore(p, tl, honest * 2).ok).toBe(false);
    expect(verifyScore(p, tl, honest + 1).ok).toBe(false);
  });

  it("rejects a malformed or reordered timeline", () => {
    expect(verifyScore(p, [[0, 2]], honest).ok).toBe(false);
    expect(verifyScore(p, "lol", honest).ok).toBe(false);
    expect(verifyScore(p, [[5, 1], [2, -1]], honest).ok).toBe(false);
    expect(verifyScore(p, [[Number.NaN, 0]], honest).ok).toBe(false);
  });

  it("scores a caught run from its timeline", () => {
    for (const q of packs) {
      const bad = botTimeline(q, q.gates.map((g) => (g.best === 1 ? -1 : 1) as Lane), 0);
      const o = outcome(q, bad);
      const c = verifyScore(q, bad, o.finalUsd);
      expect(c.ok).toBe(true);
      if (c.ok) expect(c.caught).toBe(o.caught);
    }
  });
});

describe.runIf(packs.length > 0)("dollar verdict", () => {
  it("names leaks from real moves and never reports a negative cost", () => {
    for (const p of packs) {
      const v = verdict(p);
      expect(v.cost).toBeGreaterThanOrEqual(0);
      expect(v.headline.length).toBeGreaterThan(10);
      for (const l of v.leaks) expect(p.gates[l.gate]).toBeDefined();
    }
  });
});

describe("mirror and train", () => {
  it("names a leak from one choice against the move", async () => {
    const { leakOf } = await import("./verdict");
    expect(leakOf(-1, 1)).toBe("sold_early");
    expect(leakOf(1, -1)).toBe("bought_top");
    expect(leakOf(0, -1)).toBe("held_drop");
    expect(leakOf(0, 1)).toBe("missed_rise");
    expect(leakOf(1, 1)).toBeNull();
  });
  it("titles a real day by its most common leak", async () => {
    const { habitTitle } = await import("./verdict");
    expect(habitTitle([]).name).toBe("Canary Whisperer");
    expect(habitTitle([{ kind: "held_drop" }, { kind: "held_drop" }, { kind: "sold_early" }]).name).toBe("Diamond Fool");
  });
  it.runIf(packs.length > 0)("pairs leaks only with power ups that leaned the right way before the gate", async () => {
    const { mirrorLeaks } = await import("./verdict");
    for (const p of packs)
      for (const l of mirrorLeaks(p)) {
        const g = p.gates[l.gate];
        if (l.catcher) expect(g.hints[l.catcher.kind].lean).toBe(g.best);
        expect(l.t).toBe(g.t);
      }
  });
});
