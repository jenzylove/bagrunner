import { readFileSync } from "node:fs";
import { outcome, timelineFromLanes } from "@/game/run";
import type { Lane, RunPack } from "@/pack/types";
const id = process.argv[2];
const p: RunPack = JSON.parse(readFileSync(`public/packs/${id}.json`, "utf8"));
const rnd = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const out = [];
for (let k = 0; k < 12; k++) {
  const r = rnd(k + 7);
  const lanes = p.gates.map((g) => (r() < 0.45 ? g.best : ([-1, 0, 1][Math.floor(r() * 3)] as Lane)));
  const tl = timelineFromLanes(p, lanes);
  const o = outcome(p, tl);
  out.push({ packId: id, timeline: tl, claimedUsd: o.finalUsd, device: `dev-seed${String(k).padStart(4, "0")}`, result: { packId: id, lanes: o.lanes, mode: "daily", timeline: tl, hits: o.hits, coinUsd: o.coinUsd, caught: o.caught, caughtAt: o.caughtAt ?? null, finalUsd: o.finalUsd, coins: o.coins, powerupsUsed: 0 } });
}
console.log(JSON.stringify(out));
