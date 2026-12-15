"use client";
import { useState } from "react";
import { useStore, type AuditEntry } from "@/lib/state/store";
import { download } from "@/lib/export/formats";

const KINDS: (AuditEntry["kind"] | "all")[] = ["all", "action", "tool", "ask", "integration", "system"];
export function Audit() {
  const { audit, ready } = useStore();
  const [k, setK] = useState<(typeof KINDS)[number]>("all");
  const [open, setOpen] = useState<string | null>(null);
  if (!ready) return <div className="empty">Loading…</div>;
  const list = audit.filter((a) => k === "all" || a.kind === k);
  const counts = { allowed: audit.filter((a) => a.outcome === "allowed").length, denied: audit.filter((a) => a.outcome === "denied").length, tools: audit.filter((a) => a.kind === "tool").length };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="grid g3">
        <div className="card kpi"><div className="label">Allowed actions and calls</div><div className="value">{counts.allowed}</div></div>
        <div className="card kpi"><div className="label">Refused by policy</div><div className="value">{counts.denied}</div><div className="note">Role, scope, lifecycle or input screening</div></div>
        <div className="card kpi"><div className="label">Tool calls traced</div><div className="value">{counts.tools}</div></div>
      </div>
      <div className="row">
        <div className="tabs" role="tablist" aria-label="Filter" style={{ marginBottom: 0, flex: 1 }}>{KINDS.map((x) => <button key={x} role="tab" aria-selected={k === x} onClick={() => setK(x)}>{x}</button>)}</div>
        <button className="btn sm" onClick={() => download("the-water-decides-audit-log.json", JSON.stringify({ note: "Demo audit log from this browser. Synthetic data.", entries: audit }, null, 2), "application/json")}>Export JSON</button>
      </div>
      <div className="card flush"><div className="table-wrap" tabIndex={0}><table>
        <thead><tr><th>Time</th><th>Kind</th><th>Actor</th><th>What happened</th><th>Outcome</th></tr></thead>
        <tbody>{list.length === 0 ? <tr><td colSpan={5} className="muted">Nothing yet. Ask a question, approve a work order or run an integration.</td></tr> : list.map((a) => (
          <tr key={a.id}>
            <td className="mono small">{new Date(a.at).toLocaleTimeString("en-IN", { hour12: false })}</td>
            <td><span className="tag">{a.kind}</span></td>
            <td className="small">{a.actor}</td>
            <td className="small">{a.summary}{a.detail !== undefined && <><br /><button className="btn ghost sm" onClick={() => setOpen(open === a.id ? null : a.id)} aria-expanded={open === a.id}>{open === a.id ? "Hide" : "Details"}</button>{open === a.id && <pre className="code">{JSON.stringify(a.detail, null, 2)}</pre>}</>}</td>
            <td><span className={`tag ${a.outcome === "allowed" ? "green" : a.outcome === "denied" ? "red" : a.outcome === "error" ? "amber" : ""}`}>{a.outcome}</span></td>
          </tr>
        ))}</tbody>
      </table></div></div>
    </div>
  );
}
