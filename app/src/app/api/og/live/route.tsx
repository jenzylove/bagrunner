import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { ogKit } from "@/data/ogkit";
import { getLiveCall, getLiveIndex } from "@/data/live";
import { MOMENT_LABEL } from "@/pack/moments";

const clock = (t: number) => new Date(t * 1000).toISOString().slice(11, 16) + " UTC";

// The share card for a live call: the token, the moment, and when calls close. Reads only what is stored; never opens a call.
export async function GET(req: Request) {
  await connection();
  const id = new URL(req.url).searchParams.get("id") ?? (await getLiveIndex()).current;
  const c = id ? await getLiveCall(id) : null;
  const kit = await ogKit(req.url);
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", background: "#07050f", color: "#f3efff", padding: "56px 64px", fontFamily: "Anybody" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 44 }}>
            <span>BAG</span>
            <span style={{ color: "#ffc83d" }}>RUNNER</span>
          </div>
          <div style={{ fontSize: 26, color: "rgba(243,239,255,0.6)" }}>{c ? `LIVE CALL · closes ${clock(c.cutoff)}` : "LIVE CALL"}</div>
        </div>
        <div style={{ fontSize: 40, color: "#ffc83d", marginTop: 44, fontWeight: 800 }}>{c ? `${c.token.symbol.toUpperCase()} · right now` : "A real Solana moment, right now"}</div>
        <div style={{ fontSize: 60, fontWeight: 800, marginTop: 14, lineHeight: 1.1 }}>{c ? `${MOMENT_LABEL[c.kind][0].toUpperCase()}${MOMENT_LABEL[c.kind].slice(1)}. Sell, hold or buy more?` : "Sell, hold or buy more?"}</div>
        <div style={{ fontSize: 28, marginTop: "auto", marginBottom: 30, color: "rgba(243,239,255,0.75)" }}>The next 90 minutes of real price grade every call.</div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "rgba(243,239,255,0.6)" }}>
          <span>Not financial advice. Nothing is bought or sold.</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src={kit.mark} width={26} height={26} style={{ borderRadius: 13 }} />
            Data by CoinGecko API
          </span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: kit.fonts, headers: { "cache-control": "public, max-age=120" } },
  );
}
