import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { RunPack } from "@/pack/types";
import { LEAD, realT, RUN_SECONDS, tauOf } from "./run";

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
