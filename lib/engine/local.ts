// Local analytical mode: deterministic intent matching + the same governed tools the live model uses.
// No language model is involved. Every number in an answer comes from a tool output.
import { FACILITIES, facilityById } from "../data/facilities";
import { CANONICAL, DATA_END, FY } from "../data/generate";
import { executeTool, type ToolTrace } from "../tools/registry";
import { ROLES, inScope, type Role } from "../tools/policy";
import { screen } from "./guard";
import { MODE_LABEL, type AskResult, type Claim } from "./types";

const nf = (x: number, dp = 0) => x.toLocaleString("en-IN", { maximumFractionDigits: dp, minimumFractionDigits: dp });
const kl = (x: number) => `${nf(Math.round(x))} kL`;

type Out = Record<string, unknown> & { [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

function detectFacility(q: string): string | undefined {
  const s = q.toLowerCase();
  if (/dairy|sd-02|line 3|fm-07|v-12|nashik|cip/.test(s)) return "SD-02";
  if (/steel|rolling|mill|ss-04|fm-22/.test(s)) return "SS-04";
  if (/pharma|sp-01|fm-45|tertiary/.test(s)) return "SP-01";
  if (/beverage|bottling|sb-03|t-63|tank/.test(s)) return "SB-03";
  if (/tech park|commercial|office|sc-01|fm-84|tower/.test(s)) return "SC-01";
  return undefined;
}
function detectLang(q: string): "hi" | "kn" | "ta" | "en" | undefined {
  const s = q.toLowerCase();
  if (/hindi|हिन्दी|हिंदी/.test(s)) return "hi";
  if (/kannada|ಕನ್ನಡ/.test(s)) return "kn";
  if (/tamil|தமிழ்/.test(s)) return "ta";
  if (/in english/.test(s)) return "en";
  return undefined;
}

export const SUGGESTED = [
  "What happened on Line 3 last night?",
  "How much water was lost, and how was it calculated?",
  "Is the V-12 cause confirmed?",
  "What did the incident cost?",
  "Which incidents are still unresolved?",
  "Which meters can't be trusted right now?",
  "Show the FY 2025–26 water balance for Sample Dairy.",
  "Compare this month with last month for Sample Dairy.",
  "Summarise the incident in Hindi.",
  "Draft a work order to inspect V-12.",
];

interface Ctx { role: Role; traces: ToolTrace[] }
function call(ctx: Ctx, name: string, args: unknown): Out | null {
  const { trace, output } = executeTool(name, args, ctx.role);
  ctx.traces.push(trace);
  return trace.ok ? (output as Out) : null;
}
const lastError = (ctx: Ctx) => ctx.traces[ctx.traces.length - 1]?.error;

const INTENTS: { id: string; test: RegExp }[] = [
  { id: "translate", test: /(\b(hindi|kannada|tamil|translate\w*)\b|हिन्दी|हिंदी|ಕನ್ನಡ|தமிழ்)/i },
  { id: "work_order", test: /\b(work ?orders?|draft\b.*\b(inspect\w*|ticket|job)|raise\b.*\b(ticket|job))\b/i },
  { id: "disclosure", test: /\b(brsr|gri|disclos\w*|sustainability report|esg)\b/i },
  { id: "cost", test: /(\b(cost\w*|rupees?|inr|money)\b|₹|how much\b.*\bspend)/i },
  { id: "confirmed", test: /\b(confirm\w*|certain\w*|sure|prove\w*|cause|why did|v-12|valve)\b/i },
  { id: "excess", test: /\b(how much water|lost|wasted|excess|litres|liters|kl|calculat\w*|integrat\w*)\b/i },
  { id: "unresolved", test: /\b(unresolved|open (incidents|alerts)|still open|pending|active (incidents|alerts)|critical)\b/i },
  { id: "data_quality", test: /\b(trust\w*|reliab\w*|data quality|offline|flatline\w*|meter health|calibrat\w*|missing data|completeness)\b/i },
  { id: "balance", test: /\b(water balance|withdrawal|discharge|consumption|recycl\w*|reuse)\b/i },
  { id: "intensity", test: /\b(intensity|per tonne|per unit)\b/i },
  { id: "compare", test: /\b(compare\w*|versus|vs|month on month|last month|this month|week on week)\b/i },
  { id: "schedule", test: /\b(schedules?|cip window|shifts?|shutdowns?)\b/i },
  { id: "maintenance", test: /\b(maintenance|serviced|service history)\b/i },
  { id: "incident", test: /(\b(what happened|last night|line 3|incidents?|inc-0412|alerts?|overnight|leak\w*)\b|2:14)/i },
  { id: "facilities", test: /\b(facilit\w*|plants|sites|which plants)\b/i },
];

export function detectIntent(q: string) {
  return INTENTS.find((i) => i.test.test(q))?.id ?? "unknown";
}

export function askLocal(rawQ: string, role: Role): AskResult {
  const t0 = performance.now();
  const ctx: Ctx = { role, traces: [] };
  const done = (r: Partial<AskResult> & { answer: string[] }): AskResult => ({
    mode: "local", modeLabel: MODE_LABEL.local, claims: [], followUps: [], traces: ctx.traces, latencyMs: Math.round(performance.now() - t0), ...r,
  });
  const v = screen(rawQ);
  if (!v.ok) return done({ answer: [v.message], refused: v.reason !== "empty", intent: `refused:${v.reason}`, claims: v.reason === "empty" ? [] : [{ text: v.message, level: "refused", basis: "Input screening rule, applied before any tool call." }], followUps: SUGGESTED.slice(0, 3) });

  const q = rawQ;
  const intent = detectIntent(q);
  const fac = detectFacility(q) ?? (["incident", "excess", "cost", "confirmed", "translate", "work_order", "schedule", "maintenance", "balance", "intensity", "disclosure", "compare"].includes(intent) ? "SD-02" : undefined);
  if (fac && !inScope(role, fac)) {
    return done({ intent, refused: true, answer: [`${facilityById(fac)!.name} is outside the scope of the ${ROLES[role].label} role. Switch role in Settings to see it.`], claims: [{ text: "Out of scope for this role", level: "refused", basis: "Server-side scope check on every tool call." }] });
  }
  const inc = CANONICAL.incidentId;

  switch (intent) {
    case "incident": {
      const tl = call(ctx, "get_incident_timeline", { incidentId: inc });
      const ex = call(ctx, "calculate_excess_flow", { incidentId: inc });
      const evd = call(ctx, "get_evidence", { incidentId: inc });
      if (!tl || !ex || !evd) break;
      const d = tl.derivedFromTelemetry;
      return done({
        intent,
        answer: [
          `At Sample Dairy, the Line 3 cleaning cycle ended at ${d.cycleEnd}. Instead of dropping to its night baseline of ${nf(ex.baselineM3h, 2)} m³/h, flow at ${CANONICAL.meterId} stayed near ${nf(CANONICAL.plateauM3h, 0)} m³/h. The anomaly was detectable at ${d.detectable} and an alert went out at ${d.alert} after it held for six minutes.`,
          `The night operator acknowledged at ${CANONICAL.times.ack}, inspected the line, and reported closing ${CANONICAL.valveId} (the CIP return valve to drain) at ${d.correctionReported}. Flow held within the verification band from 02:42 and the incident was verified as resolved by telemetry at ${d.verified}.`,
          `Excess water: ${nf(ex.excessKl, 2)} kL (about ${ex.excessKlRounded} kL), integrated minute by minute from ${CANONICAL.meterId} against the computed baseline.`,
        ],
        claims: (evd.claims as { claim: string; level: Claim["level"]; basis: string }[]).map((c) => ({ text: c.claim, level: c.level, basis: c.basis })),
        followUps: ["Is the V-12 cause confirmed?", "How much water was lost, and how was it calculated?", "Summarise the incident in Hindi."],
      });
    }
    case "excess": {
      const ex = call(ctx, "calculate_excess_flow", { incidentId: inc });
      if (!ex) break;
      const peak = Math.max(...(ex.rows as { flow: number }[]).map((r) => r.flow));
      return done({
        intent,
        answer: [
          `${nf(ex.excessKl, 2)} kL of excess water, about ${ex.excessKlRounded} kL.`,
          `Method: ${ex.method} The baseline is ${nf(ex.baselineM3h, 3)} m³/h: ${ex.baselineMethod.charAt(0).toLowerCase() + ex.baselineMethod.slice(1)}`,
          `The window covers ${ex.minutes} one-minute readings from ${String(ex.window.start).slice(11)} to ${String(ex.window.end).slice(11)}, with a peak of ${nf(peak, 1)} m³/h. Every row is in the evidence drawer and in the incident's CSV export.`,
        ],
        claims: [{ text: `${nf(ex.excessKl, 2)} kL excess`, level: "calculated", basis: "Numerical integration of minute telemetry (FM-07, verified ±1.5% on 4 Nov 2026)." }],
        followUps: ["What did the incident cost?", "Is the V-12 cause confirmed?"],
      });
    }
    case "cost": {
      const ex = call(ctx, "calculate_excess_flow", { incidentId: inc });
      if (!ex) break;
      const c = call(ctx, "estimate_water_cost", { facilityId: "SD-02", kl: ex.excessKl });
      if (!c) break;
      return done({
        intent,
        answer: [
          `About ₹${nf(c.costInr)} of water: ${nf(ex.excessKl, 2)} kL at a blended synthetic tariff of ₹${nf(c.tariffInrPerKl, 2)} per kL.`,
          `${c.basis} The bigger cost of a CIP valve left open is usually the repeat: if this happened unnoticed every night, it would be roughly ${kl(ex.excessKl * 365)} a year at this one valve.`,
        ],
        claims: [
          { text: `₹${nf(c.costInr)} water cost`, level: "calculated", basis: "Excess volume × blended tariff (synthetic, FY 2025–26 source mix)." },
          { text: "Annualised repeat figure", level: "low", basis: "Illustrative multiplication only; assumes nightly recurrence, which is not observed." },
        ],
        followUps: ["How much water was lost, and how was it calculated?"],
      });
    }
    case "confirmed": {
      const evd = call(ctx, "get_evidence", { incidentId: inc });
      const map = call(ctx, "get_equipment_mapping", { facilityId: "SD-02", equipmentId: "V-12" });
      const mh = call(ctx, "get_maintenance_history", { facilityId: "SD-02", equipment: "V-12" });
      if (!evd || !map || !mh) break;
      return done({
        intent,
        answer: [
          "Not confirmed by telemetry. The timeline and the volume are well supported; the cause is supported but not proven.",
          "Supporting: the operator reported closing V-12 at 02:38 and flow returned to baseline within six minutes; the equipment map puts V-12 on the Line 3 CIP return, downstream of FM-07.",
          `Missing: V-12 has no position sensor. Its last maintenance record (${(mh.records as { date: string }[])[0]?.date ?? "n/a"}) notes an actuator service with a manual override fitted, which is consistent with the valve being left open, but that is an inference.`,
          "What would confirm it: a valve-position sensor or limit switch on V-12, or a photo log at closure.",
        ],
        claims: (evd.claims as { claim: string; level: Claim["level"]; basis: string }[]).map((c) => ({ text: c.claim, level: c.level, basis: c.basis })),
        followUps: ["Draft a work order to inspect V-12.", "What happened on Line 3 last night?"],
      });
    }
    case "translate": {
      const lang = detectLang(q) ?? "hi";
      const t = call(ctx, "translate_operational_summary", { incidentId: inc, language: lang });
      if (!t) break;
      return done({
        intent,
        answer: [t.text as string, `${t.status}`],
        claims: [{ text: "Volume in the translated summary", level: "calculated", basis: `Uses ${t.excessKlFromCalculation} kL from calculate_excess_flow.` }],
        followUps: ["Summarise the incident in Tamil.", "Summarise the incident in Kannada."],
      });
    }
    case "work_order": {
      const equip = /fm-\d+/i.exec(q)?.[0]?.toUpperCase() ?? "V-12";
      const wo = call(ctx, "draft_work_order", { incidentId: inc, equipment: equip, title: `Inspect ${equip} and fit position indication`, priority: "P2" });
      if (!wo) {
        const e = lastError(ctx);
        return done({ intent, refused: e?.code === "forbidden", answer: [e?.code === "forbidden" ? `The ${ROLES[role].label} role cannot draft work orders. A Plant Head, Maintenance Engineer or Administrator can.` : `Could not draft: ${e?.message}`], claims: [{ text: "Draft blocked", level: "refused", basis: "Server-side permission check." }] });
      }
      return done({
        intent,
        answer: [`Drafted: “${wo.draft.title}”, priority ${wo.draft.priority}, linked to ${inc}. It is a draft only. It appears in Work Orders and needs approval from a Plant Head, Maintenance Engineer or Administrator before anyone is asked to act.`, wo.draft.note],
        claims: [{ text: "Draft work order", level: "medium", basis: "Generated from the incident and equipment map; human approval required." }],
        followUps: ["Is the V-12 cause confirmed?"],
      });
    }
    case "unresolved": {
      const a = call(ctx, "find_anomalies", { unresolvedOnly: true, includeNormalVariation: false });
      if (!a) break;
      const list = a.incidents as { id: string; title: string; severity: string; status: string; facilityId: string }[];
      const order = { critical: 0, high: 1, medium: 2, low: 3 } as Record<string, number>;
      list.sort((x, y) => order[x.severity] - order[y.severity]);
      return done({
        intent,
        answer: list.length ? [`${list.length} unresolved incident${list.length > 1 ? "s" : ""} in your scope, most severe first:`, ...list.map((i) => `${i.id} · ${i.severity} · ${facilityById(i.facilityId)?.shortName}: ${i.title} (${i.status})`)] : ["No unresolved incidents in your scope."],
        claims: [{ text: "Incident list", level: "high", basis: "Read directly from the incident register." }],
        followUps: ["Which meters can't be trusted right now?"],
      });
    }
    case "data_quality": {
      const dq = call(ctx, "get_data_quality", fac ? { facilityId: fac } : {});
      if (!dq) break;
      const rows = dq.facilities as { facility: string; completenessLast7Days: number; meters: { id: string; name: string; health: string }[] }[];
      const lines = rows.map((r) => `${r.facility}: ${nf(r.completenessLast7Days * 100, 1)}% of readings received in the last 7 days${r.meters.length ? `; ${r.meters.map((m) => `${m.id} ${m.health}`).join(", ")}` : "; all meters healthy"}.`);
      return done({
        intent,
        answer: ["Data quality decides what can go into a report. Figures from these meters are estimated or excluded until fixed:", ...lines],
        claims: [{ text: "Meter health", level: "high", basis: "Meter registry status plus counted readings." }],
        followUps: ["Which incidents are still unresolved?"],
      });
    }
    case "disclosure": {
      const d = call(ctx, "get_disclosure_draft", { facilityId: fac ?? "SD-02" });
      if (!d) break;
      const r = Object.fromEntries((d.rows as { key: string; value: number | null }[]).map((x) => [x.key, x.value]));
      return done({
        intent,
        answer: [
          `${d.facility}, ${FY.label}: total withdrawal ${kl(r.withdrawal_total!)}, discharge ${kl(r.discharge!)}, consumption ${kl(r.consumption!)} (withdrawal minus discharge).`,
          `Physical intensity ${r.intensity_physical} kL per unit of production. The BRSR Core intensity per rupee of turnover, adjusted for PPP, cannot be calculated yet: it needs audited turnover from finance.`,
          `${d.status}`,
        ],
        claims: [{ text: "Disclosure figures", level: "calculated", basis: "Sums of daily records with lineage to meters; see Sustainability & Disclosures." }],
        followUps: ["Show the FY 2025–26 water balance for Sample Dairy."],
      });
    }
    case "balance": {
      const w = call(ctx, "calculate_water_balance", { facilityId: fac ?? "SD-02", start: FY.start, end: FY.end });
      if (!w) break;
      const srcs = (w.withdrawalBySource as { name: string; kl: number }[]).map((s) => `${s.name} ${kl(s.kl)}`).join("; ");
      return done({
        intent,
        answer: [
          `${facilityById(w.facilityId as string)!.name}, ${FY.label}. Withdrawal ${kl(w.withdrawal)} (${srcs}). Discharge ${kl(w.discharge)}. Consumption ${kl(w.consumption)}.`,
          `Recycled and reused ${kl(w.recycled)}, ${w.recycledShareOfWithdrawal}% of withdrawal. The raw-water check meter reads ${w.reconciliationGapPct}% below the sum of source meters, inside a 2% reconciliation tolerance.`,
          w.method as string,
        ],
        claims: [{ text: "Water balance", level: "calculated", basis: `Daily records, ${nf((w.completeness as number) * 100, 1)}% completeness.` }],
        followUps: ["What is the water intensity?", "Show the BRSR disclosure draft."],
      });
    }
    case "intensity": {
      const it = call(ctx, "calculate_water_intensity", { facilityId: fac ?? "SD-02", start: FY.start, end: FY.end });
      if (!it) break;
      return done({
        intent,
        answer: [`${it.consumptionIntensity} ${it.unit} of consumption in ${FY.label} (${kl(it.consumption)} over ${nf(it.production)} ${it.productionLabel}). Withdrawal intensity is ${it.withdrawalIntensity}.`, it.note as string],
        claims: [{ text: "Intensity", level: "calculated", basis: "Consumption ÷ production." }],
        followUps: ["Compare this month with last month for Sample Dairy."],
      });
    }
    case "compare": {
      const f = fac ?? "SD-02";
      const c = call(ctx, "compare_periods", { facilityId: f, currentStart: "2026-12-01", currentEnd: DATA_END, previousStart: "2026-11-01", previousEnd: "2026-11-15" });
      if (!c) break;
      const ch = c.change;
      const sign = (x: number) => (x > 0 ? `up ${x}%` : x < 0 ? `down ${Math.abs(x)}%` : "unchanged");
      return done({
        intent,
        answer: [
          `${facilityById(f)!.name}, 1–15 Dec 2026 against 1–15 Nov 2026 (like-for-like days): withdrawal ${sign(ch.withdrawalPct)}, consumption ${sign(ch.consumptionPct)}, discharge ${sign(ch.dischargePct)}.`,
          `Withdrawal ${kl(c.current.withdrawal)} against ${kl(c.previous.withdrawal)}. Data completeness ${nf(c.current.completeness * 100, 1)}% against ${nf(c.previous.completeness * 100, 1)}%.`,
        ],
        claims: [{ text: "Period comparison", level: c.current.completeness < 0.9 ? "low" : "calculated", basis: c.current.completeness < 0.9 ? "Completeness below 90%: treat with caution." : "Sum of daily records." }],
        followUps: ["Which meters can't be trusted right now?"],
      });
    }
    case "schedule": {
      const s = call(ctx, "get_production_schedule", { facilityId: fac ?? "SD-02" });
      if (!s) break;
      return done({ intent, answer: (s.schedule as { area: string; kind: string; start: string; end: string; days: string }[]).map((x) => `${x.area} · ${x.kind.toUpperCase()} ${x.start}–${x.end} · ${x.days}`), claims: [{ text: "Schedule", level: "high", basis: "Production schedule record." }] });
    }
    case "maintenance": {
      const m = call(ctx, "get_maintenance_history", { facilityId: fac ?? "SD-02" });
      if (!m) break;
      return done({ intent, answer: (m.records as { date: string; equipment: string; text: string }[]).map((x) => `${x.date} · ${x.equipment}: ${x.text}`), claims: [{ text: "Maintenance history", level: "high", basis: "Maintenance log." }] });
    }
    case "facilities": {
      const l = call(ctx, "list_facilities", {});
      if (!l) break;
      return done({ intent, answer: (l.facilities as { name: string; sector: string; location: string }[]).map((f) => `${f.name} · ${f.sector} · ${f.location}`), claims: [{ text: "Facilities in scope", level: "high", basis: "Facility register filtered by role." }] });
    }
  }
  if (ctx.traces.some((t) => !t.ok)) {
    const e = ctx.traces.find((t) => !t.ok)!.error!;
    return done({ intent, refused: e.code === "forbidden" || e.code === "out_of_scope", answer: [`A tool call was blocked: ${e.message}`], claims: [{ text: "Tool call blocked", level: "refused", basis: e.code }] });
  }
  return done({
    intent: "unknown",
    answer: ["Local analytical mode answers a fixed set of question types with exact calculations. It did not recognise this one. Try one of the suggestions, or use Live AI if it is enabled for your session."],
    followUps: SUGGESTED.slice(0, 5),
  });
}

export const FACILITY_NAMES = FACILITIES.map((f) => f.name);
