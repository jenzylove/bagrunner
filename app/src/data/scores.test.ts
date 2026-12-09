import { describe, expect, it } from "vitest";
import { publicEntry, rankBoard, type ScoreEntry } from "./scores";

const e = (id: string, over: Partial<ScoreEntry> = {}): ScoreEntry => ({
  id,
  packId: "P",
  player: null,
  name: "guest",
  lanes: [1, 0],
  timeline: [[1, 1]],
  finalUsd: 100,
  caught: false,
  right: 1,
  beatThem: false,
  at: 0,
  claimToken: "secret",
  ...over,
});

describe("leaderboard", () => {
  it("never shows a timeline or a claim token, and names only signed wallets", () => {
    const pub = publicEntry(e("a", { player: "Wallet111111111111111111111111111111", memoTx: undefined }));
    expect(pub.timeline).toBeUndefined();
    expect(pub.claimToken).toBeUndefined();
    expect(pub.name).toBe("unsigned");
    const signed = publicEntry(e("b", { player: "Wallet111111111111111111111111111111", memoTx: "tx" }));
    expect(signed.name).toBe("Wall…1111");
  });

  it("ranks signed scores above unsigned ones, one entry per signed wallet", () => {
    const list = rankBoard([
      e("u1", { finalUsd: 9999 }),
      e("s1", { player: "A1111111111111111111111111111111", memoTx: "t1", finalUsd: 50 }),
      e("s2", { player: "A1111111111111111111111111111111", memoTx: "t2", finalUsd: 80 }),
    ]);
    expect(list.map((x) => x.id)).toEqual(["s2", "u1"]);
  });

  it("lists identical unsigned runs once and caps unsigned entries, so a script cannot flood the board", () => {
    const copies = Array.from({ length: 200 }, (_, k) => e(`c${k}`, { finalUsd: 1896.74, lanes: [1, -1, 1] }));
    expect(rankBoard(copies).length).toBe(1);
    const varied = Array.from({ length: 200 }, (_, k) => e(`v${k}`, { finalUsd: 100 + k }));
    expect(rankBoard(varied).length).toBe(30);
  });
});
