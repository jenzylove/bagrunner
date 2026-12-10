import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { ogKit } from "@/data/ogkit";
import { getReport } from "@/data/report";

const day = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// The share card for a week's Trench Report: its headline and the numbers behind it.
export async function GET(req: Request) {
  await connection();
  const week = new URL(req.url).searchParams.get("week");
  const r = await getReport(week && /^\d{4}-W\d{2}$/.test(week) ? week : null);
  if (!r) return new Response("Not found", { status: 404 });
  const kit = await ogKit(req.url);
  const cells: [string, string][] = [];
  if (r.market) cells.push([`${r.market.holdWon}/${r.market.wallets}`, "real wallets beaten by holding"]);
  if (r.players) cells.push([`${r.players.accuracy}%`, `of ${r.players.calls} player calls right`]);
  if (r.market?.traderMoves) cells.push([`${Math.round((r.market.traderRight / r.market.traderMoves) * 100)}%`, "of traders' moves right"]);
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", background: "#07050f", color: "#f3efff", padding: "56px 64px", fontFamily: "Anybody" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 44 }}>
            <span>BAG</span>
            <span style={{ color: "#ffc83d" }}>RUNNER</span>
          </div>
          <div style={{ fontSize: 26, color: "rgba(243,239,255,0.6)" }}>{`TRENCH REPORT · ${day(r.start)} to ${day(r.end - 1)}`}</div>
        </div>
        <div style={{ fontSize: 58, fontWeight: 800, marginTop: 44, lineHeight: 1.1 }}>{r.headline ?? "Who wins the Solana trenches this week"}</div>
        <div style={{ display: "flex", marginTop: "auto", marginBottom: 30 }}>
          {cells.map(([a, b]) => (
            <div key={b} style={{ display: "flex", flexDirection: "column", marginRight: 70 }}>
              <div style={{ fontSize: 68, fontWeight: 800, color: "#ffc83d" }}>{a}</div>
              <div style={{ fontSize: 24, color: "rgba(243,239,255,0.6)" }}>{b}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "rgba(243,239,255,0.6)" }}>
          <span>Real Solana wallet days and every verified run</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src={kit.mark} width={26} height={26} style={{ borderRadius: 13 }} />
            Data by CoinGecko API
          </span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: kit.fonts, headers: { "cache-control": "public, max-age=600" } },
  );
}
