// Report builders for the downloadable exports. Every figure comes from lib/domain/calc.
import { jsPDF } from "jspdf";
import { disclosureDraft, excessFlow, assessCanonicalEvidence, EVIDENCE_CRITERIA, deriveChronology } from "../domain/calc";
import { SEED_INCIDENTS, CANONICAL, SEED } from "../data/generate";
import type { Cell } from "./formats";

const DISCLAIMER = "Synthetic data for fictional facilities. Independent demonstration, not an official FluxGen product. Illustrative draft: not a compliance determination, not assured.";
const latin = (s: string) => s.replace(/−/g, "-").replace(/₹/g, "INR ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/±/g, "+/-").replace(/[^\x00-\xFF–—]/g, "");

export function disclosureRows(facilityId: string): Cell[][] {
  const d = disclosureDraft(facilityId);
  return [["Metric", "Value", "Unit", "Standard reference", "Method", "Lineage"], ...d.rows.map((r) => [r.label, r.value, r.unit, r.standard, r.method, r.lineage] as Cell[])];
}

export function disclosureJson(facilityId: string) {
  const d = disclosureDraft(facilityId);
  return JSON.stringify({ disclaimer: DISCLAIMER, generatedFrom: { seed: SEED }, ...d }, null, 2);
}

export function incidentMinuteRows(): Cell[][] {
  const ex = excessFlow();
  return [["Minute (IST)", "FM-07 flow (m3/h)", "Baseline (m3/h)", "Excess this minute (kL)"], ...ex.rows.map((r) => [r.t, Number(r.flow.toFixed(3)), r.baseline, r.excessKl] as Cell[]), ["Total", null, null, ex.excessKl]];
}

function header(doc: jsPDF, title: string, sub: string) {
  doc.setFillColor(8, 18, 23); doc.rect(0, 0, 210, 30, "F");
  doc.setTextColor(111, 209, 203); doc.setFont("helvetica", "bold"); doc.setFontSize(9);
  doc.text("THE WATER DECIDES  ·  INTERACTIVE INTELLIGENCE LAB", 14, 11);
  doc.setTextColor(238, 244, 243); doc.setFontSize(16); doc.text(latin(title), 14, 20);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(207, 219, 220); doc.text(latin(sub), 14, 26);
  doc.setTextColor(20, 30, 35);
}
function footer(doc: jsPDF) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(90, 100, 105);
    doc.text(doc.splitTextToSize(latin(DISCLAIMER), 182), 14, 286);
    doc.text(`${i} / ${n}`, 196, 292, { align: "right" });
  }
}
function para(doc: jsPDF, text: string, y: number, size = 10) {
  doc.setFontSize(size); doc.setFont("helvetica", "normal");
  const lines = doc.splitTextToSize(latin(text), 182);
  if (y + lines.length * size * 0.45 > 278) { doc.addPage(); y = 18; }
  doc.text(lines, 14, y);
  return y + lines.length * size * 0.45 + 3;
}
function table(doc: jsPDF, rows: Cell[][], widths: number[], y: number) {
  doc.setFontSize(8.5);
  rows.forEach((r, ri) => {
    const cells = r.map((c, ci) => doc.splitTextToSize(latin(c === null ? "Not available" : typeof c === "number" ? c.toLocaleString("en-IN") : c), widths[ci] - 2));
    const h = Math.max(...cells.map((c) => c.length)) * 3.8 + 2;
    if (y + h > 278) { doc.addPage(); y = 18; }
    if (ri === 0) { doc.setFillColor(230, 238, 238); doc.rect(14, y - 3.5, 182, h, "F"); doc.setFont("helvetica", "bold"); } else doc.setFont("helvetica", "normal");
    let x = 14;
    cells.forEach((c, ci) => { doc.text(c, x + 1, y); x += widths[ci]; });
    doc.setDrawColor(210, 220, 220); doc.line(14, y + h - 3.5, 196, y + h - 3.5);
    y += h;
  });
  return y + 3;
}

