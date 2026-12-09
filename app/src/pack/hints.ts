// Power up hints. Each hint reads only data stamped strictly before its gate.
// Every hint records the earliest and latest input it read, so a test (and /proof) can check it.
import type { Hint, HintKind, Lane, LiquidityEvent, Rules, Trade } from "./types";

export type HintInputs = {
  gateT: number;
  wallet: string; // the run's wallet, left out of crowd and smart money reads
  trades: Trade[]; // market trades on the token (any time; filtered here)
  holders: [number, number][]; // [unix seconds, holder count]
  liquidity: LiquidityEvent[] | null; // null when CoinGecko does not track this pool's DEX
  rules: Rules;
};

const usd = (x: number) => {
  const a = Math.abs(x);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `$${(a / 1e3).toFixed(1)}k` : `$${a.toFixed(0)}`;
  return x < 0 ? `-${s}` : s;
};
const pct = (x: number) => `${x >= 0 ? "+" : ""}${x.toFixed(1)}%`;

function span(ts: number[], cutoff: number) {
  if (!ts.length) return { inputsFrom: cutoff, inputsUntil: cutoff - 1 };
  return { inputsFrom: Math.min(...ts), inputsUntil: Math.max(...ts) };
}

const before = (xs: Trade[], from: number, to: number) => xs.filter((x) => x.t >= from && x.t < to);

export function whaleWatch(inp: HintInputs): Hint {
  const H = inp.rules.hintWindowMinutes * 60;
  const w = before(inp.trades, inp.gateT - H, inp.gateT);
  const sizes = w.map((x) => x.usd).sort((a, b) => a - b);
  const p90 = sizes.length ? sizes[Math.floor(sizes.length * 0.9)] : 0;
  const floor = Math.max(500, p90);
  const whales = w.filter((x) => x.usd >= floor);
  const net = whales.reduce((s, x) => s + (x.side === "buy" ? x.usd : -x.usd), 0);
  const gross = whales.reduce((s, x) => s + x.usd, 0);
  // holder counts come in about 15 minute buckets; only use buckets that closed before the gate
  const hs = inp.holders.filter(([t]) => t < inp.gateT - 900);
  const last = hs[hs.length - 1];
  const sixAgo = [...hs].reverse().find(([t]) => t <= inp.gateT - 6 * 3600) ?? hs[0];
  const holderChange = last && sixAgo && sixAgo[1] > 0 ? ((last[1] - sixAgo[1]) / sixAgo[1]) * 100 : null;
  let lean: Lane | null = null;
  let strength = 0;
  if (whales.length) {
    const tilt = gross > 0 ? net / gross : 0;
    lean = tilt > 0.2 ? 1 : tilt < -0.2 ? -1 : 0;
    strength = Math.min(1, Math.abs(tilt));
    if (holderChange !== null && ((lean === -1 && holderChange < -2) || (lean === 1 && holderChange > 2))) strength = Math.min(1, strength + 0.25);
  }
  const top = [...whales].sort((a, b) => b.usd - a.usd).slice(0, 3);
  const headline = !whales.length
    ? "No whale moves in the last hour"
    : net < 0
      ? `Whales sold ${usd(-net)} more than they bought`
      : net > 0
        ? `Whales bought ${usd(net)} more than they sold`
        : "Whales are split";
  const used = [...whales.map((x) => x.t), ...(last ? [last[0]] : []), ...(sixAgo ? [sixAgo[0]] : [])];
  return {
    kind: "whale",
    cutoff: inp.gateT,
    ...span(used, inp.gateT),
    lean,
    strength: round(strength),
    headline,
    facts: [
      { label: "Whale trades (top 10% by size, at least $500)", value: String(whales.length) },
      ...top.map((x, k) => ({ label: `Biggest ${k + 1}`, value: `${x.side === "buy" ? "Bought" : "Sold"} ${usd(x.usd)}` })),
      { label: "Holders, last 6 hours", value: holderChange === null ? "No holder data" : pct(holderChange) },
    ],
    source: "Trades within time range by token; historical token holders chart",
  };
}

