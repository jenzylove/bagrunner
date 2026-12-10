// Signed scores on Solana: a memo transaction the player signs, with the server paying the fee.
// The server only co-signs after checking the transaction is exactly the memo it prepared.
import { Connection, Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import bs58 from "bs58";
import type { ScoreEntry } from "./scores";

export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const rpc = () => new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");

export function feePayer(): Keypair | null {
  const s = process.env.SOLANA_FEE_PAYER_SECRET;
  if (!s) return null;
  try {
    return Keypair.fromSecretKey(bs58.decode(s));
  } catch {
    return null;
  }
}

export const memoText = (s: ScoreEntry) =>
  `BAGRUNNER v1 run=${s.packId}${s.mode === "trenches" ? " mode=trenches" : ""} bag=${s.finalUsd.toFixed(2)} ${s.caught ? "caught" : "finished"} lanes=${s.lanes.map((l) => (l === -1 ? "S" : l === 0 ? "H" : "B")).join("")} score=${s.id}`;

function build(payer: PublicKey, player: PublicKey, text: string, blockhash: string) {
  const tx = new Transaction({ feePayer: payer, recentBlockhash: blockhash });
  tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: player, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") }));
  return tx;
}

/** Build the unsigned memo transaction for the player to sign. */
export async function prepareMemo(score: ScoreEntry, player: string) {
  const payer = feePayer();
  if (!payer) throw new Error("Signed scores are not switched on yet.");
  const { blockhash } = await rpc().getLatestBlockhash("finalized");
  const tx = build(payer.publicKey, new PublicKey(player), memoText(score), blockhash);
  return { tx: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"), blockhash };
}

/** Check the player's signed transaction is the exact memo we prepared, add the fee payer signature, send it. */
export async function submitMemo(score: ScoreEntry, player: string, signedB64: string) {
  const payer = feePayer();
  if (!payer) throw new Error("Signed scores are not switched on yet.");
  const tx = Transaction.from(Buffer.from(signedB64, "base64"));
  const expected = build(payer.publicKey, new PublicKey(player), memoText(score), tx.recentBlockhash!);
  if (!tx.serializeMessage().equals(expected.serializeMessage())) throw new Error("That transaction is not the score memo.");
  const sig = tx.signatures.find((s) => s.publicKey.equals(new PublicKey(player)));
  if (!sig?.signature) throw new Error("The player did not sign.");
  tx.partialSign(payer);
  if (!tx.verifySignatures()) throw new Error("A signature did not verify.");
  const conn = rpc();
  const id = await conn.sendRawTransaction(tx.serialize());
  await conn.confirmTransaction({ signature: id, blockhash: tx.recentBlockhash!, lastValidBlockHeight: (await conn.getLatestBlockhash()).lastValidBlockHeight }, "confirmed");
  return id;
}

/**
 * Stamp a line of text on Solana, signed by the server's fee payer alone. Used for Today calls:
 * a public, timestamped record that the call was made before its outcome was known.
 */
export async function stampMemo(text: string): Promise<string> {
  const payer = feePayer();
  if (!payer) throw new Error("Stamps are not switched on yet.");
  const conn = rpc();
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("finalized");
  const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: blockhash });
  tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: payer.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") }));
  tx.sign(payer);
  const id = await conn.sendRawTransaction(tx.serialize());
  await conn.confirmTransaction({ signature: id, blockhash, lastValidBlockHeight }, "confirmed");
  return id;
}
