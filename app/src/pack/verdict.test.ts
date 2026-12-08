import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { outcome } from "@/game/run";
import type { Lane, RunPack } from "./types";
import { verdict, verifyScore } from "./verdict";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe.runIf(packs.length > 0)("score check", () => {
  const p = packs[0];
  const lanes = p.gates.map((g) => g.best);
  const honest = outcome(p, lanes).finalUsd;

  it("accepts an honest score", () => {
    const c = verifyScore(p, lanes, honest);
    expect(c.ok).toBe(true);
  });

  it("rejects a tampered score", () => {
    expect(verifyScore(p, lanes, honest * 2).ok).toBe(false);
    expect(verifyScore(p, lanes, honest + 1).ok).toBe(false);
  });

  it("rejects bad lanes", () => {
    expect(verifyScore(p, [2, 0, 0], honest).ok).toBe(false);
    expect(verifyScore(p, "lol", honest).ok).toBe(false);
    expect(verifyScore(p, lanes.slice(0, 2), outcome(p, lanes.slice(0, 2) as Lane[]).finalUsd).ok).toBe(false);
  });

  it("accepts a caught run only with the lanes up to the catch", () => {
    for (const q of packs) {
      const bad = q.gates.map((g) => (g.best === 1 ? -1 : 1) as Lane);
      const o = outcome(q, bad);
      if (!o.caught) continue;
      expect(verifyScore(q, o.lanes, o.finalUsd).ok).toBe(true);
      expect(verifyScore(q, bad, o.finalUsd).ok).toBe(o.lanes.length === bad.length);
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
