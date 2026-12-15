import "server-only";
import { NextResponse } from "next/server";

const MAX_BODY = 8 * 1024;

export async function readJson(req: Request): Promise<{ ok: true; body: unknown } | { ok: false; res: NextResponse }> {
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.includes("application/json")) return { ok: false, res: err(415, "unsupported_media_type", "Send JSON.") };
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY) return { ok: false, res: err(413, "too_large", "Request too large.") };
  const text = await req.text();
  if (text.length > MAX_BODY) return { ok: false, res: err(413, "too_large", "Request too large.") };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, res: err(400, "bad_json", "Body is not valid JSON.") };
  }
}

export function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "cache-control": "no-store" } });
}
export function ok(data: unknown) {
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}
/** Session ids are random per-browser values created client-side; used only for per-session limits. */
export function sessionIdOf(v: unknown) {
  return typeof v === "string" && /^[a-z0-9-]{8,64}$/i.test(v) ? v : "anonymous";
}
