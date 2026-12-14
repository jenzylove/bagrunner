import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getIndex, getPack, getStats } from "@/data/scores";
import { dayLabel } from "@/game/format";
import { Header } from "@/app/me/MeClient";
import { CoinGeckoBadge } from "@/game/CoinGecko";

export const metadata: Metadata = { title: "BAGRUNNER · Proof" };

async function Index() {
  await connection();
  const [idx, stats] = await Promise.all([getIndex(), getStats()]);
  const ids = [...(idx?.daily ? [idx.daily] : []), ...(idx?.pool ?? []).filter((p) => p !== idx?.daily)];
  const packs = (await Promise.all(ids.map((id) => getPack(id)))).filter((x) => x !== null);
  const cells: [string, number][] = [["Plays", stats.plays], ["Beat the wallet", stats.beatThem], ["Caught", stats.caught], ["Finished", stats.finished]];
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Header />
        <div className="mt-6 text-[12px] font-bold uppercase tracking-[0.18em] text-gold">Every run, checked</div>
        <h1 className="font-display mt-3 text-[36px] uppercase leading-[0.95] sm:text-6xl">{packs.length} real wallet days. Check any of them.</h1>
        <p className="mt-4 text-[16px] text-paper/75">Each run is one real Solana wallet&apos;s real 24 hours, built from CoinGecko data. Open one to see the price, every moment, every hint&apos;s cutoff and every real trade.</p>
        <div className="mt-7 grid grid-cols-4 divide-x divide-white/10 text-center">
          {cells.map(([k, n]) => (
            <div key={k} className="px-1">
              <div className="font-display text-[26px] leading-none sm:text-4xl">{n}</div>
              <div className="mt-1.5 text-[12px] leading-tight text-paper/60">{k}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-[12px] text-paper/50">Live counter from real plays, misses included.</p>
        <ul className="mt-8 divide-y divide-white/10">
          {packs.map((pk) => (
            <li key={pk.id}>
              <a href={`/proof/${pk.id}`} className="flex items-center justify-between gap-3 py-3.5 hover:text-gold">
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {pk.token.symbol.toUpperCase()} · wallet {pk.wallet.short}
                  </span>
                  <span className="block text-xs text-paper/55">
                    {dayLabel(pk.window.start)} · {pk.gates.length} moments · they were {pk.identity.title}
                  </span>
                </span>
                <span className={`shrink-0 text-xs ${pk.id === idx?.daily ? "font-bold text-gold" : "text-paper/55"}`}>{pk.id === idx?.daily ? "TODAY'S WALLET" : "open →"}</span>
              </a>
            </li>
          ))}
          {packs.length === 0 && <li className="py-3 text-sm text-paper/60">No runs yet.</li>}
        </ul>
        <footer className="mt-12 flex items-center gap-2 text-[12px] text-paper/55">
          <CoinGeckoBadge label="Data by CoinGecko" />
          <a className="underline underline-offset-4" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>
        </footer>
      </div>
    </main>
  );
}

export default function ProofIndex() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink p-6 text-paper/60">Loading every run…</main>}>
      <Index />
    </Suspense>
  );
}
