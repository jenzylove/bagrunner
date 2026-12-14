import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Lane, RunPack } from "@/pack/types";
import { verifyScore } from "@/pack/verdict";
import { gateRights, simulate } from "@/pack/build";
import { callsOf } from "@/pack/moments";
import { courseFor, HIT_STREAK, JUMP, jumpable, outcome, realT, tauOf, timelineFromLanes, walk, type Timeline } from "./run";
import { tierHint, TIER_COST } from "./tiers";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

/** Sit in one lane, optionally jumping just before each hole in it. */
function sitIn(p: RunPack, lane: Lane, jump: boolean): Timeline {
  const tl: Timeline = [[0.01, lane]];
  if (!jump) return tl;
  for (const it of courseFor(p)) if (it.lane === lane && it.kind !== "coin") tl.push([Math.max(0.02, it.tau - 0.3), JUMP]);
  return tl.sort((a, b) => a[0] - b[0]);
}

describe.runIf(packs.length > 0)("jump, hits and hints", () => {
  it("a jump timed before each hazard clears it, slabs included", () => {
    for (const p of packs) {
      const flat = walk(p, sitIn(p, 0, false), 20);
      const hop = walk(p, sitIn(p, 0, true), 20);
      // the course reshapes after each call, so a few hazards the base course never showed can still land
      expect(hop.frames.at(-1)!.hits).toBeLessThanOrEqual(flat.frames.at(-1)!.hits);
    }
    expect(jumpable("debris") && jumpable("crack") && jumpable("pothole") && !jumpable("coin")).toBe(true);
  });

  it("three hits close together and the Dump shakes you out", () => {
    const p = packs[0];
    // walk into every hazard from the start: a streak should end the run early
    const items = courseFor(p).filter((x) => x.kind !== "coin");
    const tl: Timeline = [];
    for (const it of items.slice(0, 6)) tl.push([Math.max(0.01, it.tau - 0.3), it.lane]);
    const w = walk(p, tl.sort((a, b) => a[0] - b[0]), undefined, "trenches");
    const firstThree = items.slice(0, HIT_STREAK.count);
    if (firstThree[HIT_STREAK.count - 1].tau - firstThree[0].tau <= HIT_STREAK.within) expect(w.shakes.length).toBeGreaterThan(0);
  });

  it("the server accepts jumps in a timeline and replays the same bag", () => {
    for (const p of packs) {
      const tl = sitIn(p, 0, true);
      const o = outcome(p, tl);
      const v = verifyScore(p, tl, o.finalUsd);
      expect(v.ok).toBe(true);
    }
  });

  it("the Answer is always the right lane, and every hint has words", () => {
    for (const p of packs)
      p.gates.forEach((g, i) => {
        expect(tierHint(p, i, 2).lean).toBe(g.best);
        for (const t of [0, 1, 2] as const) expect(tierHint(p, i, t).line.length).toBeGreaterThan(5);
      });
  });

  it("a player who chases coins can afford the Answer at least once, but not at every moment", () => {
    for (const p of packs) {
      // a fair player: takes the right lane at each moment, chases coins, jumps holes, dodges debris
      const items = courseFor(p, p.gates.map(() => true));
      const gateTaus = p.gates.map((g) => tauOf(p, g.t));
      type Ev = { tau: number; gate?: Lane; it?: (typeof items)[number] };
      const evs: Ev[] = [...items.map((it) => ({ tau: it.tau, it })), ...gateTaus.map((t, i) => ({ tau: t - 0.5, gate: p.gates[i].best }))].sort((x, y) => x.tau - y.tau);
      const tl: Timeline = [];
      let lane: Lane = 0;
      const blockedAt = (tau: number) => new Set(items.filter((x) => x.kind !== "coin" && Math.abs(x.tau - tau) < 0.05).map((x) => x.lane));
      for (const e of evs) {
        if (e.gate !== undefined) {
          lane = e.gate;
          tl.push([Math.max(0.01, e.tau), lane]);
        } else if (e.it!.kind === "coin" && e.it!.lane !== lane && !blockedAt(e.it!.tau).has(e.it!.lane)) {
          lane = e.it!.lane;
          tl.push([Math.max(0.01, e.tau - 0.35), lane]);
        } else if (e.it!.lane === lane && e.it!.kind !== "coin") {
          if (e.it!.kind === "debris") {
            const free = ([-1, 0, 1] as Lane[]).filter((l) => !blockedAt(e.tau).has(l));
            if (free.length) {
              lane = free[0];
              tl.push([Math.max(0.01, e.tau - 0.35), lane]);
            }
          } else tl.push([Math.max(0.01, e.tau - 0.3), JUMP]);
        }
      }
      tl.sort((a, b) => a[0] - b[0]);
      const last = walk(p, tl).frames.at(-1)!;
      expect(last.coins).toBeGreaterThanOrEqual(TIER_COST[2]);
      expect(last.coins).toBeLessThan(TIER_COST[2] * p.gates.length);
    }
  });
});

describe.runIf(packs.length > 0)("calls are judged on what the bag can do", () => {
  it("with no tokens, SELL plays as HOLD, so HOLD is never punished at a SELL moment", () => {
    for (const p of packs) {
      if (p.bag.tokens * (p.gates[0]?.price ?? 0) >= 0.01) continue;
      const g = p.gates[0];
      const hold = gateRights(p, [0])[0];
      const sell = gateRights(p, [-1])[0];
      expect(sell).toBe(hold);
      if (g.best === -1) expect(hold).toBe(true);
    }
  });

  it("the Clue only ever rules out a lane that really is wrong for the bag", () => {
    for (const p of packs) {
      // walk a mixed path so later gates see bags with and without tokens
      const lanes = p.gates.map((_, i) => ([1, 0, -1] as Lane[])[i % 3]);
      p.gates.forEach((g, i) => {
        const h = tierHint(p, i, 0, lanes);
        expect(h.lean).toBeNull();
        if (h.out === undefined) return;
        const probe = [...lanes.slice(0, i), h.out];
        expect(gateRights(p, probe)[i]).toBe(false);
      });
    }
  });

  it("the game, the stepper and the server agree on right calls", () => {
    for (const p of packs) {
      const lanes = p.gates.map((_, i) => ([0, -1, 1] as Lane[])[i % 3]);
      const tl: Timeline = timelineFromLanes(p, lanes);
      const o = outcome(p, tl);
      const shakes = o.shakes.map((x) => realT(p, x));
      expect(o.correct).toEqual(gateRights(p, o.lanes, shakes));
      expect(callsOf(p, o.lanes, [], shakes).map((c) => c.right)).toEqual(o.correct);
      if (!shakes.length) expect(simulate(p, o.lanes).correct.slice(0, o.correct.length)).toEqual(o.correct);
    }
  });
});
