import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Lane, RunPack } from "@/pack/types";
import { verifyScore } from "@/pack/verdict";
import { botTimeline, GRACE_GATES, outcome, tauOf, timelineFromLanes } from "./run";

const dir = path.join(process.cwd(), "public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

const wrong = (p: RunPack): Lane[] => p.gates.map((g) => (g.best === 1 ? -1 : 1) as Lane);

describe.runIf(packs.length > 0)("first gates grace", () => {
  it("the Dump never shakes out a daily run before gate 3, even playing every call wrong into every hazard", () => {
    for (const p of packs) {
      const gate3 = tauOf(p, p.gates[GRACE_GATES - 1].t);
      // standing in the gate lanes and never dodging hits every hazard in them
      const o = outcome(p, timelineFromLanes(p, wrong(p)), "daily");
      if (o.shakes.length) expect(o.shakes[0]).toBeGreaterThanOrEqual(gate3);
      expect(o.caught).toBe(false);
      let seed = 3;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const b = outcome(p, botTimeline(p, wrong(p), 0, rnd), "daily");
      if (b.shakes.length) expect(b.shakes[0]).toBeGreaterThanOrEqual(gate3);
    }
  });

  it("the server replays the grace, so an honest daily score still verifies", () => {
    for (const p of packs.slice(0, 5)) {
      const tl = timelineFromLanes(p, wrong(p));
      const o = outcome(p, tl, "daily");
      expect(verifyScore(p, tl, o.finalUsd, "daily").ok).toBe(true);
    }
  });

  it("the Trenches keep no grace", () => {
    const early = packs.some((p) => {
      const o = outcome(p, botTimeline(p, wrong(p), 0, () => 0.5), "trenches");
      return o.shakes.length > 0 && o.shakes[0] < tauOf(p, p.gates[GRACE_GATES - 1].t);
    });
    expect(early).toBe(true);
  });
});
