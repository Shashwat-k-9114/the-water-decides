"use client";
import Link from "next/link";
import { useStore } from "@/lib/state/store";
import { facilityById } from "@/lib/data/facilities";
import { inScope } from "@/lib/tools/policy";
import { SevTag, StatusTag, fmtT } from "./ui";

const ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;
export function IncidentList({ limit, facilityId, openOnly }: { limit?: number; facilityId?: string; openOnly?: boolean }) {
  const { incidents, role, ready } = useStore();
  const list = incidents
    .filter((i) => inScope(role, i.facilityId) && (!facilityId || i.facilityId === facilityId) && (!openOnly || i.status !== "Resolved"))
    .sort((a, b) => (a.status === "Resolved" ? 1 : 0) - (b.status === "Resolved" ? 1 : 0) || ORDER[a.severity] - ORDER[b.severity] || b.detectedAt.localeCompare(a.detectedAt))
    .slice(0, limit);
  if (!ready) return <div className="empty">Loading incidents…</div>;
  if (!list.length) return <div className="empty">No incidents in this view for your role.</div>;
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <thead><tr><th>Incident</th><th>Facility</th><th>Severity</th><th>Status</th><th>Detected</th></tr></thead>
        <tbody>
          {list.map((i) => (
            <tr key={i.id}>
              <td><Link href={`/incidents/${i.id}`}><span className="mono">{i.id}</span></Link><div className="small">{i.title}{!i.isAnomaly && <span className="tag" style={{ marginLeft: 6 }}>normal variation</span>}</div></td>
              <td className="small">{facilityById(i.facilityId)?.shortName}</td>
              <td><SevTag s={i.severity} /></td>
              <td><StatusTag s={i.status} /></td>
              <td className="small mono">{fmtT(i.detectedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
