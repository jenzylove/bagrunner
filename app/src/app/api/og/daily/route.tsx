import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getIndex, getPack } from "@/data/scores";

// Square card for today's wallet: the Blink icon and the link preview.
export async function GET(req: Request) {
  await connection();
  const idx = await getIndex();
  const pack = idx?.daily ? await getPack(idx.daily) : null;
  const font = (f: string) => fetch(new URL(`/fonts/${f}`, req.url)).then((r) => r.arrayBuffer());
  // the CoinGecko mark, inlined: the image renderer will not load from our own address
  const markRes = await fetch(new URL("/coingecko-mark.png", req.url));
  const markSrc = `data:image/png;base64,${Buffer.from(await markRes.arrayBuffer()).toString("base64")}`;
  const [display, body] = await Promise.all([font("archivo-x-900.ttf"), font("anybody-800.woff")]);
  const wallet = pack ? pack.wallet.short : "today";
  const token = pack ? pack.token.symbol.toUpperCase() : "";
  const bag = pack ? `$${Math.round(pack.bag.startUsd).toLocaleString("en-US")}` : "";
  return new ImageResponse(
    (
      <div style={{ width: 800, height: 800, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#07050f", color: "#f3efff", padding: 64, fontFamily: "Anybody" }}>
        <div style={{ display: "flex", fontFamily: "Display", fontSize: 54 }}>
          <span>BAG</span>
          <span style={{ color: "#ffc83d" }}>RUNNER</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, color: "rgba(243,239,255,0.6)" }}>{"TODAY'S WALLET"}</div>
          <div style={{ fontSize: 96, fontWeight: 800 }}>{wallet}</div>
          <div style={{ fontSize: 36, color: "#ffc83d" }}>{`${token} · started with ${bag}`}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Display", fontSize: 58, color: "#ff2a2a" }}>UP OR DOWN?</div>
          <div style={{ fontSize: 28, color: "rgba(243,239,255,0.6)" }}>Call it, then run their real day.</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 26, color: "#b5e36b", marginTop: 10 }}><img src={markSrc} width={32} height={32} style={{ borderRadius: 16 }} />Data by CoinGecko API</div>
        </div>
      </div>
    ),
    {
      width: 800,
      height: 800,
      fonts: [
        { name: "Display", data: display, weight: 400 },
        { name: "Anybody", data: body, weight: 800 },
      ],
      headers: { "cache-control": "public, max-age=600", "Access-Control-Allow-Origin": "*" },
    },
  );
}
