import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { priceBefore, simulate } from "@/pack/build";
import type { Lane, RunPack } from "@/pack/types";
import { botTimeline, course, courseFor, distAt, laneAt, outcome, realT, RUN_SECONDS, stepper, tauAtDist, tauOf, walk, type Timeline } from "./run";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

describe("run clock and timeline", () => {
  it("maps distance back to game time", () => {
    for (const t of [0, 1, 17.3, 45, 89.9, RUN_SECONDS, 95]) expect(tauAtDist(distAt(t))).toBeCloseTo(t, 6);
  });
  it("reads the lane at any moment from the switches before it", () => {
    const tl: Timeline = [
      [1, -1],
      [2.5, 1],
    ];
    expect(laneAt(tl, 0.5)).toBe(0);
    expect(laneAt(tl, 1)).toBe(-1);
    expect(laneAt(tl, 3)).toBe(1);
  });
});

describe.runIf(packs.length > 0)("runs on real packs", () => {
  it("the Trenches shake out random players more often, never shake out a perfect run, and never end a run", () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let daily = 0, trenches = 0;
    for (const p of packs) {
      expect(outcome(p, botTimeline(p, p.gates.map((g) => g.best), 1), "trenches").shakes).toEqual([]);
      for (let k = 0; k < 40; k++) {
        const tl = botTimeline(p, p.gates.map(() => (Math.floor(rnd() * 3) - 1) as Lane), 0.8, rnd);
        const d = outcome(p, tl);
        const t = outcome(p, tl, "trenches");
        expect(d.caught || t.caught).toBe(false);
        daily += d.shakes.length;
        trenches += t.shakes.length;
      }
    }
    expect(trenches).toBeGreaterThan(daily);
  });

  it("switches made between frames, the way the browser records them, replay identically on the server", () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const p of packs) {
      for (let run = 0; run < 20; run++) {
        const s = stepper(p);
        const tl: Timeline = [];
        let tau = 0;
        while (!s.done() && tau < RUN_SECONDS + 0.5) {
          tau += 0.008 + rnd() * 0.03;
          s.advance(tau, tl);
          if (rnd() < 0.08) {
            // like recordLane: strictly after the current moment
            const t = (Math.floor(tau * 1000) + 1) / 1000;
            tl.push([t, (Math.floor(rnd() * 3) - 1) as Lane]);
          }
        }
        s.advance(RUN_SECONDS, tl);
        const o = outcome(p, tl);
        expect(Math.round(s.last().usd * 100) / 100).toBe(o.finalUsd);
        expect(s.caughtAt()).toBe(o.caughtAt);
        expect(s.last().hits).toBe(o.hits);
      }
    }
  });

  it("never catches a player who takes every right lane and dodges every wall", () => {
    for (const p of packs) {
      const o = outcome(p, botTimeline(p, p.gates.map((g) => g.best), 1));
      expect(o.caught).toBe(false);
      expect(o.hits).toBe(0);
    }
  });

  it("a finished run's bag equals the pack simulation of its gate lanes", () => {
    for (const p of packs) {
      const lanes = p.gates.map((g) => g.best);
      const o = outcome(p, botTimeline(p, lanes, 1));
      // coins are kept apart from the trading bag, so the trading part still equals the pack simulation
      expect(o.finalUsd - o.coinUsd).toBeCloseTo(simulate(p, lanes).finalUsd, 1);
      expect(o.coinUsd).toBeLessThanOrEqual(p.bag.startUsd * 0.05 + 0.01);
    }
  });

  it("running into a hazard brings the Dump closer", () => {
    let closer = 0;
    for (const p of packs) {
      const lanes = p.gates.map((g) => g.best);
      const clean = walk(p, botTimeline(p, lanes, 1), 60);
      const sloppy = walk(p, botTimeline(p, lanes, 0), 60);
      const a = clean.frames[clean.frames.length - 1];
      const b = sloppy.frames[sloppy.frames.length - 1];
      expect(b.gap).toBeLessThanOrEqual(a.gap); // the gap is capped at its max, so equal is possible
      if (b.hits > 0 && b.gap < a.gap) closer++;
    }
    expect(closer).toBeGreaterThan(0);
  });

  it("before any gate is played, the road only breaks where the price fell, never next to a gate, and a lane is always free", () => {
    for (const p of packs) {
      const items = course(p);
      const gateTaus = p.gates.map((g) => tauOf(p, g.t));
      const hazards = new Map<number, number>();
      for (const it of items) {
        expect(gateTaus.every((g) => !(it.tau > g - 3.2 && it.tau < g + 0.8))).toBe(true);
        if (it.kind === "coin") continue;
        hazards.set(it.tau, (hazards.get(it.tau) ?? 0) + 1);
        const t = realT(p, it.tau);
        expect(priceBefore(p.prices, t)).toBeLessThan(priceBefore(p.prices, t - 15 * 60));
      }
      for (const n of hazards.values()) expect(n).toBeLessThanOrEqual(2);
      expect(course(p)).toEqual(items); // deterministic
    }
  });

  it("a wrong call makes the next stretch rougher and a right call makes it smoother", () => {
    for (const p of packs) {
      const after0 = (o: boolean) =>
        courseFor(p, [o])
          .filter((i) => i.kind !== "coin" && i.tau > tauOf(p, p.gates[0].t) && (p.gates.length < 2 || i.tau < tauOf(p, p.gates[1].t)))
          .reduce((n, i) => n + i.level, 0);
      expect(after0(false)).toBeGreaterThanOrEqual(after0(true));
    }
  });

  it("the live stepper, fed in uneven frames with switches as they happen, lands exactly where the server walk lands", () => {
    for (const p of packs) {
      const full = botTimeline(p, p.gates.map((_, i) => ((i % 3) - 1) as Lane), 0.7, () => 0.5);
      const s = stepper(p);
      const live: Timeline = [];
      let tau = 0;
      let k = 0;
      while (!s.done() && tau < RUN_SECONDS + 1) {
        tau += 0.013 + ((tau * 7) % 1) * 0.03; // jittery frame times
        while (k < full.length && full[k][0] <= tau) live.push(full[k++]);
        s.advance(tau, live);
      }
      const w = walk(p, full);
      expect(s.caughtAt()).toBe(w.caughtAt);
      expect(s.last().usd).toBeCloseTo(w.frames[w.frames.length - 1].usd, 6);
      expect(s.last().hits).toBe(w.frames[w.frames.length - 1].hits);
    }
  });
});
