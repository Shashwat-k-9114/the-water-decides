// Deterministic calculation services. The AI never does arithmetic itself: it calls these.
import { FACILITIES, facilityById } from "../data/facilities";
import {
  CANONICAL, FY, INCIDENT_NIGHT, DATA_END, addDays, cipNight, dailyRecords, fm07Baseline, incidentNight, SEED_INCIDENTS, MAINTENANCE, dayRange,
} from "../data/generate";
import type { DailyRecord, MinutePoint } from "../data/types";

export const round = (x: number, dp = 0) => Math.round(x * 10 ** dp) / 10 ** dp;

export function recordsFor(facilityId: string | "all", start: string, end: string): DailyRecord[] {
  return dailyRecords().filter((r) => (facilityId === "all" || r.facilityId === facilityId) && r.date >= start && r.date <= end);
}

export interface Totals {
  withdrawal: number;
  withdrawalBySource: Record<string, number>; // keyed by source type
  discharge: number;
  consumption: number;
  recycled: number;
  production: number | null;
  days: number;
  completeness: number;
}

export function totals(facilityId: string | "all", start: string, end: string): Totals {
  const recs = recordsFor(facilityId, start, end);
  const bySource: Record<string, number> = {};
  let w = 0, d = 0, rc = 0, p = 0, comp = 0;
  for (const r of recs) {
    const f = facilityById(r.facilityId)!;
    for (const s of f.sources) bySource[s.type] = (bySource[s.type] ?? 0) + (r.withdrawalBySource[s.id] ?? 0);
    w += r.withdrawal; d += r.discharge; rc += r.recycled; p += r.production; comp += r.completeness;
  }
  return {
    withdrawal: w, withdrawalBySource: bySource, discharge: d, consumption: w - d, recycled: rc,
    production: facilityId === "all" ? null : p, // production units differ across facilities: never summed
    days: new Set(recs.map((r) => r.date)).size, completeness: recs.length ? round(comp / recs.length, 3) : 0,
  };
}

export function waterBalance(facilityId: string, start: string, end: string) {
  const f = facilityById(facilityId);
  if (!f) throw new Error("Unknown facility");
  const t = totals(facilityId, start, end);
  // FM-04-style check meter on combined inflow: synthetic reading 0.6% below the sum of source meters.
  const checkMeter = Math.round(t.withdrawal * 0.994);
  return {
    facilityId, period: { start, end },
    withdrawalBySource: f.sources.map((s) => ({ sourceId: s.id, type: s.type, name: s.name, meter: s.meterId, kl: recordsFor(facilityId, start, end).reduce((a, r) => a + (r.withdrawalBySource[s.id] ?? 0), 0) })),
    withdrawal: t.withdrawal, discharge: t.discharge, consumption: t.consumption, recycled: t.recycled,
    recycledShareOfWithdrawal: t.withdrawal ? round((t.recycled / t.withdrawal) * 100, 1) : null,
    checkMeterKl: checkMeter, reconciliationGapPct: round(((t.withdrawal - checkMeter) / t.withdrawal) * 100, 2),
    method: "Consumption = withdrawal − discharge (BRSR Core / GRI 303-5 approach). Recycled water is internal reuse and is not added to withdrawal.",
    completeness: t.completeness,
  };
}

export function intensity(facilityId: string, start: string, end: string) {
  const f = facilityById(facilityId);
  if (!f) throw new Error("Unknown facility");
  const t = totals(facilityId, start, end);
  const prod = t.production ?? 0;
  return {
    facilityId, unit: `kL per ${f.productionUnit === "t" ? "tonne" : f.productionUnit}`,
    productionLabel: f.productionLabel, production: prod, consumption: t.consumption, withdrawal: t.withdrawal,
    consumptionIntensity: prod ? round(t.consumption / prod, 4) : null,
    withdrawalIntensity: prod ? round(t.withdrawal / prod, 4) : null,
    note: "Physical intensity. Units differ by sector, so intensities are compared against each facility's own history, not across sectors.",
  };
}

