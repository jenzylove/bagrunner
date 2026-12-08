import type { HintKind, Lane } from "@/pack/types";

export const usd = (x: number) => {
  const a = Math.abs(x);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `$${Math.round(a).toLocaleString("en-US")}` : `$${a.toLocaleString("en-US", { maximumFractionDigits: a < 10 ? 2 : 0 })}`;
  return x < 0 ? `-${s}` : s;
};
export const pct = (x: number, digits = 1) => {
  const v = Number(x.toFixed(digits));
  return `${v >= 0 ? "+" : ""}${(v === 0 ? 0 : v).toFixed(digits)}%`;
};
export const clock = (t: number) => new Date(t * 1000).toISOString().slice(11, 16) + " UTC";
export const dayLabel = (t: number) =>
  new Date(t * 1000).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const LANE_NAME: Record<Lane, string> = { [-1]: "SELL", 0: "HOLD", 1: "BUY MORE" };
export const LANE_EMOJI: Record<Lane, string> = { [-1]: "🟥", 0: "⬜", 1: "🟩" };
export const LANE_CLASS: Record<Lane, string> = { [-1]: "text-sell", 0: "text-paper", 1: "text-buy" };

export const POWERUPS: Record<HintKind, { name: string; key: string; what: string; data: string; icon: string }> = {
  whale: { name: "Whale Watch", key: "W", icon: "🐋", what: "Giant shadows sweep over the lane the whales lean to.", data: "Big trades in the hour before, holder count trend" },
  crowd: { name: "Crowd Check", key: "C", icon: "👥", what: "A crowd runs in a lane. Cardboard cutouts mean the pump is bots.", data: "Unique traders vs repeat same size trades" },
  sonar: { name: "Liquidity Sonar", key: "L", icon: "📡", what: "The SELL bridge looks solid or crumbling.", data: "Liquidity events, sell pressure" },
  smart: { name: "Smart Money", key: "S", icon: "👣", what: "Glowing footprints in the lane proven winners took.", data: "Wallets already in profit before this moment" },
};
export const HINT_ORDER: HintKind[] = ["whale", "crowd", "sonar", "smart"];
