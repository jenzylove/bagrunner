// CoinGecko Pro API client. Server side only: the key never reaches the browser.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Candle, LiquidityEvent, Trade } from "@/pack/types";

const BASE = "https://pro-api.coingecko.com/api/v3";
const NET = "solana";
export let callCount = 0;

type Params = Record<string, string | number | undefined>;

export class CgError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    super(`CoinGecko ${status}`);
  }
}

export async function cg<T = unknown>(p: string, params: Params = {}, opts: { cacheSec?: number } = {}): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set");
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]);
  const url = `${BASE}${p}${q.size ? `?${q}` : ""}`;
  const dir = process.env.CG_CACHE_DIR;
  const file = dir ? path.join(dir, createHash("sha1").update(url).digest("hex") + ".json") : null;
  if (file && opts.cacheSec) {
    try {
      const hit = JSON.parse(await readFile(file, "utf8"));
      if (Date.now() / 1000 - hit.at < opts.cacheSec) return hit.body as T;
    } catch {}
  }
  let wait = 800;
  for (let attempt = 0; ; attempt++) {
    callCount++;
    const res = await fetch(url, { headers: { "x-cg-pro-api-key": key, accept: "application/json" }, signal: AbortSignal.timeout(30000) }).catch(
      (e) => ({ ok: false, status: 0, text: async () => String(e) }) as Response,
    );
    if (res.ok) {
      const body = (await res.json()) as T;
      if (file && opts.cacheSec) {
        await mkdir(dir!, { recursive: true });
        await writeFile(file, JSON.stringify({ at: Math.floor(Date.now() / 1000), body }));
      }
      return body;
    }
    const retry = res.status === 0 || res.status === 429 || res.status >= 500;
    if (!retry || attempt >= 4) throw new CgError(res.status, (await res.text()).slice(0, 300));
    await new Promise((r) => setTimeout(r, wait));
    wait *= 2;
  }
}

// ---------- typed reads ----------

type RawTrade = {
  attributes: {
    block_timestamp: string;
    tx_hash: string;
    tx_from_address: string;
    from_token_address: string;
    to_token_address: string;
    from_token_amount: string;
    to_token_amount: string;
    price_from_in_usd: string;
    price_to_in_usd: string;
    volume_in_usd: string;
    pool_address?: string;
  };
};
type Page<T> = { data: T[]; meta?: { next_cursor?: string } };

/** Normalise a CoinGecko trade against one token. Returns null when the token is on neither side. */
export function normTrade(r: RawTrade, token: string, pool = ""): Trade | null {
  const a = r.attributes;
  const t = Math.floor(Date.parse(a.block_timestamp) / 1000);
  const base = { t, wallet: a.tx_from_address, usd: Number(a.volume_in_usd), tx: a.tx_hash, pool: a.pool_address ?? pool };
  if (a.to_token_address === token) return { ...base, side: "buy", tokenAmount: Number(a.to_token_amount), price: Number(a.price_to_in_usd) };
  if (a.from_token_address === token) return { ...base, side: "sell", tokenAmount: Number(a.from_token_amount), price: Number(a.price_from_in_usd) };
  return null;
}

async function walk<T>(p: string, params: Params, maxPages: number, cacheSec?: number): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const page = await cg<Page<T>>(p, { ...params, cursor }, { cacheSec });
    out.push(...page.data);
    cursor = page.meta?.next_cursor;
    if (!cursor || !page.data.length) break;
  }
  return out;
}

/** A wallet's trades on one token between from and to (unix seconds), oldest first. */
export async function walletTokenTrades(wallet: string, token: string, from: number, to: number, maxPages = 5): Promise<Trade[]> {
  const raw = await walk<RawTrade>(`/onchain/networks/${NET}/wallets/${wallet}/trades`, { token, from, to, per_page: 100 }, maxPages, 3600);
  return raw.map((r) => normTrade(r, token)).filter((x): x is Trade => !!x).sort((a, b) => a.t - b.t);
}

/** The wallet's trades on any token in a time range (raw attributes). */
export async function walletAnyTrades(wallet: string, from: number, to: number, maxPages = 3) {
  const raw = await walk<RawTrade>(`/onchain/networks/${NET}/wallets/${wallet}/trades`, { from, to, per_page: 100 }, maxPages, 600);
  return raw.map((r) => r.attributes);
}

/** The wallet's latest trades on any token (times only), for the bot signal. */
export async function walletRecentTimes(wallet: string): Promise<number[]> {
  const page = await cg<Page<RawTrade>>(`/onchain/networks/${NET}/wallets/${wallet}/trades`, { per_page: 100 }, { cacheSec: 3600 });
  return page.data.map((r) => Math.floor(Date.parse(r.attributes.block_timestamp) / 1000));
}

export async function tokenTradesRange(token: string, from: number, to: number, maxPages = 4): Promise<Trade[]> {
  const raw = await walk<RawTrade>(`/onchain/networks/${NET}/tokens/${token}/trades/range`, { from, to, per_page: 300 }, maxPages, 86400);
  return raw.map((r) => normTrade(r, token)).filter((x): x is Trade => !!x);
}

