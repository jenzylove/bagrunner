/** The build this server runs. Open tabs compare it with their own and reload when it changed. */
export function GET() {
  return Response.json({ build: process.env.NEXT_PUBLIC_BUILD ?? "" }, { headers: { "Cache-Control": "no-store" } });
}
