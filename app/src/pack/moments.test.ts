import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { addToCrowd, addToPlayer, addToWeek, callsOf, isoWeek, MOMENT_KINDS, momentOf, weekRange, type RunRecord } from "./moments";
import type { Gate, Hint, HintKind, Lane, RunPack } from "./types";

const dir = path.join(__dirname, "../../public/packs");
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

const hint = (kind: HintKind, lean: Lane | null, strength: number): Hint => ({ kind, cutoff: 0, inputsFrom: 0, inputsUntil: 0, lean, strength, headline: "", facts: [], source: "" });
const flat = { prices: { t0: 0, step: 60 as const, close: Array(200).fill(1), vol: Array(200).fill(0) } };
const gate = (h: Partial<Record<HintKind, Hint>>, t = 100 * 60): Pick<Gate, "t" | "hints"> => ({
  t,
  hints: { whale: hint("whale", null, 0), crowd: hint("crowd", null, 0), sonar: hint("sonar", null, 0), smart: hint("smart", null, 0), ...h },
});

describe("moments", () => {
  it("names the moment from the strongest signal", () => {
    expect(momentOf(flat, gate({ whale: hint("whale", -1, 0.8), smart: hint("smart", 1, 0.6) }))).toBe("whales_selling");
    expect(momentOf(flat, gate({ smart: hint("smart", 1, 0.9), whale: hint("whale", -1, 0.5) }))).toBe("smart_buying");
    expect(momentOf(flat, gate({ sonar: hint("sonar", -1, 0.7) }))).toBe("exit_thinning");
    expect(momentOf(flat, gate({ crowd: hint("crowd", 1, 0.8) }))).toBe("real_buyers");
  });

  it("a weak or neutral signal falls back to the price move into the moment", () => {
    expect(momentOf(flat, gate({ whale: hint("whale", -1, 0.2), crowd: hint("crowd", 0, 0.9) }))).toBe("quiet");
    const close = Array(200).fill(1).map((_, i) => (i >= 90 ? 0.9 : 1));
    expect(momentOf({ prices: { ...flat.prices, close } }, gate({}))).toBe("after_drop");
    const up = Array(200).fill(1).map((_, i) => (i >= 90 ? 1.1 : 1));
    expect(momentOf({ prices: { ...flat.prices, close: up } }, gate({}))).toBe("after_pump");
  });

  it("every real pack's moments are named without reading the outcome", () => {
    for (const p of packs)
      for (const g of p.gates) {
        const a = momentOf(p, g);
        const b = momentOf(p, { ...g, ...({ best: -g.best, next: { t: 0, price: 0, changePct: 999 } } as object) } as Gate);
        expect(MOMENT_KINDS).toContain(a);
        expect(b).toBe(a);
      }
  });

  it("a right call costs nothing and a wrong one costs what fixing it would add", () => {
    for (const p of packs.slice(0, 6)) {
      const wrong = p.gates.map((g) => (g.best === 1 ? -1 : 1) as Lane);
      const calls = callsOf(p, wrong);
      const best = callsOf(p, p.gates.map((g) => g.best));
      expect(best.every((c) => c.impactPct === 0)).toBe(true);
      for (const c of calls) if (c.right) expect(c.impactPct).toBe(0);
      else expect(c.impactPct).toBeGreaterThanOrEqual(0);
      expect(calls.length).toBe(p.gates.length);
      expect(calls.some((c) => c.impactPct > 0)).toBe(true);
    }
  });
});

describe("tallies", () => {
  const p = packs[0];
  const run = (id: string, lanes: Lane[]): RunRecord => ({ scoreId: id, packId: p.id, at: 1_797_000_000, symbol: "X", wallet: "w", identity: "bot", caught: false, beatThem: true, beatHold: false, calls: callsOf(p, lanes) });

  it("crowd counts lanes per gate and handles caught runs", () => {
    let c = addToCrowd(null, p, p.gates.map(() => 1 as Lane));
    c = addToCrowd(c, p, [-1]);
    expect(c.runs).toBe(2);
    expect(c.gates[0]).toEqual([1, 0, 1]);
    if (p.gates.length > 1) expect(c.gates[1]).toEqual([0, 0, 1]);
  });

  it("a player keeps one record per score and the week counts players once", () => {
    let pl = addToPlayer(null, "dev-abc123", run("s1", [0]));
    pl = addToPlayer(pl, "dev-abc123", run("s1", [0]));
    pl = addToPlayer(pl, "dev-abc123", run("s2", [1]));
    expect(pl.runs.map((r) => r.scoreId)).toEqual(["s1", "s2"]);
    let w = addToWeek(null, "2026-W50", "dev-abc123", run("s1", [0]));
    w = addToWeek(w, "2026-W50", "dev-abc123", run("s2", [1]));
    expect(w.runs).toBe(2);
    expect(w.players).toEqual(["dev-abc123"]);
    const total = Object.values(w.byMoment).reduce((s, t) => s + (t?.calls ?? 0), 0);
    expect(total).toBe(2);
  });

  it("a call made after a bought hint never counts as reading the market", () => {
    const lanes = p.gates.map(() => 0 as Lane);
    const calls = callsOf(p, lanes, lanes.map((_, i) => (i === 0 ? 2 : -1)));
    expect(calls[0].hinted).toBe(true);
    if (calls.length > 1) expect(calls[1].hinted).toBe(false);
    const w = addToWeek(null, "2026-W50", "dev-abc123", { ...run("s3", lanes), calls });
    const total = Object.values(w.byMoment).reduce((s, t) => s + (t?.calls ?? 0), 0);
    expect(total).toBe(calls.length - 1);
  });

  it("iso weeks round trip", () => {
    expect(isoWeek(Date.UTC(2026, 11, 10) / 1000)).toBe("2026-W50");
    expect(isoWeek(Date.UTC(2027, 0, 1) / 1000)).toBe("2026-W53");
    const r = weekRange("2026-W50")!;
    expect(new Date(r.start * 1000).toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(isoWeek(r.start)).toBe("2026-W50");
    expect(isoWeek(r.end - 1)).toBe("2026-W50");
  });
});