export async function poolTrades(pool: string): Promise<RawTrade[]> {
  return (await cg<Page<RawTrade>>(`/onchain/networks/${NET}/pools/${pool}/trades`, {}, { cacheSec: 600 })).data;
}

/** Minute candles for the token's price in `pool`, covering [from, to]. */
export async function minuteCandles(pool: string, token: string, from: number, to: number): Promise<Candle[]> {
  const out = new Map<number, Candle>();
  let before = to;
  for (let i = 0; i < 6; i++) {
    const body = await cg<{ data: { attributes: { ohlcv_list: Candle[] } } }>(
      `/onchain/networks/${NET}/pools/${pool}/ohlcv/minute`,
      { aggregate: 1, limit: 1000, before_timestamp: before, token, currency: "usd" },
      { cacheSec: 86400 },
    );
    const list = body.data.attributes.ohlcv_list;
    if (!list.length) break;
    for (const c of list) out.set(c[0], c.map(Number) as Candle);
    const earliest = Math.min(...list.map((c) => c[0]));
    if (earliest <= from - 3600 || earliest >= before) break;
    before = earliest;
  }
  return [...out.values()].sort((a, b) => a[0] - b[0]);
}

export async function poolInfo(pool: string) {
  const b = await cg<{ data: { attributes: { name: string; reserve_in_usd: string; address: string }; relationships: { dex: { data: { id: string } } } } }>(
    `/onchain/networks/${NET}/pools/${pool}`,
    {},
    { cacheSec: 3600 },
  );
  return { address: b.data.attributes.address, name: b.data.attributes.name, dex: b.data.relationships.dex.data.id, reserveUsd: Number(b.data.attributes.reserve_in_usd) };
}

export async function tokenInfo(token: string) {
  const b = await cg<{ data: { attributes: { name: string; symbol: string; image_url: string | null; developer_address?: string | null } } }>(
    `/onchain/networks/${NET}/tokens/${token}/info`,
    {},
    { cacheSec: 86400 },
  );
  const a = b.data.attributes;
  return { address: token, name: a.name, symbol: a.symbol, image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null, developer: a.developer_address ?? null };
}

export async function holdersChart(token: string, days: number): Promise<[number, number][]> {
  try {
    const b = await cg<{ data: { attributes: { token_holders_list: [string, number][] } } }>(
      `/onchain/networks/${NET}/tokens/${token}/holders_chart`,
      { days },
      { cacheSec: 3600 },
    );
    return b.data.attributes.token_holders_list.map(([t, n]) => [Math.floor(Date.parse(t) / 1000), Number(n)]);
  } catch {
    return [];
  }
}

/** Liquidity events, or null when CoinGecko does not track this pool's DEX. */
export async function liquidityEvents(pool: string, since: number): Promise<LiquidityEvent[] | null> {
  type Ev = { attributes: Record<string, string> };
  try {
    const raw = await walk<Ev>(`/onchain/networks/${NET}/pools/${pool}/liquidity_events`, {}, 5, 3600);
    const out: LiquidityEvent[] = [];
    for (const e of raw) {
      const a = e.attributes;
      const t = Math.floor(Date.parse(a.block_timestamp) / 1000);
      const kindRaw = (a.kind ?? a.event_type ?? a.type ?? "").toLowerCase();
      const kind = kindRaw.includes("remove") || kindRaw.includes("withdraw") || kindRaw.includes("burn") ? "remove" : "add";
      const usd = Number(a.volume_in_usd ?? a.amount_in_usd ?? a.usd_value ?? 0);
      if (Number.isFinite(t) && t >= since) out.push({ t, kind, usd });
    }
    return out;
  } catch (e) {
    if (e instanceof CgError && e.status === 400) return null;
    throw e;
  }
}

export async function walletPnl(wallet: string) {
  try {
    const b = await cg<{ data: { attributes: { total_realized_pnl_usd: string; total_unrealized_pnl_usd: string; total_tokens: number } } }>(
      `/onchain/wallets/${wallet}/pnl`,
      { networks: NET },
      { cacheSec: 3600 },
    );
    const a = b.data.attributes;
    return { realizedUsd: Number(a.total_realized_pnl_usd), unrealizedUsd: Number(a.total_unrealized_pnl_usd ?? 0), tokens: Number(a.total_tokens) };
  } catch {
    return null;
  }
}

export async function trendingPools(pages = 2) {
  type P = { attributes: { address: string; name: string; reserve_in_usd: string; price_change_percentage: Record<string, string> }; relationships: { base_token: { data: { id: string } }; dex: { data: { id: string } } } };
  const out: P[] = [];
  for (let page = 1; page <= pages; page++) {
    out.push(...(await cg<Page<P>>(`/onchain/networks/${NET}/trending_pools`, { duration: "24h", page }, { cacheSec: 900 })).data);
  }
  return out.map((p) => ({
    pool: p.attributes.address,
    name: p.attributes.name,
    token: p.relationships.base_token.data.id.split("_").slice(1).join("_"),
    dex: p.relationships.dex.data.id,
    reserveUsd: Number(p.attributes.reserve_in_usd),
    h24: Number(p.attributes.price_change_percentage?.h24 ?? 0),
  }));
}
