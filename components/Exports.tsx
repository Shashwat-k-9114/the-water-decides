"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { useStore } from "@/lib/state/store";

type Kind = "pdf" | "csv" | "xlsx" | "json" | "evidence" | "minutes";

export function useExporter() {
  const { log } = useStore();
  const [busy, setBusy] = useState<Kind | null>(null);
  const run = async (kind: Kind, facilityId: string, reviewed = false) => {
    setBusy(kind);
    try {
      const f = await import("@/lib/export/formats");
      const r = await import("@/lib/export/reports");
      const base = `the-water-decides-${facilityId.toLowerCase()}`;
      const pre = ["Synthetic data for fictional facilities. Independent demonstration, not an official FluxGen product.", "Illustrative draft: not a compliance determination, not assured."];
      if (kind === "pdf") f.download(`${base}-water-disclosure-fy2025-26.pdf`, r.disclosurePdf(facilityId, reviewed), "application/pdf");
      if (kind === "csv") f.download(`${base}-water-disclosure-fy2025-26.csv`, f.toCsv(r.disclosureRows(facilityId), pre), "text/csv;charset=utf-8");
      if (kind === "xlsx") f.download(`${base}-water-disclosure-fy2025-26.xlsx`, f.toXlsx([{ name: "Disclosure draft", rows: r.disclosureRows(facilityId) }, { name: "About", rows: [["Note"], ...pre.map((p) => [p])] }]) as BlobPart, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      if (kind === "json") f.download(`${base}-water-disclosure-fy2025-26.json`, r.disclosureJson(facilityId), "application/json");
      if (kind === "evidence") f.download("the-water-decides-inc-0412-evidence-summary.pdf", r.evidencePdf(), "application/pdf");
      if (kind === "minutes") f.download("the-water-decides-inc-0412-fm07-minutes.csv", f.toCsv(r.incidentMinuteRows(), pre), "text/csv;charset=utf-8");
      log({ kind: "system", actor: "visitor", summary: `Exported ${kind.toUpperCase()} for ${facilityId}.`, outcome: "info" });
    } catch (e) {
      log({ kind: "system", actor: "visitor", summary: `Export failed: ${e instanceof Error ? e.message : "error"}`, outcome: "error" });
    } finally { setBusy(null); }
  };
  return { busy, run };
}

export function IncidentExports() {
  const { busy, run } = useExporter();
  return (
    <div className="card">
      <h3>Take the evidence with you</h3>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={() => run("evidence", "SD-02")} disabled={!!busy}><Download aria-hidden />Evidence summary (PDF)</button>
        <button className="btn" onClick={() => run("minutes", "SD-02")} disabled={!!busy}><Download aria-hidden />Minute data (CSV)</button>
      </div>
    </div>
  );
}

export function DisclosureExports({ facilityId, reviewed }: { facilityId: string; reviewed: boolean }) {
  const { busy, run } = useExporter();
  return (
    <div className="row">
      {(["pdf", "xlsx", "csv", "json"] as const).map((k) => <button key={k} className="btn sm" onClick={() => run(k, facilityId, reviewed)} disabled={!!busy}><Download aria-hidden />{k.toUpperCase()}</button>)}
      <button className="btn sm" onClick={() => run("evidence", facilityId)} disabled={!!busy}><Download aria-hidden />INC-0412 evidence</button>
      {busy && <span className="small muted" role="status">Preparing {busy.toUpperCase()}…</span>}
    </div>
  );
}
