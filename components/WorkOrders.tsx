"use client";
import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/state/store";
import { facilityById, FACILITIES } from "@/lib/data/facilities";
import { inScope, ROLES } from "@/lib/tools/policy";
import type { WorkOrder } from "@/lib/data/types";

const NEXT: Record<WorkOrder["status"], WorkOrder["status"][]> = { Draft: ["Approved", "Rejected"], Approved: ["In progress"], "In progress": ["Completed"], Rejected: [], Completed: [] };

export function WorkOrders() {
  const { workOrders, role, act, ready } = useStore();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({ facilityId: "SD-02", equipment: "V-12", title: "", priority: "P2" as "P1" | "P2" | "P3" });
  if (!ready) return <div className="empty">Loading…</div>;
  const list = workOrders.filter((w) => inScope(role, w.facilityId));
  const decide = async (w: WorkOrder, to: WorkOrder["status"]) => {
    const r = await act({ type: "workorder.decide", workOrderId: w.id, facilityId: w.facilityId, from: w.status, to: to as "Approved" });
    setMsg({ ok: r.ok, text: r.message });
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await act({ type: "workorder.create", facilityId: form.facilityId, equipment: form.equipment, title: form.title, priority: form.priority, origin: "manual" });
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) setForm((f) => ({ ...f, title: "" }));
  };
  return (
    <div className="stack" style={{ gap: 16 }}>
      {msg && <div role="status" className={`callout ${msg.ok ? "" : "red"} small`}>{msg.ok ? "Allowed: " : "Blocked by server: "}{msg.text}</div>}
      <div className="card flush">
        <div className="table-wrap" tabIndex={0}><table>
          <thead><tr><th>Work order</th><th>Facility</th><th>Equipment</th><th>Priority</th><th>Origin</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{list.length === 0 ? <tr><td colSpan={7} className="muted">No work orders in your scope.</td></tr> : list.map((w) => (
            <tr key={w.id}>
              <td><span className="mono">{w.id}</span><div className="small">{w.title}</div>{w.incidentId && <Link className="small" href={`/incidents/${w.incidentId}`}>{w.incidentId}</Link>}</td>
              <td className="small">{facilityById(w.facilityId)?.shortName}</td>
              <td className="mono small">{w.equipment}</td>
              <td><span className={`tag ${w.priority === "P1" ? "red" : w.priority === "P2" ? "amber" : ""}`}>{w.priority}</span></td>
              <td className="small">{w.origin === "ai_draft" ? <span className="tag violet">assistant draft</span> : w.origin}</td>
              <td><span className={`tag ${w.status === "Completed" ? "green" : w.status === "Draft" ? "amber" : w.status === "Rejected" ? "red" : "teal"}`}>{w.status}</span></td>
              <td><div className="row" style={{ gap: 6 }}>{NEXT[w.status].map((s) => <button key={s} className={`btn sm ${s === "Rejected" ? "danger" : ""}`} onClick={() => decide(w, s)}>{s === "Approved" ? "Approve" : s === "Rejected" ? "Reject" : s === "In progress" ? "Start" : "Complete"}</button>)}</div></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      <form className="card" onSubmit={create}>
        <h3>Create a work order</h3>
        <p className="small muted" style={{ margin: "6px 0 12px" }}>Work orders are tasks for people. Nothing here operates equipment. Your role: {ROLES[role].label}.</p>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <label className="field">Facility<select value={form.facilityId} onChange={(e) => setForm({ ...form, facilityId: e.target.value })}>{FACILITIES.map((f) => <option key={f.id} value={f.id}>{f.shortName}</option>)}</select></label>
          <label className="field">Equipment<input type="text" value={form.equipment} onChange={(e) => setForm({ ...form, equipment: e.target.value.toUpperCase().slice(0, 12) })} required minLength={2} /></label>
          <label className="field" style={{ flex: 1, minWidth: 220 }}>Task<input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={5} maxLength={120} placeholder="e.g. Fit limit switch to V-12" /></label>
          <label className="field">Priority<select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as "P1" })}><option>P1</option><option>P2</option><option>P3</option></select></label>
          <button className="btn primary" type="submit">Create draft</button>
        </div>
      </form>
    </div>
  );
}
