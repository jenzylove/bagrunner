import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { simulate } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import { distAt, outcome, RUN_SECONDS, stepper, tauAtDist, walk } from "./run";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe("run clock", () => {
  it("maps distance back to game time", () => {
    for (const t of [0, 1, 17.3, 45, 89.9, RUN_SECONDS, 95]) expect(tauAtDist(distAt(t))).toBeCloseTo(t, 6);
  });
});

describe.runIf(packs.length > 0)("runs on real packs", () => {
  it("never catches a player who takes every right lane", () => {
    for (const p of packs) expect(outcome(p, p.gates.map((g) => g.best)).caught).toBe(false);
  });

  it("a finished run's bag equals the pack simulation", () => {
    for (const p of packs) {
      const lanes = p.gates.map((g) => g.best);
      expect(outcome(p, lanes).finalUsd).toBeCloseTo(simulate(p, lanes).finalUsd, 1);
    }
  });

  it("the live stepper, fed in uneven frames, lands exactly where the server walk lands", () => {
    for (const p of packs) {
      const lanes = p.gates.map((_, i) => ((i % 3) - 1) as Lane);
      const s = stepper(p);
      let tau = 0;
      while (!s.done() && tau < RUN_SECONDS + 1) {
        tau += 0.013 + ((tau * 7) % 1) * 0.03; // jittery frame times
        s.advance(tau, lanes);
      }
      const w = walk(p, lanes);
      expect(s.caughtAt()).toBe(w.caughtAt);
      expect(s.last().usd).toBeCloseTo(w.frames[w.frames.length - 1].usd, 6);
    }
  });
});
