"use client";
import { useState } from "react";
import { useStore } from "@/lib/state/store";
import { ADAPTERS, type AdapterId } from "@/lib/domain/adapters";
import { can, ROLES } from "@/lib/tools/policy";

type Run = { adapter: AdapterId; idempotencyKey: string; outcome: string; attempts: { n: number; atMs: number; status: number | string; note: string }[]; mapping: { from: string; to: string; transform?: string }[]; payload: unknown; note: string };

export function Integrations() {
  const { role, delivered, markDelivered, log } = useStore();
  const [sel, setSel] = useState<AdapterId>("sap_pm");
  const [failure, setFailure] = useState<"none" | "transient" | "permanent" | "timeout">("none");
  const [run, setRun] = useState<Run | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/integrations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ adapter: sel, failure, deliveredKeys: delivered, role }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error?.message ?? "Failed"); setRun(null); log({ kind: "integration", actor: ROLES[role].label, summary: `Run ${sel} refused: ${j.error?.message}`, outcome: "denied" }); return; }
      setRun(j);
      if (j.outcome === "delivered") markDelivered(j.idempotencyKey);
      log({ kind: "integration", actor: ROLES[role].label, summary: `${sel}: ${j.outcome} after ${j.attempts.length} attempt(s), key ${j.idempotencyKey}`, outcome: j.outcome === "delivered" || j.outcome === "duplicate_skipped" ? "allowed" : "error", detail: j.attempts });
    } finally { setBusy(false); }
  };
  const a = ADAPTERS.find((x) => x.id === sel)!;
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid g3">
        {ADAPTERS.map((x) => (
          <button key={x.id} className="card" onClick={() => { setSel(x.id); setRun(null); }} aria-pressed={sel === x.id} style={{ textAlign: "left", cursor: "pointer", borderColor: sel === x.id ? "var(--teal)" : undefined, color: "var(--body)" }}>
            <div className="row" style={{ justifyContent: "space-between" }}><h3>{x.name}</h3><span className="tag">simulated</span></div>
            <div className="small" style={{ marginTop: 6 }}>{x.target}</div>
            <div className="small muted">Trigger: {x.trigger}</div>
          </button>
        ))}
      </div>
      <div className="card">
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div style={{ flex: 1, minWidth: 220 }}><h3>{a.name}</h3><p className="small muted" style={{ margin: 0 }}>Builds a real payload from the synthetic data and hands it to a mock transport. No external system is contacted.</p></div>
          <label className="field">Simulate
            <select value={failure} onChange={(e) => setFailure(e.target.value as "none")}>
              <option value="none">Healthy target</option><option value="transient">Two 503 errors, then success</option><option value="timeout">Target timing out</option><option value="permanent">Payload rejected (422)</option>
            </select>
          </label>
          <button className="btn primary" onClick={go} disabled={busy || !can(role, "run_integration")}>Run delivery</button>
        </div>
        {!can(role, "run_integration") && <p className="small lvl-medium" style={{ marginTop: 10 }}>Only the Enterprise Administrator role can run integrations. Switch role to try it; the server refuses otherwise.</p>}
        {err && <p role="status" className="small lvl-low" style={{ marginTop: 10 }}>{err}</p>}
      </div>
      {run && (
        <div className="grid g2">
          <div className="card">
            <h3>Delivery</h3>
            <p className="small" style={{ marginTop: 6 }}><span className={`tag ${run.outcome === "delivered" ? "green" : run.outcome === "duplicate_skipped" ? "teal" : "red"}`}>{run.outcome.replace(/_/g, " ")}</span> <span className="mono small">key {run.idempotencyKey}</span></p>
            <p className="small">{run.note}</p>
            {run.attempts.length > 0 && <table><thead><tr><th>#</th><th className="num">t (simulated)</th><th>Result</th><th>Note</th></tr></thead><tbody>{run.attempts.map((x) => <tr key={x.n}><td>{x.n}</td><td className="num">{(x.atMs / 1000).toFixed(0)} s</td><td className="mono">{x.status}</td><td className="small">{x.note}</td></tr>)}</tbody></table>}
            <p className="small muted" style={{ marginTop: 8 }}>Run it again with a healthy target: the same payload is skipped by its idempotency key instead of being posted twice.</p>
          </div>
          <div className="card">
            <h3>Field mapping</h3>
            <table style={{ marginTop: 6 }}><thead><tr><th>From</th><th>To</th><th>Transform</th></tr></thead><tbody>{run.mapping.map((m, k) => <tr key={k}><td className="mono small">{m.from}</td><td className="mono small">{m.to}</td><td className="small muted">{m.transform ?? "direct"}</td></tr>)}</tbody></table>
            <details style={{ marginTop: 10 }}><summary className="small">Payload</summary><pre className="code">{JSON.stringify(run.payload, null, 2)}</pre></details>
          </div>
        </div>
      )}
    </div>
  );
}
