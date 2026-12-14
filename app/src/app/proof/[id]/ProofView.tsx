import Link from "next/link";
import { Fold, Header } from "@/app/me/MeClient";
import { CoinGeckoBadge } from "@/game/CoinGecko";
import { verdict } from "@/pack/verdict";
import type { Gate, HintKind, Lane, RunPack } from "@/pack/types";
import { HINT_ORDER, LANE_NAME, POWERUPS, clock, dayLabel, pct, usd } from "@/game/format";

const LANE_COLOR: Record<Lane, string> = { [-1]: "#ff3b5c", 0: "#f3efff", 1: "#39ff88" };
const LANE_TEXT: Record<Lane, string> = { [-1]: "text-sell", 0: "text-paper", 1: "text-buy" };
const utc = (t: number) => `${dayLabel(t)} ${clock(t)}`;
const price = (p: number) => (p >= 1 ? `$${p.toFixed(4)}` : `$${p.toPrecision(4)}`);
const tokens = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 2 : 0 });

function Chart({ pack }: { pack: RunPack }) {
  const W = 800, H = 280, PL = 8, PR = 8, PT = 22, PB = 18;
  const { close, t0 } = pack.prices;
  const { start, end } = pack.window;
  const pts: [number, number][] = [];
  for (let i = 0; i < close.length; i += 10) if (close[i] > 0) pts.push([t0 + i * 60, close[i]]);
  const vals = [...pts.map((p) => p[1]), ...pack.gates.map((g) => g.price)].filter((v) => v > 0);
  const lo = Math.log(Math.min(...vals)), hi = Math.log(Math.max(...vals));
  const span = hi - lo || 1;
  const x = (t: number) => PL + ((t - start) / (end - start)) * (W - PL - PR);
  const y = (v: number) => PT + (1 - (Math.log(v) - lo) / span) * (H - PT - PB);
  const line = pts.filter(([t]) => t >= start && t <= end).map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Token price across the 24 hour window, with each gate marked">
      <path d={line} fill="none" stroke="#22e4ff" strokeWidth="2" strokeLinejoin="round" />
      {pack.gates.map((g) => (
        <g key={g.i}>
          <line x1={x(g.t)} x2={x(g.t)} y1={PT} y2={H - PB} stroke={LANE_COLOR[g.best]} strokeOpacity="0.7" strokeWidth="1.5" />
          <text x={x(g.t)} y={PT - 7} textAnchor="middle" fontSize="13" fill={LANE_COLOR[g.best]}>{g.i + 1}</text>
        </g>
      ))}
    </svg>
  );
}

function HintBlock({ kind, g }: { kind: HintKind; g: Gate }) {
  const h = g.hints[kind];
  const ok = h.inputsUntil < h.cutoff;
  return (
    <div className="border-t border-white/10 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-xs text-gold">{POWERUPS[kind].icon} {POWERUPS[kind].name}</span>
        <span className={`text-xs ${h.lean === null ? "text-paper/50" : LANE_TEXT[h.lean]}`}>{h.lean === null ? "no lean" : `leans ${LANE_NAME[h.lean]}`}</span>
      </div>
      <p className="mt-1 text-sm">{h.headline}</p>
      {h.facts.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-paper/70">
          {h.facts.map((f, i) => (
            <li key={i}><span className="text-paper/50">{f.label}:</span> {f.value}</li>
          ))}
        </ul>
      )}
      <p className="mt-2 break-words text-xs text-paper/50">Source: {h.source}</p>
      <p className="mt-1 text-xs">
        <span className="text-paper/60">cutoff {clock(h.cutoff)} · inputs read from {clock(h.inputsFrom)} to {clock(h.inputsUntil)} </span>
        {ok ? <span className="text-buy">✓ before the gate</span> : <span className="text-dump">⚠ reads data at or after the gate</span>}
      </p>
    </div>
  );
}

