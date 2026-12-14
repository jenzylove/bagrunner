import { describe, expect, it } from "vitest";
import { addToWeek, type Call, type Player, type RunRecord } from "./moments";
import { playersHalf, profileOf } from "./profile";
import type { Lane } from "./types";

const call = (moment: Call["moment"], lane: Lane, best: Lane, impactPct = 0): Call => ({ gate: 0, moment, lane, best, right: lane === best, impactPct });
const run = (id: string, calls: Call[], extra: Partial<RunRecord> = {}): RunRecord => ({ scoreId: id, packId: `p${id}`, at: 1_797_000_000, symbol: "x", wallet: "w", identity: "bot", caught: false, beatThem: false, beatHold: false, calls, ...extra });

describe("trench profile", () => {
  const player: Player = {
    key: "dev-abc123",
    runs: [
      run("1", [call("whales_selling", 1, -1, 8), call("after_pump", 1, 1)], { beatThem: true }),
      run("2", [call("whales_selling", 1, -1, 5), call("after_pump", 1, 1), call("quiet", 0, 0)], { caught: true }),
      run("3", [call("whales_selling", 0, -1, 2), call("after_pump", -1, 1, 4)]),
    ],
  };

  it("finds the weak spot by what it cost and states the usual lane", () => {
    const p = profileOf(player, null);
    expect(p.runs).toBe(3);
    expect(p.caught).toBe(1);
    expect(p.beatThem).toBe(1);
    expect(p.calls).toBe(7);
    expect(p.right).toBe(3);
    expect(p.weak?.kind).toBe("whales_selling");
    expect(p.weak?.lostPct).toBe(15);
    expect(p.weak?.usual).toBe(1);
    expect(p.weak?.usualShare).toBe(67);
    expect(p.strong?.kind).toBe("after_pump");
    expect(p.habit?.name).toBe("Top Buyer");
    expect(p.crowdAccuracy).toBeNull();
  });

  it("one run with one costly miss already gives a first read, marked as early", () => {
    const one: Player = { key: "dev-one", runs: [run("1", [call("whales_selling", 0, 1, 9.7), call("after_pump", 1, 1), call("quiet", 0, 0, 0)])] };
    const p = profileOf(one, null);
    expect(p.weak?.kind).toBe("whales_selling");
    expect(p.weakEarly).toBe(true);
    expect(profileOf(player, null).weakEarly).toBe(false);
    const clean: Player = { key: "dev-clean", runs: [run("1", [call("after_pump", 1, 1)])] };
    expect(profileOf(clean, null).weak).toBeNull();
  });

  it("compares with the crowd only when the week has enough calls", () => {
    let w = null;
    for (let i = 0; i < 6; i++) w = addToWeek(w, "2026-W50", `dev-p${i}`, run(`c${i}`, [call("whales_selling", -1, -1), call("after_pump", 1, 1)]));
    const p = profileOf(player, w);
    expect(p.crowdAccuracy).toBe(100);
    expect(p.weak?.crowdAccuracy).toBe(100);
  });

  it("the players half names the trap from enough calls only", () => {
    let w = null;
    for (let i = 0; i < 5; i++) w = addToWeek(w, "2026-W50", `dev-p${i}`, run(`c${i}`, [call("whales_selling", 1, -1, 6), call("after_pump", 1, 1), call("quiet", 0, 0)]));
    const h = playersHalf(w)!;
    expect(h.players).toBe(5);
    expect(h.trap?.kind).toBe("whales_selling");
    expect(h.trap?.accuracy).toBe(0);
    expect(h.trap?.lostPct).toBe(6);
    expect(["after_pump", "quiet"]).toContain(h.edge?.kind);
    expect(playersHalf(null)).toBeNull();
  });
});
