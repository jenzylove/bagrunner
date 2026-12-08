// Balance check: how often do different players get caught by the Dump on the real packs?
import { readdirSync, readFileSync } from "node:fs";
import { botTimeline, course, outcome } from "@/game/run";
import type { Lane, RunPack } from "@/pack/types";

const dir = "public/packs";
const packs: RunPack[] = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (const p of packs) {
  const best = p.gates.map((g) => g.best);
  const ghost = p.gates.map((g) => g.ghost);
  const hold = p.gates.map(() => 0 as Lane);
  let caught = 0;
  let sum = 0;
  for (let k = 0; k < 300; k++) {
    const o = outcome(p, botTimeline(p, p.gates.map(() => (Math.floor(rnd() * 3) - 1) as Lane), 0.8, rnd));
    if (o.caught) caught++;
    sum += o.finalUsd;
  }
  const f = (l: Lane[]) => {
    const o = outcome(p, botTimeline(p, l, 1, rnd));
    return `${o.caught ? `CAUGHT@${o.caughtAt}` : "ok"} $${o.finalUsd} hits ${o.hits} coins ${o.coins}`;
  };
  const c = course(p);
  console.log(`  course: ${c.filter((i) => i.kind === "candle").length} candles, ${c.filter((i) => i.kind === "coin").length} coins`);
  console.log(
    `${p.id.padEnd(32)} start $${p.bag.startUsd} tok ${p.bag.tokenPct}% | best ${f(best)} | ghost ${f(ghost)} | hold ${f(hold)} | random caught ${Math.round((caught / 300) * 100)}% avg $${Math.round(sum / 300)} | moves ${p.gates.map((g) => g.next.changePct.toFixed(0)).join(",")}`,
  );
}
