import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { connection } from "next/server";
import { MEMO_PROGRAM } from "@/data/memo";
import { getIndex, getPack } from "@/data/scores";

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

export async function GET(req: Request) {
  await connection();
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
      description: `A real Solana wallet's real day. It started with ${"$" + Math.round(pack.bag.startUsd).toLocaleString("en-US")}. Call it before you play: did it end the day up or down? Your call is signed on Solana, and the answer shows the moment you sign. Then play their day at ${site().replace("https://", "")}.`,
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
  const pack = await getPack(run);
  if (!pack || (call !== "up" && call !== "down")) return Response.json({ message: "That call is not valid." }, { status: 400, headers: CORS });
  // the day is over, so the call is graded on the spot from the same real data the run uses
  const start = pack.bag.startUsd;
  const end = pack.ghost.final.usd;
  const truth = end >= start ? "up" : "down";
  const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
  const verdict = `${call === truth ? "Right." : "Wrong."} They ended ${truth.toUpperCase()}: ${money(start)} to ${money(end)}.`;
  const conn = new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
  let blockhash: string;
  try {
    blockhash = (await conn.getLatestBlockhash("finalized")).blockhash;
  } catch (e) {
    console.error("blink blockhash failed", (e as Error).message);
    return Response.json({ message: "Solana is busy right now. Try your call again in a moment." }, { status: 503, headers: CORS });
  }
  const tx = new Transaction({ feePayer: account, recentBlockhash: blockhash });
  tx.add(
    new TransactionInstruction({
      programId: MEMO_PROGRAM,
      keys: [{ pubkey: account, isSigner: true, isWritable: false }],
      data: Buffer.from(`BAGRUNNER call run=${pack.id} them=${call}`, "utf8"),
    }),
  );
  return Response.json(
    {
      type: "transaction",
      transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
      message: `${verdict} Now play their day and try to beat them: ${site()}/play?pack=${pack.id}`,
    },
    { headers: CORS },
  );
}
