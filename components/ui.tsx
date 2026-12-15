import type { ReactNode } from "react";
import type { Severity, IncidentStatus } from "@/lib/data/types";

export function PageHead({ eyebrow, title, lede, children }: { eyebrow: string; title: string; lede?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{lede && <p className="lede">{lede}</p>}</div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}
export function Kpi({ label, value, unit, note }: { label: string; value: string; unit?: string; note?: ReactNode }) {
  return <div className="card kpi"><div className="label">{label}</div><div className="value">{value}{unit && <small>{unit}</small>}</div>{note && <div className="note">{note}</div>}</div>;
}
const SEV: Record<Severity, string> = { critical: "red", high: "amber", medium: "violet", low: "" };
export const SevTag = ({ s }: { s: Severity }) => <span className={`tag ${SEV[s]}`}>{s}</span>;
const ST: Partial<Record<IncidentStatus, string>> = { Resolved: "green", Detected: "red", Assigned: "amber", "Verification Pending": "violet" };
export const StatusTag = ({ s }: { s: IncidentStatus }) => <span className={`tag ${ST[s] ?? "teal"}`}>{s}</span>;
export const nf = (x: number, dp = 0) => x.toLocaleString("en-IN", { maximumFractionDigits: dp, minimumFractionDigits: dp });
export const fmtT = (t: string) => { const d = new Date(t + ":00Z"); return `${d.getUTCDate()} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()]}, ${t.slice(11, 16)}`; };
