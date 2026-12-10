import { connection } from "next/server";
import { gradeCalls, record } from "@/data/calls";

const OWNER = /^(dev-[a-z0-9]{8,32}|demo)$/;

/** Your calls and your record: each graded 24 hours after you made it, against the real price. */
export async function GET(req: Request) {
  await connection();
  const owner = new URL(req.url).searchParams.get("owner") ?? "";
  if (!OWNER.test(owner)) return Response.json({ error: "Missing player." }, { status: 400 });
  try {
    const calls = await gradeCalls(owner);
    return Response.json({ calls: calls.slice(-30).reverse(), record: record(calls) });
  } catch {
    return Response.json({ error: "We could not read your calls right now. Try again in a minute." }, { status: 502 });
  }
}