export function comparePeriods(facilityId: string | "all", a: { start: string; end: string }, b: { start: string; end: string }) {
  const A = totals(facilityId, a.start, a.end), B = totals(facilityId, b.start, b.end);
  const pct = (x: number, y: number) => (y ? round(((x - y) / y) * 100, 1) : null);
  return {
    facilityId, current: { ...a, ...A }, previous: { ...b, ...B },
    change: { withdrawalPct: pct(A.withdrawal, B.withdrawal), consumptionPct: pct(A.consumption, B.consumption), dischargePct: pct(A.discharge, B.discharge) },
  };
}

// ---------- the canonical incident ----------
export interface ExcessRow { t: string; flow: number; baseline: number; excessKl: number }

export function excessFlow() {
  const B = fm07Baseline();
  const series = incidentNight();
  const startK = `${INCIDENT_NIGHT}T02:15`, endK = `${INCIDENT_NIGHT}T${CANONICAL.times.verified}`;
  const rows: ExcessRow[] = series
    .filter((p) => p.t >= startK && p.t <= endK)
    .map((p) => ({ t: p.t, flow: p.flow, baseline: B, excessKl: round(Math.max(0, p.flow - B) / 60, 4) }));
  const total = rows.reduce((a, r) => a + r.excessKl, 0);
  return {
    meterId: CANONICAL.meterId, baselineM3h: B, window: { start: startK, end: endK }, minutes: rows.length,
    excessKl: round(total, 2), excessKlRounded: Math.round(total), rows,
    method: CANONICAL.rules.excess, baselineMethod: CANONICAL.rules.baseline,
  };
}

/** Re-derives the incident chronology from telemetry by applying the stated rules. */
export function deriveChronology() {
  const B = fm07Baseline();
  const s = incidentNight();
  const cip = cipNight();
  const t = (p: MinutePoint) => p.t.slice(11);
  const cycleEnd = cip.find((p, i) => i > 0 && cip[i - 1].flow > 5 && p.flow < 1);
  const after = s.filter((p) => t(p) >= (cycleEnd ? t(cycleEnd) : "00:00"));
  const isHigh = (p: MinutePoint) => p.flow > 3 * B && p.flow > 6;
  let detectable: string | null = null, alert: string | null = null;
  for (let i = 1; i < after.length; i++) {
    if (!detectable && isHigh(after[i]) && isHigh(after[i - 1])) detectable = t(after[i]);
    if (detectable && !alert) {
      const startIdx = after.findIndex((p) => isHigh(p));
      if (i - startIdx >= 7 && after.slice(startIdx, i + 1).every(isHigh)) alert = t(after[i]);
    }
  }
  const correction = CANONICAL.times.correction; // operator-reported, not telemetry
  const post = s.filter((p) => t(p) > correction);
  let verified: string | null = null;
  for (let i = 2; i < post.length; i++) {
    if ([post[i - 2], post[i - 1], post[i]].every((p) => p.flow <= B * 1.15)) { verified = t(post[i]); break; }
  }
  return { cycleEnd: cycleEnd ? t(cycleEnd) : null, detectable, alert, correctionReported: correction, verified, baseline: B };
}

export function blendedTariff(facilityId: string) {
  const f = facilityById(facilityId)!;
  const tot = Object.values(f.fyTargets.withdrawalBySource).reduce((a, b) => a + b, 0);
  const cost = f.sources.reduce((a, s) => a + (f.fyTargets.withdrawalBySource[s.id] ?? 0) * s.tariffInrPerKl, 0);
  return round(cost / tot, 2);
}

export function estimateCost(facilityId: string, kl: number) {
  const tariff = blendedTariff(facilityId);
  return { facilityId, kl, tariffInrPerKl: tariff, costInr: Math.round(kl * tariff), basis: "Blended synthetic tariff from the FY 2025–26 source mix. Excludes treatment, energy and penalty costs." };
}

// ---------- evidence quality (rule-based, never model-reported) ----------
export const EVIDENCE_CRITERIA = {
  high: "Two or more independent telemetry sources agree, and data completeness for the window is at least 98%.",
  medium: "One telemetry source plus a corroborating human report or mapping, or telemetry with a known gap.",
  low: "A single unverified report, an estimate, or data completeness below 90%.",
};