export function disclosurePdf(facilityId: string, reviewed: boolean): ArrayBuffer {
  const d = disclosureDraft(facilityId);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: `Water disclosure draft: ${d.facility}`, subject: DISCLAIMER, creator: "The Water Decides" });
  header(doc, `Water disclosure draft · ${d.facility}`, `${d.period.label} (${d.period.start} to ${d.period.end}) · ${reviewed ? "Marked reviewed in demo (not assurance)" : "Draft for review"}`);
  let y = 40;
  y = para(doc, `Boundary: ${d.boundary}`, y);
  y = para(doc, `Frameworks referenced: ${d.standards.join("; ")}. ${d.status}`, y);
  y = table(doc, [["Metric", "Value", "Unit", "Reference", "Lineage"], ...d.rows.map((r) => [r.label, r.value, r.unit, r.standard, r.lineage])], [58, 26, 24, 38, 36], y + 2);
  doc.setFont("helvetica", "bold"); y = para(doc, "Inputs still missing", y + 2); doc.setFont("helvetica", "normal");
  d.missing.forEach((m) => { y = para(doc, `•  ${m}`, y, 9.5); });
  footer(doc);
  return doc.output("arraybuffer");
}

export function evidencePdf(): ArrayBuffer {
  const inc = SEED_INCIDENTS.find((i) => i.id === CANONICAL.incidentId)!;
  const ex = excessFlow();
  const ch = deriveChronology();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: `Evidence summary: ${inc.id}`, subject: DISCLAIMER, creator: "The Water Decides" });
  header(doc, `Evidence summary · ${inc.id}`, `${inc.title} · Sample Dairy, Unit 2 · night of 16 Dec 2026 (IST)`);
  let y = 40;
  y = para(doc, inc.summary, y);
  doc.setFont("helvetica", "bold"); y = para(doc, "Chronology re-derived from telemetry", y); doc.setFont("helvetica", "normal");
  y = table(doc, [["Event", "Time (IST)", "Source"], ["CIP cycle ends (FM-06)", ch.cycleEnd, "Telemetry"], ["Anomaly detectable", ch.detectable, "Rule: " + CANONICAL.rules.detection], ["Alert sent", ch.alert, "Rule: " + CANONICAL.rules.alert], ["Acknowledged", CANONICAL.times.ack, "Operator"], ["V-12 closure reported", ch.correctionReported, "Operator report (no valve sensor)"], ["Resolution verified", ch.verified, "Rule: " + CANONICAL.rules.verification]], [52, 24, 106], y);
  doc.setFont("helvetica", "bold"); y = para(doc, `Excess water: ${ex.excessKl} kL`, y); doc.setFont("helvetica", "normal");
  y = para(doc, `${ex.method} Baseline ${ex.baselineM3h} m3/h: ${ex.baselineMethod}`, y, 9.5);
  doc.setFont("helvetica", "bold"); y = para(doc, "Evidence assessment (documented criteria, not model self-report)", y); doc.setFont("helvetica", "normal");
  y = table(doc, [["Claim", "Level", "Basis"], ...assessCanonicalEvidence().map((c) => [c.claim, c.level.toUpperCase(), c.basis] as Cell[])], [52, 20, 110], y);
  para(doc, `Criteria. High: ${EVIDENCE_CRITERIA.high} Medium: ${EVIDENCE_CRITERIA.medium} Low: ${EVIDENCE_CRITERIA.low}`, y, 8.5);
  doc.addPage();
  header(doc, "Minute data used in the calculation", `FM-07, ${ex.window.start.slice(11)}–${ex.window.end.slice(11)} IST, ${ex.minutes} readings`);
  table(doc, incidentMinuteRows(), [60, 40, 40, 42], 40);
  footer(doc);
  return doc.output("arraybuffer");
}
