import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyLane, bagUsd, priceBefore } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import { verifyScore } from "@/pack/verdict";
import { LEAD, outcome, realT, RUN_SECONDS, SHAKE_GAP, stepper, tauOf, timelineFromLanes } from "./run";

const dir = path.join(process.cwd(), "public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe.runIf(packs.length > 0)("the pace of a run", () => {
  it("the clock keeps the real day in order and spans it exactly", () => {
    for (const p of packs) {
      expect(realT(p, 0)).toBeCloseTo(p.window.start, 3);
      expect(realT(p, RUN_SECONDS)).toBeCloseTo(p.window.end, 3);
      let prev = -Infinity;
      for (let tau = 0; tau <= RUN_SECONDS; tau += 0.5) {
        const t = realT(p, tau);
        expect(t).toBeGreaterThanOrEqual(prev);
        expect(tauOf(p, t)).toBeCloseTo(tau, 4);
        prev = t;
      }
    }
  });

  it("the first moment comes within a few seconds, and no quiet stretch drags", () => {
    for (const p of packs) {
      const taus = p.gates.map((g) => tauOf(p, g.t));
      expect(taus[0]).toBeLessThanOrEqual(LEAD + 1e-6);
      const gaps = taus.slice(1).map((t, i) => t - taus[i]);
      // with N moments the day is shared out evenly enough that no gap is more than twice the average
      if (gaps.length) expect(Math.max(...gaps)).toBeLessThan((2 * (RUN_SECONDS - taus[0])) / p.gates.length + 1);
    }
  });
});

describe.runIf(packs.length > 0)("the Dump shakes you out", () => {
  const wrong = (p: RunPack): Lane[] => p.gates.map((g) => (g.best === 1 ? -1 : 1) as Lane);

  it("sells the whole bag to cash, drops back, and the run goes on to the end", () => {
    let seen = 0;
    for (const p of packs) {
      const tl = timelineFromLanes(p, wrong(p));
      const s = stepper(p, "trenches");
      const frames = s.advance(RUN_SECONDS, tl);
      expect(frames.at(-1)!.tau).toBeCloseTo(RUN_SECONDS, 5);
      expect(s.caughtAt()).toBeNull();
      for (const at of s.shakes()) {
        seen++;
        const f = frames.find((x) => Math.abs(x.tau - at) < 1e-6)!;
        expect(f.gap).toBe(SHAKE_GAP);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("a shake out sells at that moment's price, so the server's replay matches the browser", () => {
    for (const p of packs.slice(0, 8)) {
      const tl = timelineFromLanes(p, wrong(p));
      const o = outcome(p, tl, "trenches");
      expect(verifyScore(p, tl, o.finalUsd, "trenches").ok).toBe(true);
      if (!o.shakes.length) continue;
      // after the last shake the bag holds no tokens until the next buy
      const s = stepper(p, "trenches");
      s.advance(o.shakes[0], tl);
      expect(s.bag().tokens).toBe(0);
      const price = priceBefore(p.prices, realT(p, o.shakes[0]));
      expect(bagUsd(s.bag(), price)).toBeGreaterThanOrEqual(0);
      void applyLane;
    }
  });
});
