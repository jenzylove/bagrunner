import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Lane, RunPack } from "@/pack/types";
import { verifyScore } from "@/pack/verdict";
import { courseFor, HIT_STREAK, JUMP, outcome, tauOf, walk, type Timeline } from "./run";
import { tierHint, TIER_COST } from "./tiers";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

/** Sit in one lane, optionally jumping just before each hole in it. */
function sitIn(p: RunPack, lane: Lane, jump: boolean): Timeline {
  const tl: Timeline = [[0.01, lane]];
  if (!jump) return tl;
  for (const it of courseFor(p)) if (it.lane === lane && (it.kind === "crack" || it.kind === "pothole")) tl.push([Math.max(0.02, it.tau - 0.3), JUMP]);
  return tl.sort((a, b) => a[0] - b[0]);
}

describe.runIf(packs.length > 0)("jump, hits and hints", () => {
  it("a jump clears cracks and potholes but never falling debris", () => {
    for (const p of packs) {
      const flat = walk(p, sitIn(p, 0, false), 20);
      const hop = walk(p, sitIn(p, 0, true), 20);
      expect(hop.frames.at(-1)!.hits).toBeLessThanOrEqual(flat.frames.at(-1)!.hits);
      const debris = courseFor(p).filter((x) => x.lane === 0 && x.kind === "debris" && x.tau < 20).length;
      expect(hop.frames.at(-1)!.hits).toBeGreaterThanOrEqual(Math.min(debris, flat.frames.at(-1)!.hits));
    }
  });

  it("three hits close together and the Dump catches you", () => {
    const p = packs[0];
    // walk into every hazard from the start: a streak should end the run early
    const items = courseFor(p).filter((x) => x.kind !== "coin");
    const tl: Timeline = [];
    for (const it of items.slice(0, 6)) tl.push([Math.max(0.01, it.tau - 0.3), it.lane]);
    const w = walk(p, tl.sort((a, b) => a[0] - b[0]));
    const firstThree = items.slice(0, HIT_STREAK.count);
    if (firstThree[HIT_STREAK.count - 1].tau - firstThree[0].tau <= HIT_STREAK.within) expect(w.caughtAt).not.toBeNull();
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
