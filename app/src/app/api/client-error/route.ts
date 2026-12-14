// Client crashes land in the server log (Vercel's runtime logs), one line each.
export async function POST(req: Request) {
  const text = (await req.text().catch(() => "")).slice(0, 2000);
  let j: Record<string, unknown> = {};
  try {
    j = JSON.parse(text);
  } catch {}
  const pick = (k: string, n: number) => String(j[k] ?? "").slice(0, n);
  console.error("[client-error]", JSON.stringify({ where: pick("where", 40), message: pick("message", 300), path: pick("path", 120), gl: j.gl === true, digest: pick("digest", 40), ua: pick("ua", 200), stack: pick("stack", 1200) }));
  return new Response(null, { status: 204 });
}
