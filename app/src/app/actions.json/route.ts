// Tells Blink clients which page maps to which Solana Action.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };

export function GET() {
  return Response.json(
    {
      rules: [
        { pathPattern: "/", apiPath: "/api/actions/daily" },
        { pathPattern: "/play", apiPath: "/api/actions/daily" },
        { pathPattern: "/live", apiPath: "/api/actions/daily?live=1" },
        { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
      ],
    },
    { headers: CORS },
  );
}

export function OPTIONS() {
  return new Response(null, { headers: CORS });
}
