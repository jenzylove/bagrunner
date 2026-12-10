// Builds a Bagday pack from live CoinGecko data: a wallet's holdings, its swaps and minute prices for the last 24 hours.
import { addPaperLine, addSwapLine, buildBagDay, onPaperOnly, collapseSwaps, SOL_MINT, STABLES, type Holding, type Swap, type TokenPrices } from "@/pack/bagday";
import type { RunPack } from "@/pack/types";
import { cg, minuteCandles } from "./coingecko";
import { watch } from "./recorder";

const NET = "solana";
const NATIVE = "11111111111111111111111111111111";
/** Holdings smaller than this are kept at a flat price (no minute history is fetched). */
const MIN_PRICED_USD = 2;
/** At most this many risk tokens get minute history; the rest stay flat and are counted in the digest. */
const MAX_PRICED = 10;

type BalanceBody = {
  data: { attributes: { networks?: { last_updated_at?: string }[]; balances: { address: string; token_type: string; symbol: string; balance: string; price_usd: string | null; value_usd: string | null; total_reserve_in_usd?: string | null }[] } };
};
type TradeBody = {
  data: { attributes: { block_timestamp: string; tx_hash: string; from_token_address: string; to_token_address: string; from_token_amount: string; to_token_amount: string; price_from_in_usd: string; price_to_in_usd: string; volume_in_usd: string; pool_address?: string } }[];
  meta?: { next_cursor?: string };
};
type PoolsBody = { data: { attributes: { address: string; reserve_in_usd: string } }[] };

/** Holdings and the time CoinGecko read them (balances can lag the chain by up to an hour). */
export async function walletHoldings(wallet: string): Promise<{ holdings: Holding[]; asOf: number | null }> {
  const b = await cg<BalanceBody>(`/onchain/wallets/${wallet}/balances`, { networks: NET, per_page: 100 });
  const by = new Map<string, Holding>();
  for (const x of b.data.attributes.balances) {
    const token = x.address === NATIVE ? SOL_MINT : x.address;
    const cur = by.get(token);
    const amount = Number(x.balance);
    const priceUsd = Number(x.price_usd ?? 0);
    const reserveUsd = x.total_reserve_in_usd == null ? undefined : Number(x.total_reserve_in_usd);
    by.set(token, { token, symbol: token === SOL_MINT ? "SOL" : x.symbol, amount: (cur?.amount ?? 0) + amount, priceUsd: priceUsd || cur?.priceUsd || 0, reserveUsd });
  }
  const at = b.data.attributes.networks?.[0]?.last_updated_at;
  return { holdings: [...by.values()], asOf: at ? Math.floor(Date.parse(at) / 1000) : null };
}

export async function walletSwaps(wallet: string, from: number, to: number, maxPages = 15): Promise<{ swaps: Swap[]; pools: Map<string, string>; complete: boolean }> {
  const swaps: Swap[] = [];
  const pools = new Map<string, string>();
  let cursor: string | undefined;
  let complete = false;
  for (let page = 0; page < maxPages; page++) {
    const b = await cg<TradeBody>(`/onchain/networks/${NET}/wallets/${wallet}/trades`, { from, to, per_page: 100, cursor });
    for (const { attributes: a } of b.data) {
      swaps.push({
        t: Math.floor(Date.parse(a.block_timestamp) / 1000),
        from: a.from_token_address,
        fromAmount: Number(a.from_token_amount),
        to: a.to_token_address,
        toAmount: Number(a.to_token_amount),
        usd: Number(a.volume_in_usd),
        tx: a.tx_hash,
        fromPrice: Number(a.price_from_in_usd),
        toPrice: Number(a.price_to_in_usd),
      });
      if (a.pool_address) {
        if (!pools.has(a.to_token_address)) pools.set(a.to_token_address, a.pool_address);
        if (!pools.has(a.from_token_address)) pools.set(a.from_token_address, a.pool_address);
      }
    }
    cursor = b.meta?.next_cursor;
    if (!cursor || !b.data.length) {
      complete = true;
      break;
    }
  }
  // routed swaps list one leg per hop: keep only what really left and arrived
  return { swaps: collapseSwaps(swaps), pools, complete };
}