export function assessCanonicalEvidence() {
  const missing = incidentNight().filter((p) => p.quality !== "good").length;
  const completeness = 1 - missing / incidentNight().length;
  const v12 = facilityById("SD-02")!.valves.find((v) => v.id === "V-12")!;
  return [
    { claim: "Timeline of the abnormal flow (02:14 to 02:44)", level: completeness >= 0.98 ? "high" : "medium", basis: `FM-07 and FM-06 minute telemetry agree with the CIP schedule; ${round(completeness * 100, 1)}% of minutes present.` },
    { claim: "Excess water of about 8 kL", level: "high", basis: "Integrated from FM-07 minute data against a 30-night computed baseline. FM-07 was verified within ±1.5% on 4 Nov 2026." },
    { claim: "Cause: V-12 left open", level: v12.telemetry ? "high" : "medium", basis: "Supported by the operator's report and the equipment map (V-12 sits downstream of FM-07). V-12 has no position sensor, so the cause is not confirmed by telemetry." },
    { claim: "Resolution", level: "high", basis: "FM-07 held within baseline + 15% for three consecutive minutes after the correction was reported." },
  ] as const;
}

// ---------- data quality ----------
export function dataQuality(facilityId?: string) {
  const fs = facilityId ? FACILITIES.filter((f) => f.id === facilityId) : FACILITIES;
  const last7 = { start: addDays(DATA_END, -6), end: DATA_END };
  return fs.map((f) => ({
    facilityId: f.id, facility: f.name,
    completenessLast7Days: totals(f.id, last7.start, last7.end).completeness,
    meters: f.meters.filter((m) => m.health !== "ok").map((m) => ({ id: m.id, name: m.name, health: m.health, calibratedOn: m.calibratedOn })),
    reliableMeters: f.meters.filter((m) => m.health === "ok").length, totalMeters: f.meters.length,
  }));
}

export function maintenanceFor(facilityId: string, equipment?: string) {
  return MAINTENANCE.filter((x) => x.facilityId === facilityId && (!equipment || x.equipment === equipment));
}

// ---------- disclosure draft ----------
export function disclosureDraft(facilityId: string) {
  const f = facilityById(facilityId);
  if (!f) throw new Error("Unknown facility");
  const wb = waterBalance(facilityId, FY.start, FY.end);
  const it = intensity(facilityId, FY.start, FY.end);
  const src = (type: string) => wb.withdrawalBySource.filter((s) => s.type === type).reduce((a, s) => a + s.kl, 0);
  const rows = [
    { key: "withdrawal_groundwater", label: "Water withdrawal: groundwater", value: src("groundwater"), unit: "kL", lineage: f.sources.filter((s) => s.type === "groundwater").map((s) => s.meterId).join(", ") || "none", method: "Sum of daily meter totals", standard: "BRSR P6 / GRI 303-3" },
    { key: "withdrawal_surface", label: "Water withdrawal: surface water", value: src("surface_water"), unit: "kL", lineage: f.sources.filter((s) => s.type === "surface_water").map((s) => s.meterId).join(", ") || "none", method: "Sum of daily meter totals", standard: "BRSR P6 / GRI 303-3" },
    { key: "withdrawal_third_party", label: "Water withdrawal: third-party water", value: src("third_party"), unit: "kL", lineage: f.sources.filter((s) => s.type === "third_party").map((s) => s.meterId).join(", ") || "none", method: "Sum of daily meter totals", standard: "BRSR P6 / GRI 303-3" },
    { key: "withdrawal_total", label: "Total water withdrawal", value: wb.withdrawal, unit: "kL", lineage: "Sum of the source rows", method: "Σ sources", standard: "BRSR P6 / GRI 303-3" },
    { key: "discharge", label: `Water discharge: ${f.discharge[0].name}`, value: wb.discharge, unit: "kL", lineage: f.discharge[0].meterIds.join(", "), method: f.discharge[0].treatment, standard: "BRSR Core / GRI 303-4" },
    { key: "consumption", label: "Water consumption", value: wb.consumption, unit: "kL", lineage: "withdrawal_total − discharge", method: "Input water − output water", standard: "BRSR Core / GRI 303-5" },
    { key: "production", label: `Production (${f.productionLabel})`, value: it.production, unit: f.productionUnit, lineage: "Production system (synthetic ERP feed)", method: "Business input, not a meter reading", standard: "Denominator" },
    { key: "intensity_physical", label: "Consumption intensity, physical", value: it.consumptionIntensity, unit: it.unit, lineage: "consumption ÷ production", method: "Physical intensity", standard: "BRSR Core (alongside PPP intensity)" },
    { key: "intensity_ppp", label: "Consumption intensity per ₹ of turnover, PPP-adjusted", value: null, unit: "kL per ₹ crore (PPP)", lineage: "Needs audited turnover and the PPP conversion factor", method: "Cannot be calculated: awaiting finance data", standard: "BRSR Core" },
    { key: "recycled", label: "Water recycled and reused", value: wb.recycled, unit: "kL", lineage: f.recycleMeterIds.join(", "), method: "Sum of daily meter totals", standard: "Operational metric (BRSR P6 narrative)" },
    { key: "recycled_share", label: "Recycled and reused, share of withdrawal", value: wb.recycledShareOfWithdrawal, unit: "%", lineage: "recycled ÷ withdrawal_total × 100", method: "Denominator: total withdrawal", standard: "Operational metric, not prescribed" },
  ].filter((r) => !(r.key.startsWith("withdrawal_") && r.key !== "withdrawal_total" && r.value === 0));
  const missing = [
    "Audited turnover and PPP conversion factor (for the BRSR Core intensity per rupee).",
    "Water-stress status of the withdrawal areas (for GRI 303-3 breakdown by stressed areas).",
    "Discharge quality parameters by level of treatment (BRSR Core asks for discharge by treatment level).",
    "Reviewer sign-off and assurance-provider evidence pack.",
  ];
  return {
    facilityId, facility: f.name, period: FY, boundary: f.boundary, rows, missing,
    status: "Illustrative draft for review. Synthetic data. Not a compliance determination and not assured.",
    standards: ["SEBI BRSR Core (Annexure I, July 2023)", "GRI 303: Water and Effluents 2018"],
  };
}

