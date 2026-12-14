import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { connection } from "next/server";
import { MEMO_PROGRAM } from "@/data/memo";
import { currentLive, takeLiveCall } from "@/data/live";
import { getIndex, getPack } from "@/data/scores";
import { MOMENT_LABEL } from "@/pack/moments";
import { LIVE_GRADE_MIN } from "@/pack/live";
import type { Lane } from "@/pack/types";

// Solana Action (Blink) for the Daily Wallet: call it before you run it. The caller signs and pays a memo
// that records the call on chain with a timestamp. Nothing else moves.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Action-Version, X-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};
const site = () => process.env.NEXT_PUBLIC_SITE_URL || "https://bagrunner.jdollar.site";

export async function OPTIONS() {
  return new Response(null, { headers: CORS });
}

const LIVE_LANES: Record<string, Lane> = { sell: -1, hold: 0, buy: 1 };

/** ?live=1: the live call open now, as three buttons. The call is graded on the real price after it closes. */
async function liveGet() {
  const { current: c } = await currentLive();
  if (!c) return Response.json({ message: "No live call is open right now. Try again in a few minutes." }, { status: 503, headers: CORS });
  const base = `/api/actions/daily?live=${c.id}`;
  const close = new Date(c.cutoff * 1000).toISOString().slice(11, 16);
  return Response.json(
    {
      type: "action",
      icon: `${site()}/api/og/live?id=${c.id}`,
      title: `Live call: ${c.token.symbol.toUpperCase()} right now`,
      description: `Right now on ${c.pool.name}, ${MOMENT_LABEL[c.kind]}. You hold it: sell, hold or buy more? Calls close at ${close} UTC, and the next ${LIVE_GRADE_MIN} minutes of real price grade every call. Your call is signed as a memo on Solana; nothing else moves. Data by CoinGecko API. Not financial advice.`,
      label: "Make the live call",
      links: {
        actions: [
          { type: "transaction", label: "SELL", href: `${base}&call=sell` },
          { type: "transaction", label: "HOLD", href: `${base}&call=hold` },
          { type: "transaction", label: "BUY MORE", href: `${base}&call=buy` },
        ],
      },
    },
    { headers: CORS },
  );
}

export async function GET(req: Request) {
  await connection();
  if (new URL(req.url).searchParams.get("live")) return liveGet();
  // ?run=<id> shares any run; without it, today's Daily Wallet
  const run = new URL(req.url).searchParams.get("run");
  const idx = run ? null : await getIndex();
  const pack = run ? await getPack(run) : idx?.daily ? await getPack(idx.daily) : null;
  if (!pack) return Response.json({ message: run ? "That run was not found." : "No daily wallet yet." }, { status: run ? 404 : 503, headers: CORS });
  const base = `/api/actions/daily?run=${pack.id}`;
  return Response.json(
    {
      type: "action",
      icon: `${site()}/api/og/daily`,
      title: `Today's wallet: ${pack.wallet.short} on ${pack.token.symbol.toUpperCase()}`,
      description: `A real Solana wallet's real day. It started with ${"$" + Math.round(pack.bag.startUsd).toLocaleString("en-US")}. Call it before you play: did it end the day up or down? Your call is signed on Solana, and the answer shows the moment you sign. Then play their day at ${site().replace("https://", "")}. Data by CoinGecko API.`,
      label: "Make your call",
      links: {
        actions: [
          { type: "transaction", label: "They ended UP", href: `${base}&call=up` },
          { type: "transaction", label: "They ended DOWN", href: `${base}&call=down` },
        ],
      },
    },
    { headers: CORS },
  );
}

export async function POST(req: Request) {
  await connection();
  const url = new URL(req.url);
  const call = url.searchParams.get("call");
  const run = url.searchParams.get("run") ?? "";
  const body = await req.json().catch(() => null);
  let account: PublicKey;
  try {
    account = new PublicKey(String(body?.account ?? ""));
  } catch {
    return Response.json({ message: "That is not a Solana wallet." }, { status: 400, headers: CORS });
  }
  const live = url.searchParams.get("live");
  if (live) {
    const lane = LIVE_LANES[call ?? ""];
    if (lane === undefined) return Response.json({ message: "That call is not valid." }, { status: 400, headers: CORS });
    const tx = await memoTx(account, `BAGRUNNER live ${live} call=${call}`);
    if (!tx) return Response.json({ message: "Solana is busy right now. Try your call again in a moment." }, { status: 503, headers: CORS });
    const r = await takeLiveCall(account.toBase58(), live, lane);
    if (!r.ok) return Response.json({ message: r.error }, { status: r.status, headers: CORS });
    const end = new Date(r.call.end * 1000).toISOString().slice(11, 16);
    return Response.json({ type: "transaction", transaction: tx, message: `Call taken: ${call?.toUpperCase()}. It is graded on the real price at ${end} UTC. See it at ${site()}/live` }, { headers: CORS });
  }
  const pack = await getPack(run);
  if (!pack || (call !== "up" && call !== "down")) return Response.json({ message: "That call is not valid." }, { status: 400, headers: CORS });
  // the day is over, so the call is graded on the spot from the same real data the run uses
  const start = pack.bag.startUsd;
  const end = pack.ghost.final.usd;
  const truth = end >= start ? "up" : "down";
  const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
  const verdict = `${call === truth ? "Right." : "Wrong."} They ended ${truth.toUpperCase()}: ${money(start)} to ${money(end)}.`;
  const tx = await memoTx(account, `BAGRUNNER call run=${pack.id} them=${call}`);
  if (!tx) return Response.json({ message: "Solana is busy right now. Try your call again in a moment." }, { status: 503, headers: CORS });
  return Response.json(
    {
      type: "transaction",
      transaction: tx,
      message: `${verdict} Now play their day and try to beat them: ${site()}/play?pack=${pack.id}`,
    },
    { headers: CORS },
  );
}

/** A memo the caller signs and pays for: the call, on chain, with a timestamp. Nothing else moves. */
async function memoTx(account: PublicKey, text: string): Promise<string | null> {
  const conn = new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
  let blockhash: string;
  try {
    blockhash = (await conn.getLatestBlockhash("finalized")).blockhash;
  } catch (e) {
    console.error("blink blockhash failed", (e as Error).message);
    return null;
  }
  const tx = new Transaction({ feePayer: account, recentBlockhash: blockhash });
  tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: account, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") }));
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}
