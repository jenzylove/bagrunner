import { describe, expect, it } from "vitest";
import type { Lane } from "@/pack/types";
import { runnerTitle, type RunHistory } from "./titles";

const run = (pairs: [Lane, Lane][]): RunHistory => ({ at: 0, picks: pairs.map(([lane, best]) => ({ lane, best })) });
const times = (k: number, r: RunHistory) => Array.from({ length: k }, () => r);

describe("runner titles", () => {
  it("needs five runs", () => {
    expect(runnerTitle(times(4, run([[1, 1]])))).toBeNull();
  });
  it("names each habit from the lanes against what the price did", () => {
    expect(runnerTitle(times(5, run([[1, 1], [-1, -1], [0, 0]])))!.name).toBe("Canary Whisperer");
    expect(runnerTitle(times(5, run([[-1, -1], [-1, -1], [-1, -1], [-1, 1], [0, 1], [1, -1]])))!.name).toBe("Exit Sniper");
    expect(runnerTitle(times(5, run([[-1, 1], [0, 0], [1, -1], [0, 1]])))!.name).toBe("Paper Hands");
    expect(runnerTitle(times(5, run([[0, -1], [1, -1], [0, 1], [-1, 0]])))!.name).toBe("Diamond Fool");
  });
});
