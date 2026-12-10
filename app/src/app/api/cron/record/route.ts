import { connection } from "next/server";
import { recordPass } from "@/data/recorder";

/** Every few minutes (a scheduled GitHub Action calls this with the shared secret): record every watched token. */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });
  return Response.json(await recordPass());
}
