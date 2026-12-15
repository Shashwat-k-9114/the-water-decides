import { readJson, err, ok } from "@/lib/server/http";
import { ActionSchema, decide } from "@/lib/domain/actions";
import { z } from "zod";
import { parseRole } from "@/lib/tools/policy";

export const runtime = "nodejs";
const Body = z.object({ role: z.string().max(20), action: ActionSchema });

export async function POST(req: Request) {
  const r = await readJson(req);
  if (!r.ok) return r.res;
  const p = Body.safeParse(r.body);
  if (!p.success) return err(400, "invalid_input", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const result = decide(p.data.action, parseRole(p.data.role));
  return ok({ ...result, at: new Date().toISOString() });
}
