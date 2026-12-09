import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getPack, getScore } from "@/data/scores";
import type { Lane } from "@/pack/types";

// The share card for one run: your bag against theirs, who they were, both lane strips.
const LANE: Record<Lane, string> = { [-1]: "#ff3b5c", 0: "#cfd8ff", 1: "#39ff88" };
const money = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;

export async function GET(req: Request, ctx: RouteContext<"/api/og/score/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const score = await getScore(id);
  const pack = score ? await getPack(score.packId) : null;
  if (!score || !pack) return new Response("Not found", { status: 404 });
  const font = (f: string) => fetch(new URL(`/fonts/${f}`, req.url)).then((r) => r.arrayBuffer());
  // the CoinGecko mark, inlined: the image renderer will not load from our own address
  const markRes = await fetch(new URL("/coingecko-mark.png", req.url));
  const markSrc = `data:image/png;base64,${Buffer.from(await markRes.arrayBuffer()).toString("base64")}`;
  const [display, body, bold] = await Promise.all([font("archivo-x-900.ttf"), font("anybody-600.woff"), font("anybody-800.woff")]);
  const theirs = pack.ghost.final.usd;
  const beat = !score.caught && score.finalUsd > theirs;
  const head = score.caught ? "THE DUMP GOT ME" : beat ? "I BEAT A REAL WALLET" : "THEY BEAT ME";
  const chip = (l: Lane | undefined, k: number) => (
    <div key={k} style={{ width: 54, height: 22, borderRadius: 6, background: l === undefined ? "rgba(255,255,255,0.12)" : LANE[l], marginRight: 10 }} />
  );
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", background: "#07050f", color: "#f3efff", padding: "56px 64px", fontFamily: "Anybody" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 44 }}>
            <span>BAG</span>
            <span style={{ color: "#ffc83d" }}>RUNNER</span>
          </div>
          <div style={{ fontSize: 26, color: "rgba(243,239,255,0.6)" }}>
            {`${pack.token.symbol.toUpperCase()} · wallet ${pack.wallet.short}`}
          </div>
        </div>
        <div style={{ fontFamily: "Display", fontSize: 76, marginTop: 40, color: score.caught ? "#ff2a2a" : "#f3efff" }}>{head}</div>
        <div style={{ display: "flex", marginTop: 26 }}>
          <div style={{ display: "flex", flexDirection: "column", marginRight: 90 }}>
            <div style={{ fontSize: 24, color: "rgba(243,239,255,0.6)" }}>{score.caught ? "FROZEN AT" : "MY BAG"}</div>
            <div style={{ fontSize: 84, fontWeight: 800, color: score.caught ? "rgba(243,239,255,0.45)" : score.finalUsd >= pack.bag.startUsd ? "#39ff88" : "#ff3b5c" }}>{money(score.finalUsd)}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 24, color: "rgba(243,239,255,0.6)" }}>THEIRS, FOR REAL</div>
            <div style={{ fontSize: 84, fontWeight: 800, color: theirs >= pack.bag.startUsd ? "#39ff88" : "#ff3b5c" }}>{money(theirs)}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 90, fontSize: 24, color: "#ffc83d" }}>me</div>
            {pack.gates.map((_, i) => chip(score.lanes[i] as Lane | undefined, i))}
          </div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 12 }}>
            <div style={{ width: 90, fontSize: 24, color: "#22e4ff" }}>them</div>
            {pack.gates.map((g, i) => chip(g.ghost, i))}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto", fontSize: 24, color: "rgba(243,239,255,0.6)" }}>
          <span>{`They were: ${pack.identity.title}. A real Solana wallet's real day.`}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}><img src={markSrc} width={26} height={26} style={{ borderRadius: 13 }} />Data by CoinGecko API</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Display", data: display, weight: 400 },
        { name: "Anybody", data: body, weight: 600 },
        { name: "Anybody", data: bold, weight: 800 },
      ],
      headers: { "cache-control": "public, max-age=86400" },
    },
  );
}
