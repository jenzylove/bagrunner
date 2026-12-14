// Does a kind of moment tell you anything? Each signal read against the base rate of every moment
// in the same data, with the count behind it. Pure, unit tested.
import { MOMENT_LABEL, type MomentKind } from "./moments";
import { MIN_SIGNAL_MOMENTS, type MarketHalf, type SignalRead } from "./report";
import type { Lane } from "./types";

export type Edge = {
  kind: MomentKind;
  n: number;
  /** the way the price moved more often than usual after this kind of moment: -1 fell, 1 rose */
  lean: -1 | 1;
  hits: number; // moments that moved the lean's way
  rate: number; // percent of these moments that moved the lean's way
  baseRate: number; // percent of all moments that moved that way
  points: number; // rate minus baseRate
  /** a one sided z score of rate against baseRate; 1.96 or more counts as a real edge */
  z: number;
  real: boolean;
  medianMovePct: number;
  /** the call this edge argues for: SELL before a fall, BUY MORE before a rise */
  call: Lane;
};

/** Two standard errors over the base rate, with enough moments, before a signal is called an edge. */
export const EDGE_Z = 1.96;

const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function edgeOf(s: SignalRead, base: MarketHalf["base"]): Edge {
  const side = (hits: number, baseHits: number) => {
    const p0 = baseHits / Math.max(1, base.moments);
    const p = hits / Math.max(1, s.moments);
    const se = Math.sqrt((p0 * (1 - p0)) / Math.max(1, s.moments));
    return { hits, p, p0, z: se > 0 ? (p - p0) / se : 0 };
  };
  const fell = side(s.fell, base.fell);
  const rose = side(s.rose, base.rose);
  const pick = fell.p - fell.p0 >= rose.p - rose.p0 ? { ...fell, lean: -1 as const } : { ...rose, lean: 1 as const };
  const rate = pctOf(pick.hits, s.moments);
  const baseRate = pctOf(pick.lean === -1 ? base.fell : base.rose, base.moments);
  const z = Math.round(pick.z * 100) / 100;
  return {
    kind: s.kind,
    n: s.moments,
    lean: pick.lean,
    hits: pick.hits,
    rate,
    baseRate,
    points: rate - baseRate,
    z,
    real: s.moments >= MIN_SIGNAL_MOMENTS && z >= EDGE_Z,
    medianMovePct: s.medianMovePct,
    call: pick.lean,
  };
}

/** Every signal in the data: real edges first, then readable ones by how far they beat the base rate, then those with too few moments. */
export function edgesOf(m: MarketHalf | null): Edge[] {
  if (!m) return [];
  return m.signals.map((s) => edgeOf(s, m.base)).sort((a, b) => Number(b.real) - Number(a.real) || Number(b.n >= MIN_SIGNAL_MOMENTS) - Number(a.n >= MIN_SIGNAL_MOMENTS) || b.z - a.z || b.n - a.n);
}

/** The lesson in one sentence, with the count, or the honest "no edge" version. */
export function edgeSentence(e: Edge): string {
  const moved = e.lean === -1 ? "fell" : "rose";
  const what = `When ${MOMENT_LABEL[e.kind]}, the price ${moved} next ${e.hits} of ${e.n} times (${e.rate}%), against ${e.baseRate}% for any moment.`;
  if (e.n < MIN_SIGNAL_MOMENTS) return `${what} Too few moments to call it yet.`;
  if (e.real) return `${what} That is a real edge: ${e.lean === -1 ? "selling" : "buying more"} here beat the odds.`;
  return `${what} That is no clear edge, so this alone is not a reason to ${e.lean === -1 ? "sell" : "buy"}.`;
}

/** Look one kind up in a list of edges. */
export const edgeFor = (edges: Edge[], kind: MomentKind) => edges.find((e) => e.kind === kind) ?? null;
