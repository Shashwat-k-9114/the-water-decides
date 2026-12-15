import { ok } from "@/lib/server/http";
import { liveStatus } from "@/lib/engine/live";
import { TOOLS } from "@/lib/tools/registry";
import { SEED } from "@/lib/data/generate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const l = liveStatus();
  return ok({ status: "ok", dataset: { synthetic: true, seed: SEED }, tools: TOOLS.length, liveAi: { configured: l.configured, breakerOpen: l.breakerOpen, gated: true }, version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" });
}
