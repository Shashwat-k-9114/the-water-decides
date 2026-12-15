import { readJson, err, ok } from "@/lib/server/http";
import { RunSchema, runIntegration } from "@/lib/domain/integrations";
import { z } from "zod";
import { can, parseRole, ROLES } from "@/lib/tools/policy";

export const runtime = "nodejs";
const Body = RunSchema.extend({ role: z.string().max(20) });

export async function POST(req: Request) {
  const r = await readJson(req);
  if (!r.ok) return r.res;
  const p = Body.safeParse(r.body);
  if (!p.success) return err(400, "invalid_input", "Expected { adapter, failure, deliveredKeys, role }.");
  const role = parseRole(p.data.role);
  if (!can(role, "run_integration")) return err(403, "forbidden", `${ROLES[role].label} cannot run integrations. Switch to Enterprise Administrator.`);
  return ok(runIntegration(p.data));
}