export default function ProofView({ pack }: { pack: RunPack }) {
  const v = verdict(pack, pack.id.startsWith("own-") ? "you" : "wallet");
  const r = pack.rules;
  const th = "px-2 py-2 text-left text-xs font-normal text-paper/50";
  const td = "px-2 py-2 align-top text-sm";
  const up = pack.ghost.final.usd >= pack.bag.startUsd;
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-6 text-paper sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Header />
        <div className="mt-6 flex items-baseline justify-between gap-3">
          <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">The run, checked</span>
          <Link href="/proof" className="text-[12px] text-paper/55 hover:text-paper">All runs →</Link>
        </div>
        <h1 className="font-display mt-3 text-[36px] uppercase leading-[0.95] sm:text-6xl">
          {pack.token.symbol}: one real wallet, one real day.
        </h1>
        <p className="mt-4 text-[17px] text-paper/80">
          The wallet went from <b>{usd(pack.bag.startUsd)}</b> to <b className={up ? "text-buy" : "text-sell"}>{usd(pack.ghost.final.usd)}</b> with {pack.ghost.trades.length} real trade{pack.ghost.trades.length === 1 ? "" : "s"}. You get the same bag and the same {pack.gates.length} moments.
        </p>

        <div className="mt-6 rounded-[24px] bg-white/[0.03] p-3 ring-1 ring-white/10 sm:p-4">
          <Chart pack={pack} />
          <p className="mt-1 px-1 text-[12px] text-paper/55">{utc(pack.window.start)} to {utc(pack.window.end)}. Numbers mark the moments, coloured by the right call: <span className="text-sell">sell</span>, <span className="text-paper">hold</span>, <span className="text-buy">buy more</span>.</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
          <a className="rounded-full bg-white/5 px-4 py-2 ring-1 ring-white/10 hover:bg-white/10" href={`https://solscan.io/account/${pack.wallet.address}`} target="_blank" rel="noreferrer">Wallet {pack.wallet.short} on Solscan ↗</a>
          <a className="rounded-full bg-white/5 px-4 py-2 ring-1 ring-white/10 hover:bg-white/10" href={`https://www.geckoterminal.com/solana/pools/${pack.pool.address}`} target="_blank" rel="noreferrer">{pack.token.symbol} pool on GeckoTerminal ↗</a>
        </div>

        <a href={`/play?pack=${pack.id}`} className="font-display mt-6 block rounded-full bg-gold py-4 text-center text-lg text-ink shadow-[0_0_40px_rgba(255,200,61,0.35)]">PLAY THIS DAY</a>

        {/* where the data comes from, in three steps */}
        <section className="mt-12">
          <div className="flex items-center gap-2">
            <CoinGeckoBadge label="Data by CoinGecko" />
          </div>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            <Step n={1} title="Pick the day">Trending Solana pools on CoinGecko pick the token and a real wallet that traded it.</Step>
            <Step n={2} title="Build the road">Its minute by minute price, volume and pool depth become the road, the moments and the slippage.</Step>
            <Step n={3} title="Name each moment">Trades, trader mix and liquidity from before each moment say what was happening. Never what came after.</Step>
          </ol>
        </section>

        <section className="mt-10 rounded-[24px] bg-white/[0.04] p-5 ring-1 ring-white/10">
          <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-paper/60">Who this wallet looks like</div>
          <p className="font-display mt-2 text-3xl text-gold">{pack.identity.title}</p>
          <p className="mt-1 text-[15px] text-paper/80">{pack.identity.rule}</p>
          <p className="mt-2 text-[12px] text-paper/50">A signal from public data, not an accusation.</p>
        </section>

        <Fold title={`Every moment (${pack.gates.length})`}>
          <div className="space-y-3">
            {pack.gates.map((g) => (
              <details key={g.i} className="group rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/10">
                <summary className="cursor-pointer list-none">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display text-base">Moment {g.i + 1}</span>
                    <span className="text-xs text-paper/60">{clock(g.t)} · {g.kind}</span>
                    <span className={`text-xs ${LANE_TEXT[g.best]}`}>best {LANE_NAME[g.best]}</span>
                    <span className="text-xs text-paper/60">wallet {LANE_NAME[g.ghost]}</span>
                    <span className="ml-auto text-xs text-cyan group-open:hidden">Show hints</span>
                  </div>
                </summary>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                  <div><dt className="text-xs text-paper/50">Time</dt><dd>{utc(g.t)}</dd></div>
                  <div><dt className="text-xs text-paper/50">Price at moment</dt><dd>{price(g.price)}</dd></div>
                  <div><dt className="text-xs text-paper/50">Price at next decision</dt><dd>{price(g.next.price)} ({pct(g.next.changePct)})</dd></div>
                  <div><dt className="text-xs text-paper/50">Best lane</dt><dd className={LANE_TEXT[g.best]}>{LANE_NAME[g.best]}</dd></div>
                  <div className="col-span-2"><dt className="text-xs text-paper/50">What the wallet did</dt><dd><span className={LANE_TEXT[g.ghost]}>{LANE_NAME[g.ghost]}</span>{g.ghostUsd > 0 ? `, ${usd(g.ghostUsd)} traded` : ", no trade"}</dd></div>
                </dl>
                <div className="mt-4">
                  {HINT_ORDER.map((k) => <HintBlock key={k} kind={k} g={g} />)}
                </div>
              </details>
            ))}
          </div>
        </Fold>

        <Fold title={`The wallet's real trades (${pack.ghost.trades.length})`}>
          {pack.ghost.trades.length === 0 ? (
            <p className="text-sm text-paper/70">No trades in this window.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead><tr><th className={th}>Time</th><th className={th}>Side</th><th className={th}>Tokens</th><th className={th}>USD</th><th className={th}>Price</th><th className={th}>Tx</th></tr></thead>
                <tbody>
                  {pack.ghost.trades.map((t) => (
                    <tr key={t.tx} className="border-t border-white/10">
                      <td className={td}>{clock(t.t)}</td>
                      <td className={`${td} ${t.side === "buy" ? "text-buy" : "text-sell"}`}>{t.side.toUpperCase()}</td>
                      <td className={td}>{tokens(t.tokenAmount)}</td>
                      <td className={td}>{usd(t.usd)}</td>
                      <td className={td}>{price(t.price)}</td>
                      <td className={td}><a className="text-cyan underline" href={`https://solscan.io/tx/${t.tx}`} target="_blank" rel="noreferrer">{t.tx.slice(0, 6)}</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Fold>

        <Fold title="What the wallet's own moves cost">
          <p className="text-sm">{v.headline}</p>
          <p className="mt-2 text-sm text-gold">{v.habit}</p>
          <p className="mt-2 text-sm text-paper/70">Wallet ended at {usd(v.theirUsd)}. The best lanes end at {usd(v.bestUsd)}. Cost: <b className="text-sell">{usd(v.cost)}</b>.</p>
          <ul className="mt-3 space-y-1 text-sm">
            {pack.identity.receipts.map((x, i) => (
              <li key={i}><span className="text-paper/50">{x.label}:</span> {x.value}</li>
            ))}
          </ul>
        </Fold>

        <Fold title="The rules of the run">
          <div className="space-y-3 text-sm leading-relaxed text-paper/80">
            <p>24 real hours become about a minute and a half of play. A wallet moment sits at a real trade the wallet made. A volume moment sits at a spike in market volume.</p>
            <p>The right lane is labelled from what the price did until the next decision. A move of {r.laneThresholdPct}% or more makes SELL or BUY MORE right. Anything smaller makes HOLD right.</p>
            <p>SELL sells {Math.round(r.sellFraction * 100)}% of the tokens you hold. BUY MORE spends {Math.round(r.buyFraction * 100)}% of the cash you hold. Slippage comes from the pool depth: {usd(pack.pool.reserveUsd)} of liquidity.</p>
            <p>The starting bag is rebuilt from the wallet&apos;s own trades: the smallest bag that pays for every trade in the window. It starts at {tokens(pack.bag.tokens)} {pack.token.symbol} and {usd(pack.bag.cash)} cash, worth {usd(pack.bag.startUsd)}. Pack built {utc(pack.builtAt)}.</p>
          </div>
        </Fold>

        <Fold title="Sources">
          <ul className="space-y-1 break-words text-sm text-paper/80">
            {pack.sources.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Fold>
      </div>
    </main>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="rounded-[20px] bg-white/[0.04] p-4 ring-1 ring-white/10">
      <div className="font-display text-3xl text-gold">{n}</div>
      <div className="mt-1 text-[15px] font-semibold">{title}</div>
      <p className="mt-1 text-[13px] leading-snug text-paper/70">{children}</p>
    </li>
  );
}
