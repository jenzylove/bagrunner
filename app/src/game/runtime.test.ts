import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { RunPack } from "@/pack/types";
import { realT, RUN_SECONDS } from "./run";
import { createRuntime, HEIGHT_PER_LN, smoothLnAt } from "./runtime";
import type { Sound } from "./audio";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

const heights = (pack: RunPack) => {
  const rt = createRuntime(pack, [], {} as Sound);
  return (tau: number) => HEIGHT_PER_LN * (smoothLnAt(rt, realT(pack, tau)) - Math.log(rt.p0));
};

describe("road height", () => {
  it("starts level with the runner when price data begins just before the run", () => {
    const pack = packs[0];
    const start = pack.window.start;
    // data that begins under a minute before the run, like a fresh daily pack
    const close = Array.from({ length: 1441 }, (_, i) => 0.0005 * (1 + i / 5000));
    const fresh = { ...pack, prices: { ...pack.prices, t0: start - 54, close } } as RunPack;
    expect(Math.abs(heights(fresh)(0))).toBeLessThan(0.5);
  });
});

describe.runIf(packs.length > 0)("road height on real packs", () => {
  it("never starts in the air and never jumps between frames", () => {
    for (const pack of packs) {
      const height = heights(pack);
      expect(Math.abs(height(0))).toBeLessThan(2);
      let prev = height(0);
      for (let tau = 1 / 60; tau <= RUN_SECONDS; tau += 1 / 60) {
        const h = height(tau);
        expect(Math.abs(h - prev)).toBeLessThan(0.5);
        prev = h;
      }
    }
  });
});
