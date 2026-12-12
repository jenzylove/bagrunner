import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getPlayer, getWeek, validKey } from "@/data/crowd";
import { ogKit } from "@/data/ogkit";
import { isoWeek, MOMENT_LABEL } from "@/pack/moments";
import { profileOf } from "@/pack/profile";

const VERB = { [-1]: "sell", 0: "hold", 1: "buy more" } as const;

// The share card for a Trench Profile: the habit, accuracy against the crowd, and the weak spot.
export async function GET(req: Request, ctx: RouteContext<"/api/og/profile/[key]">) {
  await connection();
  const { key } = await ctx.params;
  if (!validKey(key)) return new Response("Not found", { status: 404 });
  const [player, week] = await Promise.all([getPlayer(key), getWeek(isoWeek(Date.now() / 1000))]);
  if (!player?.runs.length) return new Response("Not found", { status: 404 });
  const p = profileOf(player, week);
  const kit = await ogKit(req.url);
  const weak = p.weak ? `When ${MOMENT_LABEL[p.weak.kind]}, I ${VERB[p.weak.usual]} ${p.weak.usualShare}% of the time. Right ${p.weak.right} of ${p.weak.calls}.` : "No weak spot found yet.";
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", background: "#07050f", color: "#f3efff", padding: "56px 64px", fontFamily: "Anybody" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 44 }}>
            <span>BAG</span>
            <span style={{ color: "#ffc83d" }}>RUNNER</span>
          </div>
          <div style={{ fontSize: 26, color: "rgba(243,239,255,0.6)" }}>TRENCH PROFILE</div>
        </div>
        <div style={{ fontFamily: "Display", fontSize: 92, marginTop: 34, color: "#ffc83d" }}>{(p.habit?.name ?? "Still reading").toUpperCase()}</div>
        <div style={{ display: "flex", marginTop: 22 }}>
          {[
            [`${p.accuracy}%`, p.crowdAccuracy !== null ? `calls right · players ${p.crowdAccuracy}%` : "calls right"],
            [`${p.beatThem}/${p.runs}`, "real wallets beaten"],
            [`${p.beatHold}/${p.runs}`, "beat doing nothing"],
          ].map(([a, b]) => (
            <div key={b} style={{ display: "flex", flexDirection: "column", marginRight: 70 }}>
              <div style={{ fontSize: 72, fontWeight: 800 }}>{a}</div>
              <div style={{ fontSize: 24, color: "rgba(243,239,255,0.6)" }}>{b}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 32, marginTop: 34, color: "#ff3b5c", fontWeight: 800 }}>{weak}</div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto", fontSize: 24, color: "rgba(243,239,255,0.6)" }}>
          <span>{`${p.calls} calls on real Solana wallet days`}</span>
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
