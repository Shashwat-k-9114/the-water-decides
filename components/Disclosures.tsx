"use client";
import { useState } from "react";
import { useStore } from "@/lib/state/store";
import { FACILITIES } from "@/lib/data/facilities";
import { disclosureDraft } from "@/lib/domain/calc";
import { inScope, ROLES } from "@/lib/tools/policy";
import { DisclosureExports } from "./Exports";
import { nf } from "./ui";

export function Disclosures() {
  const { role, reviewed, act, ready } = useStore();
  const visible = FACILITIES.filter((f) => inScope(role, f.id));
  const [fid, setFid] = useState("SD-02");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!ready) return <div className="empty">Loading…</div>;
  const id = visible.some((f) => f.id === fid) ? fid : visible[0]?.id;
  if (!id) return <div className="empty">No facilities in scope.</div>;
  const d = disclosureDraft(id);
  const isReviewed = reviewed.includes(id);
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row">
        <label className="field">Facility<select value={id} onChange={(e) => setFid(e.target.value)}>{visible.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <span className={`tag ${isReviewed ? "green" : "amber"}`}>{isReviewed ? "Marked reviewed (demo sign-off, not assurance)" : "Draft for review"}</span>
      </div>
      <div className="card flush">
        <div className="card-head" style={{ padding: "16px 18px 0" }}><h2>{d.facility} · {d.period.label}</h2><span className="small muted">{d.standards.join(" · ")}</span></div>
        <p className="small" style={{ padding: "0 18px" }}><b>Boundary.</b> {d.boundary}</p>
        <div className="table-wrap" tabIndex={0}><table>
          <caption>All values from seeded daily records. Each row shows where it came from.</caption>
          <thead><tr><th>Metric</th><th className="num">Value</th><th>Unit</th><th>Reference</th><th>Lineage and method</th></tr></thead>
          <tbody>{d.rows.map((r) => (
            <tr key={r.key}>
              <td>{r.label}</td>
              <td className="num">{r.value === null ? <span className="lvl-medium">Awaiting input</span> : nf(r.value, r.unit === "kL" ? 0 : 4)}</td>
              <td className="small">{r.unit}</td>
              <td className="small">{r.standard}</td>
              <td className="small muted">{r.lineage} · {r.method}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      <div className="grid g2">
        <div className="card">
          <h3>Still missing before this could be filed</h3>
          <ul className="small" style={{ paddingLeft: 18, marginTop: 8 }}>{d.missing.map((m) => <li key={m}>{m}</li>)}</ul>
          <p className="small muted">{d.status}</p>
        </div>
        <div className="card">
          <h3>Review and export</h3>
          <p className="small muted" style={{ margin: "6px 0 12px" }}>Only the Sustainability Officer role can mark a draft reviewed. Current role: {ROLES[role].label}.</p>
          <div className="row" style={{ marginBottom: 12 }}><button className="btn" disabled={isReviewed} onClick={async () => { const r = await act({ type: "disclosure.approve", facilityId: id }); setMsg({ ok: r.ok, text: r.message }); }}>Mark draft reviewed</button></div>
          {msg && <p role="status" className={`small ${msg.ok ? "lvl-high" : "lvl-low"}`}>{msg.ok ? "Allowed: " : "Blocked by server: "}{msg.text}</p>}
          <DisclosureExports facilityId={id} reviewed={isReviewed} />
        </div>
      </div>
    </div>
  );
}
