import { describe, expect, it } from "vitest";
import { addLiveCall, canCall, crowdRight, gradeDue, gradeLive, liveRecord, liveState, liveWindow, pickLive, retally, LIVE_SETTLE_SEC, type LiveSummary } from "./live";
import type { Candle } from "./types";

const c = (t: number, o: number, cl: number): Candle => [t, o, Math.max(o, cl), Math.min(o, cl), cl, 100];

describe("live call", () => {
  const t = 1_800_000_000;
  const w = liveWindow(t);

  it("takes calls only before the cutoff", () => {
    const call = { cutoff: w.cutoff, result: null };
    expect(canCall(call, t)).toBe(true);
    expect(canCall(call, w.cutoff - 1)).toBe(true);
    expect(canCall(call, w.cutoff)).toBe(false);
    expect(liveState(call, w.cutoff + 10)).toBe("grading");
  });

  it("grades only on candles inside the window after the cutoff", () => {
    const candles = [c(t, 1, 100), c(w.cutoff - 60, 100, 200), c(w.cutoff, 1, 1.02), c(w.cutoff + 600, 1.02, 0.9), c(w.end, 0.9, 50)];
    const r = gradeLive(candles, w.cutoff, w.end, w.end + 600);
    expect(r.startPrice).toBe(1);
    expect(r.endPrice).toBe(0.9);
    expect(r.changePct).toBe(-10);
    expect(r.best).toBe(-1);
    expect(r.candles).toBe(2);
  });

  it("calls a small or empty window a hold", () => {
    expect(gradeLive([c(w.cutoff, 1, 1.03)], w.cutoff, w.end, 0).best).toBe(0);
    expect(gradeLive([], w.cutoff, w.end, 0)).toMatchObject({ best: 0, candles: 0, changePct: 0 });
    expect(gradeLive([c(w.cutoff + 60, 1, 1.2)], w.cutoff, w.end, 0).best).toBe(1);
  });

  it("waits for the window to close and the candles to settle", () => {
    expect(gradeDue({ end: w.end, result: null }, w.end)).toBe(false);
    expect(gradeDue({ end: w.end, result: null }, w.end + LIVE_SETTLE_SEC)).toBe(true);
  });

  it("replaces a changed call and keeps the tally right", () => {
    const a = addLiveCall(null, "dev-abcdef", "live-1", -1, t);
    expect(a.changed).toBeNull();
    const tally = retally([0, 0, 0], -1, a.changed);
    const b = addLiveCall(a.player, "dev-abcdef", "live-1", 1, t + 5);
    expect(b.player.calls).toHaveLength(1);
    expect(retally(tally, 1, b.changed)).toEqual([0, 0, 1]);
  });

  it("builds a record from graded calls and counts the rest as pending", () => {
    const sums: LiveSummary[] = [
      { id: "a", t, symbol: "X", kind: "whales_selling", best: -1, changePct: -8, calls: 3 },
      { id: "b", t, symbol: "Y", kind: "quiet", best: 0, changePct: 1, calls: 2 },
      { id: "c", t, symbol: "Z", kind: "bot_pump", best: null, changePct: null, calls: 1 },
    ];
    const p = { key: "dev-abcdef", calls: [ { id: "a", lane: -1 as const, at: t }, { id: "b", lane: 1 as const, at: t }, { id: "c", lane: 0 as const, at: t } ] };
    expect(liveRecord(p, sums)).toMatchObject({ graded: 2, right: 1, accuracy: 50, pending: 1, calls: 3 });
    expect(liveRecord(null, sums).accuracy).toBeNull();
  });

  it("picks a signal over a quiet moment, then the kind players miss most", () => {
    const cands = [
      { kind: "quiet" as const, strength: 0.9 },
      { kind: "whales_buying" as const, strength: 0.8 },
      { kind: "bot_pump" as const, strength: 0.5 },
    ];
    expect(pickLive(cands, {})?.kind).toBe("whales_buying");
    expect(pickLive(cands, { bot_pump: 4, whales_buying: 1 })?.kind).toBe("bot_pump");
    expect(pickLive([], {})).toBeNull();
  });

  it("scores the crowd on a graded call", () => {
    expect(crowdRight({ tally: [2, 1, 1], result: { best: -1, startPrice: 1, endPrice: 0.9, changePct: -10, candles: 9, at: 0 } })).toEqual({ n: 4, right: 2, pct: 50 });
    expect(crowdRight({ tally: [0, 0, 0], result: null })).toBeNull();
  });
});
