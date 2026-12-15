import { CANONICAL, SEED_INCIDENTS, cipNight, incidentNight } from "../data/generate";
import { excessFlow } from "./calc";
import type { ReplayData } from "@/components/Replay";

export function replayData(from = "01:20", to = "03:30"): ReplayData {
  const inWin = (t: string) => t.slice(11) >= from && t.slice(11) <= to;
  const ex = excessFlow();
  const inc = SEED_INCIDENTS.find((i) => i.id === CANONICAL.incidentId)!;
  return {
    fm07: incidentNight().filter((p) => inWin(p.t)).map((p) => ({ t: p.t, flow: Number(p.flow.toFixed(3)) })),
    fm06: cipNight().filter((p) => inWin(p.t)).map((p) => ({ t: p.t, flow: Number(p.flow.toFixed(3)) })),
    baseline: ex.baselineM3h, window: ex.window, excessKl: ex.excessKl,
    events: inc.events.map((e) => ({ t: e.t, actor: e.actor, kind: e.kind, text: e.text, status: e.status })),
  };
}
