import { describe, expect, it } from "vitest";
import { currentX, initialLane, laneName, laneX, LANE_SWITCH_MS, steer, swipeDir } from "./lanes";

describe("lanes", () => {
  it("starts centred on HOLD", () => {
    const s = initialLane();
    expect(s.lane).toBe(0);
    expect(currentX(s, 0)).toBe(0);
    expect(laneName(s.lane)).toBe("HOLD");
  });

  it("steers one lane at a time and clamps at the edges", () => {
    let s = initialLane();
    s = steer(s, -1, 0);
    expect(s.lane).toBe(-1);
    const same = steer(s, -1, 10);
    expect(same).toBe(s);
    s = steer(s, 1, 200);
    s = steer(s, 1, 400);
    expect(s.lane).toBe(1);
    expect(steer(s, 1, 500)).toBe(s);
  });

  it("eases into the target lane within the switch time", () => {
    const s = steer(initialLane(), 1, 1000);
    expect(currentX(s, 1000)).toBe(0);
    const mid = currentX(s, 1000 + LANE_SWITCH_MS / 2);
    expect(mid).toBeGreaterThan(laneX(1) / 2); // ease out is past half at half time
    expect(currentX(s, 1000 + LANE_SWITCH_MS)).toBeCloseTo(laneX(1));
    expect(currentX(s, 5000)).toBeCloseTo(laneX(1));
  });

  it("re-steers from the current position mid switch, no snapping", () => {
    let s = steer(initialLane(), 1, 0);
    const xMid = currentX(s, LANE_SWITCH_MS / 3);
    s = steer(s, -1, LANE_SWITCH_MS / 3);
    expect(s.from).toBeCloseTo(xMid);
    expect(s.lane).toBe(0);
  });

  it("reads swipes, ignoring small and vertical moves", () => {
    expect(swipeDir(-80, 5)).toBe(-1);
    expect(swipeDir(80, 5)).toBe(1);
    expect(swipeDir(10, 0)).toBe(0);
    expect(swipeDir(40, 120)).toBe(0);
  });
});
