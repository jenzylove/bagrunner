// What the data showed just before each moment, and what players did there. Pure, unit tested.
// A moment's kind uses only the pack's pre gate signals and the price before the gate, never the outcome.
import { applyLane, bagUsd, gateRights, priceBefore, shakeOut } from "./build";
import type { Bag, Gate, HintKind, Lane, RunPack } from "./types";

export type MomentKind =
  | "whales_selling"
  | "whales_buying"
  | "bot_pump"
  | "real_buyers"
  | "sellers_rush"
  | "exit_thinning"
  | "smart_selling"
  | "smart_buying"
  | "after_drop"
  | "after_pump"
  | "quiet";

export const MOMENT_KINDS: MomentKind[] = [
  "whales_selling",
  "whales_buying",
  "bot_pump",
  "real_buyers",
  "sellers_rush",
  "exit_thinning",
  "smart_selling",
  "smart_buying",
  "after_drop",
  "after_pump",
  "quiet",
];

/** Plain names, written to finish the sentence "when ..." */
export const MOMENT_LABEL: Record<MomentKind, string> = {
  whales_selling: "whales are selling",
  whales_buying: "whales are buying",
  bot_pump: "bots are pumping it",
  real_buyers: "real buyers pile in",
  sellers_rush: "sellers rush the exit",
  exit_thinning: "liquidity is being pulled",
  smart_selling: "proven winners are selling",
  smart_buying: "proven winners are buying",
  after_drop: "the price just dropped",
  after_pump: "the price just pumped",
  quiet: "nothing stands out",
};

/** Short titles for cards and tables. */
export const MOMENT_TITLE: Record<MomentKind, string> = {
  whales_selling: "Whales selling",
  whales_buying: "Whales buying",
  bot_pump: "Bot pump",
  real_buyers: "Real buyers",
  sellers_rush: "Sellers rushing",
  exit_thinning: "Exit thinning",
  smart_selling: "Winners selling",
  smart_buying: "Winners buying",
  after_drop: "Just dropped",
  after_pump: "Just pumped",
  quiet: "Quiet",
};

const ORDER: HintKind[] = ["whale", "crowd", "sonar", "smart"];
const SIGNAL_MIN = 0.45; // a signal weaker than this does not name the moment
const MOVE_PCT = 3; // the price move over 15 minutes that names a drop or a pump

/** The 15 minute price move into a gate, in percent. Past only. */
export function moveInto(pack: Pick<RunPack, "prices">, t: number): number {
  const a = priceBefore(pack.prices, t - 15 * 60);
  const b = priceBefore(pack.prices, t);
  return a > 0 ? ((b - a) / a) * 100 : 0;
}