/** Wallets that trade like bots: many trades in the window, or the same size again and again on both sides. */
export function botWallets(w: Trade[]): Set<string> {
  const by = new Map<string, Trade[]>();
  for (const x of w) by.set(x.wallet, [...(by.get(x.wallet) ?? []), x]);
  const bots = new Set<string>();
  for (const [wal, xs] of by) {
    if (xs.length >= 6) {
      bots.add(wal);
      continue;
    }
    const sides = new Set(xs.map((x) => x.side));
    const sizes = new Map<string, number>();
    for (const x of xs) {
      const k = x.usd.toPrecision(2);
      sizes.set(k, (sizes.get(k) ?? 0) + 1);
    }
    if (sides.size === 2 && Math.max(...sizes.values()) >= 3) bots.add(wal);
  }
  return bots;
}

export function crowdCheck(inp: HintInputs): Hint {
  const H = inp.rules.hintWindowMinutes * 60;
  const w = before(inp.trades, inp.gateT - H, inp.gateT).filter((x) => x.wallet !== inp.wallet);
  const bots = botWallets(w);
  const botTrades = w.filter((x) => bots.has(x.wallet)).length;
  const botShare = w.length ? botTrades / w.length : 0;
  const traders = new Set(w.map((x) => x.wallet)).size;
  const sorted = [...w].sort((a, b) => a.t - b.t);
  const move = sorted.length >= 2 && sorted[0].price > 0 ? ((sorted[sorted.length - 1].price - sorted[0].price) / sorted[0].price) * 100 : 0;
  let lean: Lane | null = null;
  let strength = 0;
  if (w.length >= 10) {
    if (move > 3 && botShare >= 0.5) {
      lean = -1; // a pump driven by bots
      strength = botShare;
    } else if (move > 3 && botShare < 0.3) {
      lean = 1; // real people are buying it up
      strength = 1 - botShare;
    } else if (move < -3) {
      lean = -1;
      strength = 0.4;
    } else {
      lean = 0;
      strength = 0.3;
    }
  }
  const headline =
    w.length < 10
      ? "Too quiet to read the crowd"
      : botShare >= 0.5
        ? `${Math.round(botShare * 100)}% of the crowd are bots`
        : `${traders} traders, only ${Math.round(botShare * 100)}% bots`;
  return {
    kind: "crowd",
    cutoff: inp.gateT,
    ...span(w.map((x) => x.t), inp.gateT),
    lean,
    strength: round(strength),
    headline,
    facts: [
      { label: "Trades in the last hour", value: String(w.length) },
      { label: "Unique traders", value: String(traders) },
      { label: "Trades by bot like wallets", value: `${Math.round(botShare * 100)}%` },
      { label: "Price move in that hour", value: pct(move) },
    ],
    source: "Trades within time range by token",
  };
}

export function liquiditySonar(inp: HintInputs): Hint {
  const H = inp.rules.hintWindowMinutes * 60;
  if (inp.liquidity) {
    const ev = inp.liquidity.filter((e) => e.t >= inp.gateT - 6 * 3600 && e.t < inp.gateT);
    const added = ev.filter((e) => e.kind === "add").reduce((s, e) => s + e.usd, 0);
    const removed = ev.filter((e) => e.kind === "remove").reduce((s, e) => s + e.usd, 0);
    if (ev.length) {
      const crumbling = removed > 1000 && removed > added * 1.5;
      return {
        kind: "sonar",
        cutoff: inp.gateT,
        ...span(ev.map((e) => e.t), inp.gateT),
        lean: crumbling ? -1 : 0,
        strength: round(crumbling ? Math.min(1, removed / (added + removed)) : 0.3),
        headline: crumbling ? `${usd(removed)} of liquidity pulled in 6 hours` : "Liquidity is holding",
        facts: [
          { label: "Liquidity added, last 6 hours", value: usd(added) },
          { label: "Liquidity removed, last 6 hours", value: usd(removed) },
        ],
        source: "Pool liquidity events",
      };
    }
  }
  // fallback where liquidity events are not tracked (or quiet): sell pressure from trades
  const w = before(inp.trades, inp.gateT - H, inp.gateT);
  const sells = w.filter((x) => x.side === "sell").reduce((s, x) => s + x.usd, 0);
  const total = w.reduce((s, x) => s + x.usd, 0);
  const share = total > 0 ? sells / total : 0;
  const crumbling = w.length >= 10 && share > 0.6;
  return {
    kind: "sonar",
    cutoff: inp.gateT,
    ...span(w.map((x) => x.t), inp.gateT),
    lean: w.length < 10 ? null : crumbling ? -1 : share < 0.4 ? 1 : 0,
    strength: round(w.length < 10 ? 0 : Math.abs(share - 0.5) * 2),
    headline: w.length < 10 ? "Too quiet to read the exit" : crumbling ? `Sellers are ${Math.round(share * 100)}% of the flow` : "The exit looks solid",
    facts: [
      { label: "Sell volume, last hour", value: usd(sells) },
      { label: "All volume, last hour", value: usd(total) },
      { label: "Liquidity events", value: inp.liquidity ? "None in the last 6 hours" : "Not tracked for this pool's DEX" },
    ],
    source: inp.liquidity ? "Pool liquidity events; trades within time range by token" : "Trades within time range by token",
  };
}