async function topPool(token: string): Promise<{ pool: string; reserveUsd: number } | null> {
  const b = await cg<PoolsBody>(`/onchain/networks/${NET}/tokens/${token}/pools`, { page: 1 }, { cacheSec: 3600 });
  const p = b.data?.[0];
  return p ? { pool: p.attributes.address, reserveUsd: Number(p.attributes.reserve_in_usd) } : null;
}

/** Minute history for the tokens that matter most to this bag, biggest first. */
export async function bagPrices(tokens: { token: string; symbol: string; weightUsd: number }[], window: { start: number; end: number }, tradePools: Map<string, string>): Promise<TokenPrices[]> {
  const pick = tokens.filter((t) => !STABLES.has(t.token) && t.weightUsd >= MIN_PRICED_USD).sort((a, b) => b.weightUsd - a.weightUsd).slice(0, MAX_PRICED);
  const out = await Promise.all(
    pick.map(async (t): Promise<TokenPrices | null> => {
      try {
        const top = await topPool(t.token);
        const pool = top?.pool ?? tradePools.get(t.token);
        if (!pool) return null;
        const candles = await minuteCandles(pool, t.token, window.start - 3600, window.end);
        return { token: t.token, symbol: t.symbol, pool, reserveUsd: top?.reserveUsd ?? 0, candles };
      } catch {
        return null;
      }
    }),
  );
  return out.filter((x): x is TokenPrices => !!x);
}

/** The last full 24 hours, ending a couple of minutes ago so the minute candles are complete. */
export function lastDay(now: number) {
  const end = Math.floor(now / 60) * 60 - 120;
  return { start: end - 86400, end };
}

/** A real wallet's yesterday as a Bagday pack. Throws plain sentences on known gaps. */
export async function buildWalletDay(wallet: string, now = Math.floor(Date.now() / 1000)): Promise<RunPack> {
  // the day ends when the balances were read, so every swap we rewind is already in them
  const { holdings: all, asOf } = await walletHoldings(wallet);
  // holdings whose pool cannot absorb a sale are priced on paper only: leave them out and say so
  const paper = all.filter(onPaperOnly);
  const holdingsNow = all.filter((h) => !onPaperOnly(h));
  const window = lastDay(Math.min(now, (asOf ?? now) + 120));
  const total = holdingsNow.reduce((s, h) => s + h.amount * h.priceUsd, 0);
  if (total < 1) throw new Error("EMPTY_WALLET");
  const [{ swaps, pools, complete }] = await Promise.all([walletSwaps(wallet, window.start, window.end)]);
  const prices = await bagPrices(
    holdingsNow.map((h) => ({ token: h.token, symbol: h.symbol, weightUsd: h.amount * h.priceUsd })),
    window,
    pools,
  );
  // The run holds the bag you have now through the day: exact for every wallet, no reconstruction.
  let built;
  try {
    built = buildBagDay({ wallet, window, holdingsNow, swaps: [], prices, builtAt: now, holdMode: true });
  } catch {
    throw new Error("CALM_BAG");
  }
  // a tiny or flat bag makes an empty run: send it to a practice bag instead
  if (built.day.startUsd < 5) throw new Error("TINY_BAG");
  const c = built.pack.prices.close;
  if (Math.max(...c) / Math.min(...c) - 1 < 0.005) throw new Error("CALM_BAG");
  // Your swaps get their own line, only when every one of them traces cleanly through CoinGecko's trade data.
  if (complete && swaps.length) {
    try {
      const traced = buildBagDay({ wallet, window, holdingsNow, swaps, prices, builtAt: now });
      const size = Math.max(traced.day.startUsd, traced.day.endUsd, 1);
      if (traced.day.unexplainedUsd <= 0.15 * size) addSwapLine(built.day, traced.day.swapCount, traced.day.swapEffectUsd);
    } catch {}
  }
  addPaperLine(built.day, paper);
  await watch(prices.filter((p) => p.pool).map((p) => ({ token: p.token, pool: p.pool!, symbol: p.symbol, why: "bag" }))).catch(() => {});
  return built.pack;
}
