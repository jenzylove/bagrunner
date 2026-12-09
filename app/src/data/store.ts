// Tiny JSON store: Vercel Blob in production, a local folder in development.
// Packs shipped in public/packs are the read fallback, so a fresh deploy can always play.
import { del, get, list, put } from "@vercel/blob";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL = path.join(process.cwd(), ".data");

export async function readJSON<T>(key: string): Promise<T | null> {
  if (blobEnabled()) {
    try {
      const r = await get(key, { access: "private", useCache: false });
      if (r && "stream" in r && r.stream) return JSON.parse(await new Response(r.stream).text()) as T;
    } catch {}
  } else {
    try {
      return JSON.parse(await readFile(path.join(LOCAL, key), "utf8")) as T;
    } catch {}
  }
  // seed fallback for packs and the index
  if (key.startsWith("packs/")) {
    try {
      return JSON.parse(await readFile(path.join(process.cwd(), "public", key), "utf8")) as T;
    } catch {}
  }
  return null;
}

export async function writeJSON(key: string, data: unknown): Promise<void> {
  const body = JSON.stringify(data);
  if (blobEnabled()) {
    await put(key, body, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
    return;
  }
  const file = path.join(LOCAL, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

export async function listKeys(prefix: string): Promise<string[]> {
  if (blobEnabled()) {
    const out: string[] = [];
    let cursor: string | undefined;
    do {
      const r = await list({ prefix, cursor, limit: 1000 });
      out.push(...r.blobs.map((b) => b.pathname));
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    return out;
  }
  try {
    const dir = path.join(LOCAL, prefix);
    return (await readdir(dir)).map((f) => `${prefix.replace(/\/?$/, "/")}${f}`);
  } catch {
    return [];
  }
}

export async function removeKey(key: string): Promise<void> {
  if (blobEnabled()) await del(key);
  else await rm(path.join(LOCAL, key), { force: true });
}
