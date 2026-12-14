// Grade any Solana wallet's real trades: its busiest token days in the last 14 days (30 if quiet), each
// built into a pack from CoinGecko data, every buy and sell graded against what the price did next. Server only.
import { gradeTrades, type Grade } from "@/pack/grade";
import type { RunPack } from "@/pack/types";
import { walletAnyTrades } from "./coingecko";
import { getEdges } from "./edges";
import { getLedger } from "./ledger";
import { buildPack, MAJORS } from "./runpack";
import { getPack } from "./scores";
import { readJSON, writeJSON } from "./store";

const DAY = 86400;
export const MINE_TTL = 6 * 3600;
const MAX_DAYS = 3; // token days built per wallet: each one costs a few dozen CoinGecko calls

export type MineRecord = { address: string; at: number; packIds: string[]; lookbackDays: number; error?: string };
export type Mine = MineRecord & { grade: Grade | null };

export const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** The wallet's most traded tokens (by number of trades) in the window, with the time of the last trade on each. */
async function busiest(address: string, from: number, to: number) {
  const trades = await walletAnyTrades(address, from, to, 3);
  const by = new Map<string, { n: number; usd: number; last: number }>();
  for (const a of trades) {
    const tok = !MAJORS.has(a.to_token_address) ? a.to_token_address : !MAJORS.has(a.from_token_address) ? a.from_token_address : null;
    if (!tok) continue;
    const t = Math.floor(Date.parse(a.block_timestamp) / 1000);
    const cur = by.get(tok) ?? { n: 0, usd: 0, last: 0 };
    by.set(tok, { n: cur.n + 1, usd: cur.usd + Number(a.volume_in_usd), last: Math.max(cur.last, t) });
  }
  return [...by].filter(([, v]) => v.n >= 2).sort((a, b) => b[1].n - a[1].n || b[1].usd - a[1].usd);
}

const edges = async () => (await getEdges()).edges;

export async function readMine(address: string): Promise<Mine | null> {
  const rec = await readJSON<MineRecord>(`mine/${address}.json`);
  if (!rec) return null;
  if (rec.error || !rec.packIds.length) return { ...rec, grade: null };
  const packs = (await Promise.all(rec.packIds.map((id) => getPack(id)))).filter((p): p is RunPack => !!p);
  return { ...rec, grade: gradeTrades(packs, rec.at, await edges()) };
}

export async function buildMine(address: string, log: (s: string) => void = () => {}): Promise<Mine> {
  const now = Math.floor(Date.now() / 1000);
  let lookbackDays = 14;
  let tokens = await busiest(address, now - 14 * DAY, now);
  if (!tokens.length) {
    lookbackDays = 30;
    tokens = await busiest(address, now - 30 * DAY, now);
  }
  const packs: RunPack[] = [];
  for (const [tok, v] of tokens.slice(0, MAX_DAYS + 2)) {
    if (packs.length >= MAX_DAYS) break;
    try {
      const p = await buildPack(address, tok, { now: Math.min(now, v.last + 6 * 3600), lookbackDays: 3, log });
      p.id = `mine-${p.id}`;
      await writeJSON(`packs/${p.id}.json`, p);
      packs.push(p);
    } catch (e) {
      log(`skip ${tok.slice(0, 6)}: ${(e as Error).message}`);
    }
  }
  const rec: MineRecord = {
    address,
    at: now,
    packIds: packs.map((p) => p.id),
    lookbackDays,
    ...(packs.length ? {} : { error: tokens.length ? "This wallet's trades are too spread out to grade: no day has enough buys and sells on one token." : `No token trades in the last ${lookbackDays} days.` }),
  };
  await writeJSON(`mine/${address}.json`, rec);
  return { ...rec, grade: packs.length ? gradeTrades(packs, now, await edges()) : null };
}

/** Curated non bot wallets with the most moments on record: the traders the grader offers to try. */
async function candidates(skip: string[] = []): Promise<string[]> {
  const days = (await getLedger({ fill: 0 })).filter((d) => d.address && !skip.includes(d.address) && d.identity.kind !== "bot");
  const by = new Map<string, number>();
  for (const d of days) by.set(d.address, (by.get(d.address) ?? 0) + d.moments.filter((m) => m.ghost !== null && m.ghost !== 0).length);
  return [...by].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a]) => a);
}

const graded = async (address: string) => {
  const rec = await readJSON<MineRecord>(`mine/${address}.json`);
  return !!rec && !rec.error && rec.packIds.length > 0;
};

/** A real curated wallet to try the grader on, without pasting anything. Wallets already graded come first, so the try opens at once. */
export async function sampleTrader(skip: string[] = []): Promise<string | null> {
  const top = await candidates(skip);
  if (!top.length) return null;
  const ready = (await Promise.all(top.map(async (a) => ((await graded(a)) ? a : null)))).filter((a): a is string => !!a);
  const pool = ready.length ? ready : top;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Grade curated traders ahead of time so "try it on a real trader" never waits. Stops before the deadline. */
export async function warmSamples(opts: { max: number; deadline: number; log?: (s: string) => void }): Promise<string[]> {
  const done: string[] = [];
  for (const a of await candidates()) {
    if (done.length >= opts.max || Date.now() > opts.deadline) break;
    if (await graded(a)) continue;
    try {
      await buildMine(a, opts.log);
      done.push(a);
    } catch (e) {
      opts.log?.(`warm ${a.slice(0, 4)} failed: ${(e as Error).message}`);
    }
  }
  return done;
}
