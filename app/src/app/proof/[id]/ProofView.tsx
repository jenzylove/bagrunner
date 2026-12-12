import Link from "next/link";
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-lg text-paper sm:text-xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function ProofView({ pack }: { pack: RunPack }) {
  const v = verdict(pack, pack.id.startsWith("own-") ? "you" : "wallet");
  const r = pack.rules;
  const th = "px-2 py-2 text-left text-xs font-normal text-paper/50";
  const td = "px-2 py-2 align-top text-sm";
  return (
    <main className="min-h-screen bg-ink px-4 pb-24 pt-8 text-paper sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/proof" className="text-xs text-paper/50 hover:text-paper">All runs</Link>
        <header className="mt-4">
          <h1 className="font-display text-2xl sm:text-4xl">The data behind this run</h1>
          <dl className="glass mt-6 grid gap-3 rounded-xl p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-paper/50">Wallet</dt>
              <dd><a className="text-cyan underline" href={`https://solscan.io/account/${pack.wallet.address}`} target="_blank" rel="noreferrer">{pack.wallet.short}</a> on Solscan</dd>
            </div>
            <div>
              <dt className="text-xs text-paper/50">Token</dt>
              <dd><a className="text-cyan underline" href={`https://www.geckoterminal.com/solana/pools/${pack.pool.address}`} target="_blank" rel="noreferrer">{pack.token.symbol} ({pack.token.name})</a> on GeckoTerminal</dd>
            </div>
            <div>
              <dt className="text-xs text-paper/50">Window</dt>
              <dd>{utc(pack.window.start)} to {utc(pack.window.end)}</dd>
            </div>
            <div>
              <dt className="text-xs text-paper/50">Pack built</dt>
              <dd>{utc(pack.builtAt)}</dd>
            </div>
          </dl>
          <a href={`/play?pack=${pack.id}`} className="mt-5 inline-block rounded-full bg-buy px-6 py-3 font-display text-sm text-ink">Play this run</a>
        </header>

        <Section title="How the run is built">
          <div className="space-y-3 text-sm leading-relaxed text-paper/80">
            <p>24 real hours become about a minute and a half of play. Every number here comes from CoinGecko data, and every rule is written down below.</p>
            <p>Gates are the moments you choose a lane. A wallet gate sits at a real trade the wallet made. A volume gate sits at a spike in market volume. This run has {pack.gates.length} gates.</p>
            <p>The right lane is labelled from what the price did until the next decision. A move of {r.laneThresholdPct}% or more makes SELL or BUY MORE the right lane. Anything smaller makes HOLD right.</p>
            <p>SELL sells {Math.round(r.sellFraction * 100)}% of the tokens you hold. BUY MORE spends {Math.round(r.buyFraction * 100)}% of the cash you hold. Slippage comes from the pool depth, which is {usd(pack.pool.reserveUsd)} of liquidity.</p>
            <p>The starting bag is rebuilt from the wallet&apos;s own trades: the smallest bag that pays for every trade in the window. It starts at {tokens(pack.bag.tokens)} {pack.token.symbol} and {usd(pack.bag.cash)} cash, worth {usd(pack.bag.startUsd)}.</p>
          </div>
        </Section>

        <Section title="Price and gates">
          <div className="glass rounded-xl p-3">
            <Chart pack={pack} />
            <p className="mt-2 text-xs text-paper/50">Price in USD on a log scale, one point every 10 minutes. Lines mark the gates: <span className="text-sell">red best lane SELL</span>, <span className="text-paper">white HOLD</span>, <span className="text-buy">green BUY MORE</span>.</p>
          </div>
        </Section>

        <Section title="Every gate">
          <div className="space-y-3">
            {pack.gates.map((g) => (
              <details key={g.i} className="glass group rounded-xl p-4">
                <summary className="cursor-pointer list-none">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display text-base">Gate {g.i + 1}</span>
                    <span className="text-xs text-paper/60">{clock(g.t)} · {g.kind}</span>
                    <span className={`text-xs ${LANE_TEXT[g.best]}`}>best {LANE_NAME[g.best]}</span>
                    <span className="text-xs text-paper/60">wallet {LANE_NAME[g.ghost]}</span>
                    <span className="ml-auto text-xs text-cyan group-open:hidden">Show hints</span>
                  </div>
                </summary>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                  <div><dt className="text-xs text-paper/50">Time</dt><dd>{utc(g.t)}</dd></div>
                  <div><dt className="text-xs text-paper/50">Price at gate</dt><dd>{price(g.price)}</dd></div>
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
        </Section>

        <Section title="The wallet's real trades in the window">
          {pack.ghost.trades.length === 0 ? (
            <p className="text-sm text-paper/70">No trades in this window.</p>
          ) : (
            <div className="glass overflow-x-auto rounded-xl">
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
          <p className="mt-4 text-sm">Real result: the bag went from <b>{usd(pack.bag.startUsd)}</b> to <b className={pack.ghost.final.usd >= pack.bag.startUsd ? "text-buy" : "text-sell"}>{usd(pack.ghost.final.usd)}</b>.</p>
        </Section>

        <Section title="Who this wallet looks like">
          <div className="glass rounded-xl p-4">
            <p className="font-display text-base text-gold">{pack.identity.title}</p>
            <p className="mt-2 text-sm text-paper/80">{pack.identity.rule}</p>
            <ul className="mt-3 space-y-1 text-sm">
              {pack.identity.receipts.map((x, i) => (
                <li key={i}><span className="text-paper/50">{x.label}:</span> {x.value}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-paper/50">A signal from public data, not an accusation.</p>
          </div>
        </Section>

        <Section title="What this wallet's own moves cost against the best lanes">
          <div className="glass rounded-xl p-4">
            <p className="text-sm">{v.headline}</p>
            <p className="mt-2 text-sm text-gold">{v.habit}</p>
            <p className="mt-3 text-sm text-paper/70">Wallet ended at {usd(v.theirUsd)}. The best lanes end at {usd(v.bestUsd)}. Cost: <b className="text-sell">{usd(v.cost)}</b>.</p>
          </div>
        </Section>

        <Section title="Sources">
          <ul className="space-y-1 break-words text-sm text-paper/80">
            {pack.sources.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Section>

        <footer className="mt-12 border-t border-white/10 pt-6 text-sm text-paper/60">
          <a className="text-cyan underline" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">Data by CoinGecko API</a>
        </footer>
      </div>
    </main>
  );
}
