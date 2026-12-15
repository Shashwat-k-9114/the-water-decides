import { z } from "zod";
import { readJson, err, ok } from "@/lib/server/http";
import { executeTool, toolByName } from "@/lib/tools/registry";
import { parseRole } from "@/lib/tools/policy";

export const runtime = "nodejs";
const Body = z.object({ args: z.unknown().optional(), role: z.string().max(20) });

export async function POST(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  if (!toolByName(name)) return err(404, "not_found", "No such tool.");
  const r = await readJson(req);
  if (!r.ok) return r.res;
  const p = Body.safeParse(r.body);
  if (!p.success) return err(400, "invalid_input", "Expected { args, role }.");
  const { trace } = executeTool(name, p.data.args ?? {}, parseRole(p.data.role));
  return ok({ trace });
}
