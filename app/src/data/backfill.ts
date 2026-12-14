// The backfill: more real wallet days from the last 30 days, so the report's edges rest on hundreds of
// moments, not one week's. It reads the other tokens that already-curated wallets (and today's trending
// traders) traded in the last 30 days, builds a pack for each, and files it in the ledger and the archive.
// Resumable: every wallet and token tried is remembered, so each run picks up where the last stopped. Server only.
import type { RunPack } from "@/pack/types";
import { walletAnyTrades } from "./coingecko";
import { addToLedger, getLedger } from "./ledger";
import { buildPack, findCandidates, MAJORS } from "./runpack";
import { getIndex, getPack, type Index } from "./scores";
import { readJSON, writeJSON } from "./store";

const DAY = 86400;
type State = { tried: string[]; built: number; updatedAt: number };

export async function backfill(opts: { days?: number; maxPacks?: number; deadlineMs?: number; log?: (s: string) => void } = {}) {
  const log = opts.log ?? (() => {});
  const stopAt = Date.now() + (opts.deadlineMs ?? 240_000);
  const days = Math.min(opts.days ?? 30, 30); // CoinGecko serves a wallet's trades up to 30 days back
  const now = Math.floor(Date.now() / 1000);
  const state = (await readJSON<State>("backfill/state.json")) ?? { tried: [], built: 0, updatedAt: 0 };
  const tried = new Set(state.tried);
  const ledger = await getLedger();
  const known = new Set(ledger.map((d) => d.id));

  // wallets: every curated wallet, then today's trending traders
  const wallets = [...new Set(ledger.map((d) => d.address).filter(Boolean))];
  if (Date.now() < stopAt - 60_000) {
    try {
      for (const c of await findCandidates({ pools: 6, walletsPerPool: 4 })) if (!wallets.includes(c.wallet)) wallets.push(c.wallet);
    } catch (e) {
      log(`no fresh candidates: ${(e as Error).message}`);
    }
  }

  const built: RunPack[] = [];
  const save = async () => {
    await writeJSON("backfill/state.json", { tried: [...tried].slice(-5000), built: state.built + built.length, updatedAt: now } satisfies State);
    if (!built.length) return;
    await addToLedger(built);
    const idx: Index = (await getIndex()) ?? { daily: null, pool: [], builtAt: now };
    await writeJSON("packs/index.json", { ...idx, archive: [...new Set([...built.map((p) => p.id), ...(idx.archive ?? [])])].slice(0, 2000) } satisfies Index);
  };

  outer: for (const w of wallets) {
    if (Date.now() > stopAt || built.length >= (opts.maxPacks ?? 12)) break;
    if (tried.has(w)) continue;
    let trades: Awaited<ReturnType<typeof walletAnyTrades>>;
    try {
      trades = await walletAnyTrades(w, now - days * DAY, now, 3);
    } catch (e) {
      log(`skip wallet ${w.slice(0, 6)}: ${(e as Error).message}`);
      tried.add(w);
      continue;
    }
    // the meme side of each trade, and when the wallet last touched it
    const byToken = new Map<string, number[]>();
    for (const a of trades) {
      const tok = !MAJORS.has(a.to_token_address) ? a.to_token_address : !MAJORS.has(a.from_token_address) ? a.from_token_address : null;
      if (!tok) continue;
      const t = Math.floor(Date.parse(a.block_timestamp) / 1000);
      byToken.set(tok, [...(byToken.get(tok) ?? []), t]);
    }
    const tokens = [...byToken].filter(([, ts]) => ts.length >= 3 && ts.length <= 80).sort((a, b) => b[1].length - a[1].length);
    for (const [tok, ts] of tokens) {
      if (Date.now() > stopAt || built.length >= (opts.maxPacks ?? 12)) break outer;
      const key = `${w}:${tok}`;
      if (tried.has(key)) continue;
      tried.add(key);
      try {
        // the day of the wallet's busiest trading on this token: end the lookback a few hours after its last trade
        const last = Math.max(...ts);
        const p = await buildPack(w, tok, { now: Math.min(now, last + 6 * 3600), lookbackDays: 3, log });
        if (known.has(p.id) || (await getPack(p.id))) {
          log(`have ${p.id}`);
          continue;
        }
        await writeJSON(`packs/${p.id}.json`, p);
        known.add(p.id);
        built.push(p);
        log(`built ${p.id}: ${p.gates.length} moments, ${p.identity.title}`);
      } catch (e) {
        log(`skip ${w.slice(0, 6)} ${tok.slice(0, 6)}: ${(e as Error).message}`);
      }
    }
    tried.add(w);
  }
  await save();
  log(`backfill: ${built.length} new wallet days, ${state.built + built.length} in all`);
  return { built: built.map((p) => p.id), total: state.built + built.length, wallets: wallets.length };
}
