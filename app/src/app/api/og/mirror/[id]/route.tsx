import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getPack } from "@/data/scores";
import { habitTitle, mirrorLeaks, verdict } from "@/pack/verdict";

// Mirror card: real you against the best lanes, the habit title, the money left on the table.
const money = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;

export async function GET(req: Request, ctx: RouteContext<"/api/og/mirror/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const pack = await getPack(id);
  if (!pack) return new Response("Not found", { status: 404 });
  const v = verdict(pack, pack.id.startsWith("own-") ? "you" : "wallet");
  const habit = habitTitle(mirrorLeaks(pack));
  const font = (f: string) => fetch(new URL(`/fonts/${f}`, req.url)).then((r) => r.arrayBuffer());
  // the CoinGecko mark, inlined: the image renderer will not load from our own address
  const markRes = await fetch(new URL("/coingecko-mark.png", req.url));
  const markSrc = `data:image/png;base64,${Buffer.from(await markRes.arrayBuffer()).toString("base64")}`;
  const [display, body] = await Promise.all([font("archivo-x-900.ttf"), font("anybody-800.woff")]);
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", background: "#07050f", color: "#f3efff", padding: "56px 64px", fontFamily: "Anybody" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 44 }}>
            <span>BAG</span>
            <span style={{ color: "#ffc83d" }}>RUNNER</span>
          </div>
          <div style={{ fontSize: 26, color: "rgba(243,239,255,0.6)" }}>{"MIRROR REPORT · MY REAL TRADES"}</div>
        </div>
        <div style={{ fontFamily: "Display", fontSize: 92, marginTop: 44, color: "#ffc83d" }}>{habit.name.toUpperCase()}</div>
        <div style={{ fontSize: 32, marginTop: 6, color: "rgba(243,239,255,0.8)" }}>{habit.why}</div>
        <div style={{ display: "flex", marginTop: 40, fontSize: 40, fontWeight: 800 }}>
          {`Real me ${money(v.theirUsd)} · Best lanes ${money(v.bestUsd)} · Left on the table ${money(v.cost)}`}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto", fontSize: 24, color: "rgba(243,239,255,0.6)" }}>
          <span>{`${pack.token.symbol.toUpperCase()} · ${pack.wallet.short} · run your own wallet at bagrunner`}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}><img src={markSrc} width={26} height={26} style={{ borderRadius: 13 }} />Data by CoinGecko API</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Display", data: display, weight: 400 },
        { name: "Anybody", data: body, weight: 800 },
      ],
    },
  );
}
