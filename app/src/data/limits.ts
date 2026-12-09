// Abuse limits. Two layers: a quick per instance limiter by IP, and durable daily caps in the store.
import { readJSON, writeJSON } from "./store";

const hits = new Map<string, number[]>();

/** Best effort per server instance: at most `max` calls per `windowMs` for this key. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return true;
}

export const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";

const day = () => new Date().toISOString().slice(0, 10);

/** Durable daily counter. Returns false once `max` is reached for this name today. */
export async function dailyCap(name: string, max: number): Promise<boolean> {
  const key = `limits/${day()}/${name.replace(/[^A-Za-z0-9-]/g, "")}.json`;
  const cur = (await readJSON<{ n: number }>(key))?.n ?? 0;
  if (cur >= max) return false;
  await writeJSON(key, { n: cur + 1 });
  return true;
}