/** Realised profit per wallet from the trades seen so far (average cost), all before the gate. */
export function realisedProfit(trades: Trade[]): Map<string, { profit: number; cost: number }> {
  const st = new Map<string, { held: number; cost: number; profit: number; spent: number }>();
  for (const x of [...trades].sort((a, b) => a.t - b.t)) {
    const s = st.get(x.wallet) ?? { held: 0, cost: 0, profit: 0, spent: 0 };
    if (x.side === "buy") {
      s.held += x.tokenAmount;
      s.cost += x.usd;
      s.spent += x.usd;
    } else if (s.held > 0) {
      const q = Math.min(x.tokenAmount, s.held);
      const avg = s.cost / s.held;
      s.profit += q * x.price - q * avg;
      s.cost -= q * avg;
      s.held -= q;
    }
    st.set(x.wallet, s);
  }
  return new Map([...st].map(([k, v]) => [k, { profit: v.profit, cost: v.spent }]));
}

export function smartMoney(inp: HintInputs): Hint {
  const H = inp.rules.hintWindowMinutes * 60;
  const past = inp.trades.filter((x) => x.t < inp.gateT && x.wallet !== inp.wallet);
  const pr = realisedProfit(past);
  const smart = new Set([...pr].filter(([, v]) => v.profit >= 100 && v.cost > 0 && v.profit / v.cost >= 0.2).map(([k]) => k));
  const recent = past.filter((x) => x.t >= inp.gateT - H && smart.has(x.wallet));
  const net = recent.reduce((s, x) => s + (x.side === "buy" ? x.usd : -x.usd), 0);
  const active = new Set(recent.map((x) => x.wallet)).size;
  const lean: Lane | null = !active ? null : net > 0 ? 1 : net < 0 ? -1 : 0;
  const usedTs = past.filter((x) => smart.has(x.wallet)).map((x) => x.t);
  return {
    kind: "smart",
    cutoff: inp.gateT,
    ...span(usedTs, inp.gateT),
    lean,
    strength: round(active ? Math.min(1, 0.4 + active * 0.15) : 0),
    headline: !active
      ? smart.size
        ? `${smart.size} proven winners, all quiet now`
        : "No proven winners in sight"
      : net >= 0
        ? `${active} proven winner${active > 1 ? "s" : ""} bought ${usd(net)}`
        : `${active} proven winner${active > 1 ? "s" : ""} sold ${usd(-net)}`,
    facts: [
      { label: "Wallets already up 20% or more on this token before now", value: String(smart.size) },
      { label: "Of them, active in the last hour", value: String(active) },
      { label: "Their net flow", value: usd(net) },
    ],
    source: "Trades within time range by token (profit worked out from trades before the gate)",
  };
}

export function hintsFor(inp: HintInputs): Record<HintKind, Hint> {
  return { whale: whaleWatch(inp), crowd: crowdCheck(inp), sonar: liquiditySonar(inp), smart: smartMoney(inp) };
}

const round = (x: number) => Math.round(x * 100) / 100;