/** Names a moment from the strongest pre gate signal, or from the price move into it. */
export function momentOf(pack: Pick<RunPack, "prices">, g: Pick<Gate, "t" | "hints">): MomentKind {
  const move = moveInto(pack, g.t);
  const strong = ORDER.map((k) => g.hints[k])
    .filter((h) => h && (h.lean === 1 || h.lean === -1) && h.strength >= SIGNAL_MIN)
    .sort((a, b) => b.strength - a.strength || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const top = strong[0];
  if (top) {
    if (top.kind === "whale") return top.lean === -1 ? "whales_selling" : "whales_buying";
    if (top.kind === "crowd") return top.lean === 1 ? "real_buyers" : move > 0 ? "bot_pump" : "sellers_rush";
    if (top.kind === "sonar") return "exit_thinning";
    return top.lean === -1 ? "smart_selling" : "smart_buying";
  }
  if (move <= -MOVE_PCT) return "after_drop";
  if (move >= MOVE_PCT) return "after_pump";
  return "quiet";
}

export type Call = {
  gate: number;
  moment: MomentKind;
  lane: Lane;
  best: Lane;
  right: boolean;
  /** Share of the starting bag this call won or lost against the right call at this moment, on the real price path. */
  impactPct: number;
  /** True when a hint was bought before this call. Every hint reads past the moment, so hinted calls never count as reading skill. */
  hinted?: boolean;
};

/**
 * Every call a run made, with its moment, whether it was right, and what it was worth:
 * the bag after this call against the bag after the right call, both valued at the price when the next decision came.
 */
export function callsOf(pack: RunPack, lanes: Lane[], hints: number[] = [], shakes: number[] = []): Call[] {
  const rights = gateRights(pack, lanes, shakes);
  const start = pack.bag.startUsd || 1;
  let bag: Bag = { tokens: pack.bag.tokens, cash: pack.bag.cash };
  let s = 0;
  return lanes.map((lane, i) => {
    const g = pack.gates[i];
    for (; s < shakes.length && shakes[s] < g.t; s++) bag = shakeOut(bag, pack, shakes[s]);
    const after = applyLane(bag, lane, g.price, pack.pool.reserveUsd, pack.rules);
    let impactPct = 0;
    if (!rights[i]) {
      const ideal = applyLane(bag, g.best, g.price, pack.pool.reserveUsd, pack.rules);
      impactPct = Math.max(0, ((bagUsd(ideal, g.next.price) - bagUsd(after, g.next.price)) / start) * 100);
    }
    bag = after;
    return { gate: i, moment: momentOf(pack, g), lane, best: g.best, right: rights[i], impactPct: Math.round(impactPct * 10) / 10, hinted: (hints[i] ?? -1) >= 0 };
  });
}

// ---------- tallies (pure updates of stored JSON) ----------

/** Lane counts per gate for one wallet day: [SELL, HOLD, BUY MORE]. */
export type Crowd = { packId: string; runs: number; gates: [number, number, number][] };

export const laneIndex = (l: Lane) => l + 1;

export function addToCrowd(c: Crowd | null, pack: Pick<RunPack, "id" | "gates">, lanes: Lane[]): Crowd {
  const out: Crowd = c && c.gates.length === pack.gates.length ? { ...c, gates: c.gates.map((x) => [...x] as [number, number, number]) } : { packId: pack.id, runs: 0, gates: pack.gates.map(() => [0, 0, 0]) };
  out.runs++;
  lanes.forEach((l, i) => {
    if (out.gates[i]) out.gates[i][laneIndex(l)]++;
  });
  return out;
}

export type RunRecord = {
  scoreId: string;
  packId: string;
  at: number;
  symbol: string;
  wallet: string;
  identity: string;
  caught: boolean;
  beatThem: boolean;
  beatHold: boolean;
  calls: Call[];
};

export type Player = { key: string; runs: RunRecord[] };

export const PLAYER_RUNS = 200;

export function addToPlayer(p: Player | null, key: string, run: RunRecord): Player {
  const runs = [...(p?.runs ?? []).filter((r) => r.scoreId !== run.scoreId), run].slice(-PLAYER_RUNS);
  return { key, runs };
}

export type MomentTally = { calls: number; right: number; lanes: [number, number, number]; impactPct: number };

export type Week = {
  week: string; // e.g. 2026-W50
  runs: number;
  caught: number;
  beatThem: number;
  beatHold: number;
  players: string[];
  packs: string[];
  byMoment: Partial<Record<MomentKind, MomentTally>>;
};

export function emptyWeek(week: string): Week {
  return { week, runs: 0, caught: 0, beatThem: 0, beatHold: 0, players: [], packs: [], byMoment: {} };
}

export function addToWeek(w: Week | null, week: string, playerKey: string, run: RunRecord): Week {
  const out: Week = w ? structuredClone(w) : emptyWeek(week);
  out.runs++;
  if (run.caught) out.caught++;
  if (run.beatThem) out.beatThem++;
  if (run.beatHold) out.beatHold++;
  if (!out.players.includes(playerKey)) out.players.push(playerKey);
  if (!out.packs.includes(run.packId)) out.packs.push(run.packId);
  for (const c of run.calls) {
    if (c.hinted) continue; // a bought hint is not a read of the market
    const t = (out.byMoment[c.moment] ??= { calls: 0, right: 0, lanes: [0, 0, 0], impactPct: 0 });
    t.calls++;
    if (c.right) t.right++;
    t.lanes[laneIndex(c.lane)]++;
    t.impactPct = Math.round((t.impactPct + c.impactPct) * 10) / 10;
  }
  return out;
}

/** Sum tallies (days or weeks) into one, for a rolling window. Players are counted once. */
export function mergeWeeks(label: string, ws: (Week | null)[]): Week | null {
  const xs = ws.filter((w): w is Week => !!w && w.runs > 0);
  if (!xs.length) return null;
  const out = emptyWeek(label);
  for (const w of xs) {
    out.runs += w.runs;
    out.caught += w.caught;
    out.beatThem += w.beatThem;
    out.beatHold += w.beatHold;
    for (const p of w.players) if (!out.players.includes(p)) out.players.push(p);
    for (const p of w.packs) if (!out.packs.includes(p)) out.packs.push(p);
    for (const [k, t] of Object.entries(w.byMoment) as [MomentKind, MomentTally][]) {
      const o = (out.byMoment[k] ??= { calls: 0, right: 0, lanes: [0, 0, 0], impactPct: 0 });
      o.calls += t.calls;
      o.right += t.right;
      o.lanes = [o.lanes[0] + t.lanes[0], o.lanes[1] + t.lanes[1], o.lanes[2] + t.lanes[2]];
      o.impactPct = Math.round((o.impactPct + t.impactPct) * 10) / 10;
    }
  }
  return out;
}

/** ISO week name for a unix time, e.g. 2026-W50 (weeks start Monday, UTC). */
export function isoWeek(unix: number): string {
  const d = new Date(Date.UTC(1970, 0, 1) + Math.floor(unix / 86400) * 86400000);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3); // the week's Thursday
  const year = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Monday 00:00 UTC to the next Monday, for an ISO week name. */
export function weekRange(week: string): { start: number; end: number } | null {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!m) return null;
  const year = Number(m[1]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday1 = Date.UTC(year, 0, 4) - ((jan4.getUTCDay() + 6) % 7) * 86400000;
  const start = monday1 / 1000 + (Number(m[2]) - 1) * 7 * 86400;
  return { start, end: start + 7 * 86400 };
}
