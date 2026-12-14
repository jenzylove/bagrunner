import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { simulate } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import { verifyScore } from "@/pack/verdict";
import { modeOf, outcome, timelineFromLanes } from "./run";

const dir = path.join(process.cwd(), "public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe("read the day (the 2D mode)", () => {
  it("parses the mode and never trusts anything else", () => {
    expect(modeOf("read")).toBe("read");
    expect(modeOf("trenches")).toBe("trenches");
    expect(modeOf("x")).toBe("daily");
    expect(modeOf(undefined)).toBe("daily");
  });

  describe.runIf(packs.length > 0)("on real packs", () => {
    const lanePicks: Lane[][] = [[-1], [0], [1]];
    it("is never caught and its bag is exactly the calls' bag", () => {
      for (const p of packs)
        for (const [l] of lanePicks) {
          const lanes = p.gates.map(() => l);
          const o = outcome(p, timelineFromLanes(p, lanes), "read");
          expect(o.caught).toBe(false);
          expect(o.hits).toBe(0);
          expect(o.coins).toBe(0);
          expect(o.lanes).toEqual(lanes);
          expect(o.finalUsd).toBeCloseTo(simulate(p, lanes).finalUsd, 2);
        }
    });

    it("the server's replay accepts an honest read and rejects a padded one", () => {
      const p = packs[0];
      const lanes = p.gates.map((g) => g.best);
      const tl = timelineFromLanes(p, lanes);
      const o = outcome(p, tl, "read");
      const ok = verifyScore(p, tl, o.finalUsd, "read");
      expect(ok.ok).toBe(true);
      if (ok.ok) expect(ok.right).toBe(p.gates.length);
      expect(verifyScore(p, tl, o.finalUsd + 50, "read").ok).toBe(false);
    });
  });
});