export function incidentById(id: string) {
  return SEED_INCIDENTS.find((i) => i.id === id);
}

export function portfolioKpis(start: string, end: string, facilityId: string | "all" = "all") {
  const t = totals(facilityId, start, end);
  const inc = SEED_INCIDENTS.filter((i) => (facilityId === "all" || i.facilityId === facilityId));
  const active = inc.filter((i) => i.status !== "Resolved").length;
  const resolved = inc.filter((i) => i.status === "Resolved").length;
  const ex = excessFlow();
  const includesIncident = (facilityId === "all" || facilityId === "SD-02");
  const loss = includesIncident ? ex.excessKl : 0;
  return {
    ...t, recycledSharePct: t.withdrawal ? round((t.recycled / t.withdrawal) * 100, 1) : 0,
    activeIncidents: active, resolvedIncidents: resolved,
    avoidableLossKl: loss, avoidableLossInr: includesIncident ? estimateCost("SD-02", loss).costInr : 0,
  };
}

export function monthly(facilityId: string | "all", start: string, end: string) {
  const months = new Map<string, { month: string; withdrawal: number; discharge: number; recycled: number; groundwater: number; third_party: number; surface_water: number }>();
  for (const r of recordsFor(facilityId, start, end)) {
    const k = r.date.slice(0, 7);
    const f = facilityById(r.facilityId)!;
    const m = months.get(k) ?? { month: k, withdrawal: 0, discharge: 0, recycled: 0, groundwater: 0, third_party: 0, surface_water: 0 };
    m.withdrawal += r.withdrawal; m.discharge += r.discharge; m.recycled += r.recycled;
    for (const s of f.sources) m[s.type] += r.withdrawalBySource[s.id] ?? 0;
    months.set(k, m);
  }
  return [...months.values()];
}

export function dailySeries(facilityId: string | "all", start: string, end: string) {
  return dayRange(start, end).map((d) => {
    const rs = recordsFor(facilityId, d, d);
    return { date: d, withdrawal: rs.reduce((a, r) => a + r.withdrawal, 0), consumption: rs.reduce((a, r) => a + r.withdrawal - r.discharge, 0) };
  });
}

/** Runs a synchronous calculation and rejects the result if it ran past its time budget.
 *  Synchronous JS cannot be pre-empted, so this is a post-hoc budget check; the HTTP layer adds a real timeout. */
export function calcSafe<T>(fn: () => T, budgetMs: number): T {
  const t0 = performance.now();
  const out = fn();
  if (performance.now() - t0 > budgetMs) {
    const e = new Error("timeout") as Error & { code?: string };
    throw Object.assign(e, { code: "timeout" });
  }
  return out;
}
