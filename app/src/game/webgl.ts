// Can this browser draw the 3D run? Checked before the 3D code loads, so a browser without WebGL
// gets the same real day as cards instead of an error page.

let cached: boolean | null = null;

export function hasWebGL(): boolean {
  if (cached !== null) return cached;
  if (typeof window === "undefined") return true;
  try {
    if (new URLSearchParams(window.location.search).get("gl") === "0") return (cached = false); // for testing the fallback
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    cached = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}

/** Off screen effect targets use half floats only where the GPU can render to them. */
export function canRenderHalfFloat(gl: { capabilities: { isWebGL2: boolean }; extensions: { has: (n: string) => boolean } }): boolean {
  return gl.capabilities.isWebGL2 ? gl.extensions.has("EXT_color_buffer_float") || gl.extensions.has("EXT_color_buffer_half_float") : gl.extensions.has("EXT_color_buffer_half_float");
}

/** Tell the server what broke, so a page that fails for players is seen. Never blocks, never throws. */
export function reportClientError(where: string, e: unknown) {
  try {
    const err = e as { message?: string; stack?: string; digest?: string } | undefined;
    const body = JSON.stringify({
      where,
      message: String(err?.message ?? e).slice(0, 300),
      stack: String(err?.stack ?? "").slice(0, 1200),
      digest: err?.digest ?? null,
      path: window.location.pathname,
      ua: navigator.userAgent.slice(0, 200),
      gl: hasWebGL(),
    });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
    else void fetch("/api/client-error", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {}
}
