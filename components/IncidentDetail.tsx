"use client";
import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/lib/state/store";
import { NEXT, LIFECYCLE } from "@/lib/domain/actions";
import { facilityById } from "@/lib/data/facilities";
import { inScope, ROLES } from "@/lib/tools/policy";
import { SevTag, StatusTag, fmtT } from "./ui";
import type { IncidentStatus } from "@/lib/data/types";

export function IncidentDetail({ id, children }: { id: string; children?: React.ReactNode }) {
  const { incidents, role, act, ready } = useStore();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState("");
  const i = incidents.find((x) => x.id === id);
  if (!ready) return <div className="empty">Loading…</div>;
  if (!i) return <div className="empty">Incident not found.</div>;
  if (!inScope(role, i.facilityId)) return <div className="callout red">This incident belongs to {facilityById(i.facilityId)?.name}, outside the {ROLES[role].label} scope. Switch demo role to view it.</div>;
  const step = LIFECYCLE.indexOf(i.status);
  const go = async (to: IncidentStatus) => {
    const r = await act({ type: "incident.transition", incidentId: i.id, facilityId: i.facilityId, from: i.status, to, verification: i.verification, note: note || undefined });
    setMsg({ ok: r.ok, text: r.message }); setNote("");
  };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row"><SevTag s={i.severity} /><StatusTag s={i.status} /><span className="tag">{facilityById(i.facilityId)?.name}</span><span className="tag">Verification: {i.verification.replace("_", " ")}</span>{!i.isAnomaly && <span className="tag green">Normal operational variation</span>}</div>
      <p style={{ maxWidth: "75ch" }}>{i.summary}</p>
      <div className="card">
        <h3>Lifecycle</h3>
        <ol className="row small" style={{ listStyle: "none", padding: 0, margin: "10px 0 12px", gap: 6 }} aria-label="Lifecycle progress">
          {LIFECYCLE.map((s, k) => <li key={s} className={`tag ${k < step ? "green" : k === step ? "teal" : ""}`} aria-current={k === step ? "step" : undefined}>{k + 1}. {s}</li>)}
        </ol>
        {NEXT[i.status].length > 0 ? (
          <div className="row">
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the audit trail" aria-label="Note" maxLength={280} style={{ flex: 1, minWidth: 200 }} />
            {NEXT[i.status].map((s) => <button key={s} className="btn" onClick={() => go(s)}>Move to {s}</button>)}
          </div>
        ) : <p className="small muted">Resolved. No further steps.</p>}
        {msg && <p role="status" className={`small ${msg.ok ? "lvl-high" : "lvl-low"}`} style={{ marginTop: 10 }}>{msg.ok ? "Allowed: " : "Blocked by server: "}{msg.text}</p>}
        <p className="small muted" style={{ marginTop: 8 }}>The server checks role, scope and the allowed next step for every change. Try skipping verification, or switch to the Auditor role, to see it refuse.</p>
      </div>
      {children}
      <div className="card">
        <h3>Event record</h3>
        <ol className="timeline" style={{ marginTop: 10 }}>
          {i.events.map((e, k) => <li key={k} data-kind={e.kind}><span className="t">{e.t.slice(11, 16)}</span><span className="node"><span /></span><div><b style={{ color: "var(--txt)", fontWeight: 500 }}>{e.status ?? e.kind}</b> <span className="small muted">· {e.actor} · {fmtT(e.t)} · {e.kind}</span><div className="small">{e.text}</div></div></li>)}
        </ol>
      </div>
      <div className="row"><Link className="btn" href="/work-orders">Work orders</Link><Link className="btn" href="/comms">Operator messages</Link></div>
    </div>
  );
}
