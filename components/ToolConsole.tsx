"use client";
import { useState } from "react";
import { useStore } from "@/lib/state/store";
import type { ToolTrace } from "@/lib/tools/registry";

const EXAMPLES: Record<string, unknown> = {
  calculate_excess_flow: { incidentId: "INC-0412" },
  get_evidence: { incidentId: "INC-0412" },
  calculate_water_balance: { facilityId: "SD-02", start: "2025-04-01", end: "2026-03-31" },
  get_facility_summary: { facilityId: "SS-04" },
  compare_periods: { facilityId: "SD-02", currentStart: "2026-12-01", currentEnd: "2026-12-15", previousStart: "2026-11-01", previousEnd: "2026-11-15" },
  draft_work_order: { incidentId: "INC-0412", equipment: "V-12", title: "Inspect V-12", priority: "P2" },
  get_meter_readings: { facilityId: "SD-02", meterId: "FM-07", from: "02:10", to: "02:20" },
  translate_operational_summary: { incidentId: "INC-0412", language: "ta" },
};
export function ToolConsole({ names }: { names: string[] }) {
  const { role, log } = useStore();
  const [name, setName] = useState("calculate_excess_flow");
  const [args, setArgs] = useState(JSON.stringify(EXAMPLES.calculate_excess_flow, null, 2));
  const [trace, setTrace] = useState<ToolTrace | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setErr(null);
    let parsed: unknown;
    try { parsed = JSON.parse(args || "{}"); } catch { setErr("Arguments are not valid JSON."); return; }
    const r = await fetch(`/api/tools/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ args: parsed, role }) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error?.message ?? "Failed"); return; }
    setTrace(j.trace);
    log({ kind: "tool", actor: "engineering console", summary: `${name} ${j.trace.ok ? "ok" : `blocked (${j.trace.error?.code})`}`, outcome: j.trace.ok ? "allowed" : "denied", detail: { args: parsed } });
  };
  return (
    <div className="stack">
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field">Tool<select value={name} onChange={(e) => { setName(e.target.value); setArgs(JSON.stringify(EXAMPLES[e.target.value] ?? {}, null, 2)); setTrace(null); }}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
        <button className="btn primary" onClick={run}>Call with current role</button>
      </div>
      <label className="field">Arguments (JSON). Try an invalid date or another facility.<textarea rows={5} value={args} onChange={(e) => setArgs(e.target.value)} className="mono" spellCheck={false} /></label>
      {err && <p className="small lvl-low" role="status">{err}</p>}
      {trace && <div><div className="row"><span className={`tag ${trace.ok ? "green" : "red"}`}>{trace.ok ? "ok" : trace.error?.code}</span><span className="small muted">{trace.durationMs} ms · {trace.datasets.join(", ")}</span></div>{trace.error && <p className="small lvl-low">{trace.error.message}</p>}<pre className="code">{JSON.stringify(trace.ok ? trace.output : trace.error, null, 2).slice(0, 6000)}</pre></div>}
    </div>
  );
}
