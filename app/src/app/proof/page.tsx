import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getIndex, getPack, getStats } from "@/data/scores";
import { dayLabel } from "@/game/format";

export const metadata: Metadata = { title: "BAGRUNNER · Proof" };

async function Index() {
  await connection();
  const [idx, stats] = await Promise.all([getIndex(), getStats()]);
  const ids = [...(idx?.daily ? [idx.daily] : []), ...(idx?.pool ?? []).filter((p) => p !== idx?.daily)];
  const packs = (await Promise.all(ids.map((id) => getPack(id)))).filter((x) => x !== null);
  const cells: [string, number][] = [["Plays", stats.plays], ["Beat the wallet", stats.beatThem], ["Caught", stats.caught], ["Finished", stats.finished]];
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-8 text-paper sm:px-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-2xl sm:text-4xl">The data behind every run</h1>
        <p className="mt-3 text-sm text-paper/70">Each run is one real wallet&apos;s real 24 hours. Open one to check every gate, every hint and every trade.</p>
        <div className="glass mt-6 rounded-xl p-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {cells.map(([k, n]) => (
              <div key={k}><div className="font-display text-2xl text-gold">{n}</div><div className="text-xs text-paper/50">{k}</div></div>
            ))}
          </div>
          <p className="mt-3 text-xs text-paper/50">Live counter from real plays, misses included.</p>
        </div>
        <ul className="mt-8 divide-y divide-white/10">
          {packs.map((pk) => (
            <li key={pk.id}>
              <a href={`/proof/${pk.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-cyan">
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {pk.token.symbol.toUpperCase()} · wallet {pk.wallet.short}
                  </span>
                  <span className="block text-xs text-paper/55">
                    {dayLabel(pk.window.start)} · {pk.gates.length} moments · they were {pk.identity.title}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-paper/55">{pk.id === idx?.daily ? "today's wallet" : "open"}</span>
              </a>
            </li>
          ))}
          {packs.length === 0 && <li className="py-3 text-sm text-paper/60">No runs yet.</li>}
        </ul>
        <footer className="mt-12 text-sm"><a className="text-cyan underline" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">Data by CoinGecko API</a></footer>
      </div>
    </main>
  );
}

export default function ProofIndex() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink p-6 text-paper/60">Loading...</main>}>
      <Index />
    </Suspense>
  );
}
