// Run Pack: one precomputed JSON per wallet day. The game reads packs, never the live API.
// Every number in a pack comes from CoinGecko data or from a rule written in `rules`.

export type Lane = -1 | 0 | 1; // SELL, HOLD, BUY MORE

/** A trade normalised against one token: buy means the wallet received the token. */
export type Trade = {
  t: number; // unix seconds
  wallet: string;
  side: "buy" | "sell";
  tokenAmount: number;
  usd: number;
  price: number; // token price in USD at the trade
  tx: string;
  pool: string;
};

/** [unix seconds, open, high, low, close, volume USD] */
export type Candle = [number, number, number, number, number, number];

export type LiquidityEvent = { t: number; kind: "add" | "remove"; usd: number };

export type Rules = {
  laneThresholdPct: number; // price move after a gate that makes SELL or BUY MORE the right lane
  sellFraction: number; // SELL sells this share of the tokens held
  buyFraction: number; // BUY MORE spends this share of the cash held
  clusterMinutes: number; // wallet trades this close together form one gate
  minGapMinutes: number; // gates are at least this far apart in real time
  hintWindowMinutes: number; // power ups read trades from this long before a gate
};

export const DEFAULT_RULES: Rules = {
  laneThresholdPct: 5,
  sellFraction: 0.5,
  buyFraction: 0.5,
  clusterMinutes: 20,
  minGapMinutes: 75,
  hintWindowMinutes: 60,
};

export type HintKind = "whale" | "crowd" | "sonar" | "smart";

export type Hint = {
  kind: HintKind;
  cutoff: number; // the gate time; no input may be at or after it
  inputsFrom: number; // earliest input timestamp read
  inputsUntil: number; // latest input timestamp read (must be < cutoff)
  lean: Lane | null; // the lane the data leans to, or null when it says nothing
  strength: number; // 0..1
  headline: string; // short in world text, built by code from the facts
  facts: { label: string; value: string }[];
  source: string; // CoinGecko endpoint(s) behind it
};

export type Gate = {
  i: number;
  t: number; // real time of the moment
  kind: "wallet" | "volume";
  price: number;
  next: { t: number; price: number; changePct: number }; // what the price did until the next decision
  best: Lane; // labelled from `next` with rules.laneThresholdPct
  ghost: Lane; // what the real wallet did here
  ghostUsd: number; // USD the wallet traded here (0 when it did nothing)
  hints: Record<HintKind, Hint>;
};

export type IdentityKind = "legend" | "dev" | "bot" | "exit" | "trader";

export type Identity = {
  kind: IdentityKind;
  title: string;
  rule: string; // the rule that fired, in plain words
  receipts: { label: string; value: string }[];
};

export type Bag = { tokens: number; cash: number };

export type RunPack = {
  v: 1;
  id: string;
  builtAt: number;
  wallet: { address: string; short: string };
  token: { address: string; symbol: string; name: string; image: string | null };
  pool: { address: string; dex: string; name: string; reserveUsd: number };
  window: { start: number; end: number };
  prices: { t0: number; step: 60; close: number[]; vol: number[] };
  bag: Bag & { startPrice: number; startUsd: number; tokenPct: number };
  rules: Rules;
  gates: Gate[];
  /** path: the real bag value per minute, when the ghost is a whole bag rather than one token (Bagday). */
  ghost: { trades: Trade[]; final: Bag & { usd: number }; path?: number[] };
  identity: Identity;
  drama: number;
  sources: string[];
  /** Present on Bagday packs: the whole bag's real day, for the digest. */
  bagday?: import("./bagday").BagDay;
};
