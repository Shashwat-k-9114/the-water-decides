import { z } from "zod";
import { readJson, err, ok, sessionIdOf } from "@/lib/server/http";
import { askLocal } from "@/lib/engine/local";
import { askLive, checkAccess, liveConfig } from "@/lib/engine/live";
import { sanitise, MAX_QUESTION_CHARS } from "@/lib/engine/guard";
import { parseRole } from "@/lib/tools/policy";
import { MODE_LABEL } from "@/lib/engine/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({
  question: z.string().max(MAX_QUESTION_CHARS * 2),
  role: z.string().max(20),
  mode: z.enum(["auto", "local", "live", "guided"]).default("auto"),
  accessCode: z.string().max(100).optional(),
  sessionId: z.string().max(64).optional(),
});

export async function POST(req: Request) {
  const r = await readJson(req);
  if (!r.ok) return r.res;
  const p = Body.safeParse(r.body);
  if (!p.success) return err(400, "invalid_input", "Expected { question, role, mode }.");
  const q = sanitise(p.data.question);
  const role = parseRole(p.data.role);

  if (p.data.mode === "guided") {
    const res = askLocal(q, role);
    return ok({ ...res, mode: "guided", modeLabel: MODE_LABEL.guided });
  }
  const wantsLive = p.data.mode === "live" || (p.data.mode === "auto" && !!p.data.accessCode);
  if (wantsLive && liveConfig()) {
    const gate = checkAccess(p.data.accessCode, sessionIdOf(p.data.sessionId));
    if (gate.ok) {
      try {
        return ok(await askLive(q, role));
      } catch (e) {
        const res = askLocal(q, role);
        const reason = e instanceof Error && e.message === "timeout" ? "the model did not answer within 15 seconds" : "the model provider returned an error";
        return ok({ ...res, notice: `Live AI was attempted but ${reason}. This answer comes from local analytical mode.` });
      }
    }
    return ok({ ...askLocal(q, role), notice: gate.reason });
  }
  const res = askLocal(q, role);
  return ok(wantsLive ? { ...res, notice: "Live AI is not configured on this deployment. Local analytical mode answered." } : res);
}
