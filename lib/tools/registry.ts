// Governed tool layer: typed inputs, typed outputs, scope checks, bounded execution, traces.
// MCP-compatible in shape (name, description, JSON-schema input), but this is NOT an MCP server.
import { z } from "zod";
import { FACILITIES, facilityById } from "../data/facilities";
import { CANONICAL, DATA_END, DATA_START, SCHEDULES, SEED_INCIDENTS, cipNight, incidentNight, FY } from "../data/generate";
import {
  assessCanonicalEvidence, calcSafe, comparePeriods, dataQuality, disclosureDraft, estimateCost, excessFlow, intensity, maintenanceFor, round, totals, waterBalance, EVIDENCE_CRITERIA, deriveChronology,
} from "../domain/calc";
import { MESSAGES, TRANSLATION_STATUS, type Lang } from "../i18n/messages";
import { PolicyError, can, inScope, type Permission, type Role } from "./policy";

const Date_ = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((d) => d >= DATA_START && d <= DATA_END, `Dates must be between ${DATA_START} and ${DATA_END}`);
const FacilityId = z.enum(FACILITIES.map((f) => f.id) as [string, ...string[]]);
const IncidentId = z.enum(SEED_INCIDENTS.map((i) => i.id) as [string, ...string[]]);
const Lang_ = z.enum(["en", "hi", "kn", "ta"]);

export interface ToolTrace {
  id: string;
  tool: string;
  args: unknown;
  ok: boolean;
  error?: { code: string; message: string };
  output?: unknown;
  durationMs: number;
  datasets: string[];
  units?: string;
  method?: string;
  evidence?: string;
  at: string;
}

interface ToolDef<I extends z.ZodType, O extends z.ZodType> {
  name: string;
  description: string;
  permission: Permission;
  input: I;
  output: O;
  datasets: string[];
  units?: string;
  method?: string;
  facilityOf?: (i: z.infer<I>) => string | undefined;
  run: (i: z.infer<I>, ctx: { role: Role }) => z.infer<O>;
}
const def = <I extends z.ZodType, O extends z.ZodType>(d: ToolDef<I, O>) => d;
const Any = z.record(z.string(), z.unknown());

export const TOOLS = [
  def({
    name: "list_facilities", description: "List facilities the current role may see, with sector and production unit.",
    permission: "read", input: z.object({}), output: z.object({ facilities: z.array(Any) }), datasets: ["facilities"],
    run: (_i, { role }) => ({ facilities: FACILITIES.filter((f) => inScope(role, f.id)).map((f) => ({ id: f.id, name: f.name, sector: f.sector, location: f.location, productionUnit: f.productionLabel })) }),
  }),
  def({
    name: "get_facility_summary", description: "Facility profile and FY 2025–26 water totals.",
    permission: "read", input: z.object({ facilityId: FacilityId }), output: Any, datasets: ["facilities", "daily_records"], units: "kL",
    facilityOf: (i) => i.facilityId,
    run: (i) => {
      const f = facilityById(i.facilityId)!;
      const t = totals(f.id, FY.start, FY.end);
      return { id: f.id, name: f.name, sector: f.sector, boundary: f.boundary, sources: f.sources.map((s) => s.name), meters: f.meters.length, period: FY.label, withdrawalKl: t.withdrawal, dischargeKl: t.discharge, consumptionKl: t.consumption, recycledKl: t.recycled, production: t.production, productionUnit: f.productionLabel };
    },
  }),
  def({
    name: "get_meter_readings", description: "Minute-level readings for FM-07 or FM-06 on the incident night (00:00–06:00, 16 Dec 2026). Other meters are available only as daily facility totals in this dataset.",
    permission: "read", input: z.object({ facilityId: FacilityId, meterId: z.string().max(12), from: z.string().regex(/^\d{2}:\d{2}$/).default("01:00"), to: z.string().regex(/^\d{2}:\d{2}$/).default("04:00") }),
    output: z.object({ meterId: z.string(), unit: z.literal("m3/h"), points: z.array(z.object({ t: z.string(), flow: z.number() })) }), datasets: ["minute_telemetry"], units: "m³/h",
    facilityOf: (i) => i.facilityId,
    run: (i) => {
      if (i.facilityId !== "SD-02" || !["FM-07", "FM-06"].includes(i.meterId)) throw new PolicyError("unsupported", "Minute data exists only for FM-07 and FM-06 at Sample Dairy on the incident night.");
      const s = i.meterId === "FM-07" ? incidentNight() : cipNight();
      return { meterId: i.meterId, unit: "m3/h" as const, points: s.filter((p) => p.t.slice(11) >= i.from && p.t.slice(11) <= i.to).map((p) => ({ t: p.t, flow: p.flow })) };
    },
  }),
  def({
    name: "get_meter_health", description: "Meters that are offline, flatlined or degraded, with calibration dates.",
    permission: "read", input: z.object({ facilityId: FacilityId.optional() }), output: z.object({ facilities: z.array(Any) }), datasets: ["meter_registry", "daily_records"],
    facilityOf: (i) => i.facilityId,
    run: (i, { role }) => ({ facilities: dataQuality(i.facilityId).filter((f) => inScope(role, f.facilityId)) }),
  }),
  def({
    name: "get_data_quality", description: "Reading completeness over the last 7 days and unreliable meters.",
    permission: "read", input: z.object({ facilityId: FacilityId.optional() }), output: z.object({ facilities: z.array(Any) }), datasets: ["daily_records", "meter_registry"],
    facilityOf: (i) => i.facilityId,
    run: (i, { role }) => ({ facilities: dataQuality(i.facilityId).filter((f) => inScope(role, f.facilityId)) }),
  }),
  def({
    name: "compare_periods", description: "Compare withdrawal, discharge and consumption between two date ranges for one facility or all in scope.",
    permission: "read", input: z.object({ facilityId: z.union([FacilityId, z.literal("all")]), currentStart: Date_, currentEnd: Date_, previousStart: Date_, previousEnd: Date_ }),
    output: Any, datasets: ["daily_records"], units: "kL, %", method: "Sum of daily totals; change = (current − previous) ÷ previous.",
    facilityOf: (i) => (i.facilityId === "all" ? undefined : i.facilityId),
    run: (i, { role }) => {
      if (i.facilityId === "all" && !FACILITIES.every((f) => inScope(role, f.id))) throw new PolicyError("out_of_scope", "Portfolio-wide comparison needs access to every facility.");
      return comparePeriods(i.facilityId, { start: i.currentStart, end: i.currentEnd }, { start: i.previousStart, end: i.previousEnd });
    },
  }),
  def({
    name: "calculate_water_balance", description: "Withdrawal by source, discharge, consumption and recycling for a facility and period.",
    permission: "read", input: z.object({ facilityId: FacilityId, start: Date_, end: Date_ }), output: Any, datasets: ["daily_records"], units: "kL", method: "Consumption = withdrawal − discharge.",
    facilityOf: (i) => i.facilityId, run: (i) => waterBalance(i.facilityId, i.start, i.end),
  }),
  def({
    name: "calculate_water_intensity", description: "Physical water intensity (consumption per unit of production).",
    permission: "read", input: z.object({ facilityId: FacilityId, start: Date_, end: Date_ }), output: Any, datasets: ["daily_records", "production"], units: "kL per production unit",
    facilityOf: (i) => i.facilityId, run: (i) => intensity(i.facilityId, i.start, i.end),
  }),
  def({
    name: "calculate_excess_flow", description: "Excess water during an incident, integrated minute by minute against the computed baseline.",
    permission: "read", input: z.object({ incidentId: IncidentId }), output: Any, datasets: ["minute_telemetry", "baseline_nights"], units: "kL",
    method: CANONICAL.rules.excess,
    facilityOf: (i) => SEED_INCIDENTS.find((x) => x.id === i.incidentId)?.facilityId,
    run: (i) => {
      if (i.incidentId !== CANONICAL.incidentId) throw new PolicyError("unsupported", "Minute telemetry for excess-flow integration exists only for INC-0412 in this dataset.");
      const e = excessFlow();
      return { ...e, rows: e.rows.map((r) => ({ ...r, flow: round(r.flow, 2) })) };
    },
  }),
  def({
    name: "find_anomalies", description: "List incidents, filtered by facility, severity or open status.",
    permission: "read", input: z.object({ facilityId: FacilityId.optional(), severity: z.enum(["critical", "high", "medium", "low"]).optional(), unresolvedOnly: z.boolean().default(false), includeNormalVariation: z.boolean().default(true) }),
    output: z.object({ incidents: z.array(Any) }), datasets: ["incidents"],
    facilityOf: (i) => i.facilityId,
    run: (i, { role }) => ({
      incidents: SEED_INCIDENTS.filter((x) => inScope(role, x.facilityId) && (!i.facilityId || x.facilityId === i.facilityId) && (!i.severity || x.severity === i.severity) && (!i.unresolvedOnly || x.status !== "Resolved") && (i.includeNormalVariation || x.isAnomaly))
        .map((x) => ({ id: x.id, facilityId: x.facilityId, title: x.title, severity: x.severity, status: x.status, isAnomaly: x.isAnomaly, detectedAt: x.detectedAt, verification: x.verification })),
    }),
  }),
  def({
    name: "get_incident_timeline", description: "Ordered events for an incident, labelled telemetry, system, operator or approval.",
    permission: "read", input: z.object({ incidentId: IncidentId }), output: Any, datasets: ["incidents"],
    facilityOf: (i) => SEED_INCIDENTS.find((x) => x.id === i.incidentId)?.facilityId,
    run: (i) => {
      const x = SEED_INCIDENTS.find((y) => y.id === i.incidentId)!;
      return { id: x.id, title: x.title, status: x.status, verification: x.verification, summary: x.summary, events: x.events, derivedFromTelemetry: x.id === CANONICAL.incidentId ? deriveChronology() : null };
    },
  }),
  def({
    name: "get_equipment_mapping", description: "Meters, valves and process areas, and whether a valve has position telemetry.",
    permission: "read", input: z.object({ facilityId: FacilityId, equipmentId: z.string().max(12).optional() }), output: Any, datasets: ["asset_registry"],
    facilityOf: (i) => i.facilityId,
    run: (i) => {
      const f = facilityById(i.facilityId)!;
      const areas = f.areas.filter((a) => !i.equipmentId || a.meterIds.includes(i.equipmentId) || a.valveIds.includes(i.equipmentId));
      return { facilityId: f.id, areas: areas.map((a) => ({ ...a, valves: f.valves.filter((v) => a.valveIds.includes(v.id)) })), meters: f.meters.filter((m) => !i.equipmentId || m.id === i.equipmentId) };
    },
  }),
  def({
    name: "get_production_schedule", description: "Scheduled cleaning cycles, production hours, shifts and shutdowns.",
    permission: "read", input: z.object({ facilityId: FacilityId }), output: z.object({ schedule: z.array(z.unknown()) }), datasets: ["schedules"],
    facilityOf: (i) => i.facilityId, run: (i) => ({ schedule: SCHEDULES.filter((s) => s.facilityId === i.facilityId) }),
  }),
  def({
    name: "get_maintenance_history", description: "Maintenance and calibration records for a facility or one piece of equipment.",
    permission: "read", input: z.object({ facilityId: FacilityId, equipment: z.string().max(12).optional() }), output: z.object({ records: z.array(z.unknown()) }), datasets: ["maintenance"],
    facilityOf: (i) => i.facilityId, run: (i) => ({ records: maintenanceFor(i.facilityId, i.equipment) }),
  }),
  def({
    name: "get_evidence", description: "Evidence for each claim about an incident, graded by documented criteria (not by the model).",
    permission: "read", input: z.object({ incidentId: IncidentId }), output: Any, datasets: ["minute_telemetry", "incidents", "asset_registry", "maintenance"],
    facilityOf: (i) => SEED_INCIDENTS.find((x) => x.id === i.incidentId)?.facilityId,
    run: (i) => {
      if (i.incidentId !== CANONICAL.incidentId) {
        const x = SEED_INCIDENTS.find((y) => y.id === i.incidentId)!;
        return { incidentId: x.id, claims: [{ claim: x.title, level: x.verification === "telemetry" ? "medium" : "low", basis: "Incident record only; minute telemetry not in this dataset." }], criteria: EVIDENCE_CRITERIA };
      }
      return { incidentId: i.incidentId, claims: assessCanonicalEvidence(), criteria: EVIDENCE_CRITERIA };
    },
  }),
  def({
    name: "estimate_water_cost", description: "Cost of a water volume at the facility's synthetic blended tariff.",
    permission: "read", input: z.object({ facilityId: FacilityId, kl: z.number().nonnegative().max(1e7) }), output: Any, datasets: ["tariffs"], units: "₹",
    facilityOf: (i) => i.facilityId, run: (i) => estimateCost(i.facilityId, i.kl),
  }),
  def({
    name: "get_disclosure_draft", description: "FY 2025–26 water disclosure draft with lineage and missing inputs. Draft for review; never a compliance claim.",
    permission: "read", input: z.object({ facilityId: FacilityId }), output: Any, datasets: ["daily_records", "production", "facilities"], units: "kL",
    facilityOf: (i) => i.facilityId, run: (i) => disclosureDraft(i.facilityId),
  }),
  def({
    name: "translate_operational_summary", description: "Incident summary in English, Hindi, Kannada or Tamil, from prepared translations.",
    permission: "read", input: z.object({ incidentId: IncidentId, language: Lang_ }), output: Any, datasets: ["prepared_translations"],
    facilityOf: (i) => SEED_INCIDENTS.find((x) => x.id === i.incidentId)?.facilityId,
    run: (i) => {
      if (i.incidentId !== CANONICAL.incidentId) throw new PolicyError("unsupported", "Prepared translations exist only for INC-0412. Other summaries need live AI translation.");
      return { incidentId: i.incidentId, language: i.language, text: MESSAGES.summary[i.language as Lang], status: TRANSLATION_STATUS, excessKlFromCalculation: excessFlow().excessKlRounded };
    },
  }),
  def({
    name: "draft_work_order", description: "Draft an inspection or maintenance work order. Creates a DRAFT only: a person with approval rights must approve it. Never operates equipment.",
    permission: "draft", input: z.object({ incidentId: IncidentId, equipment: z.string().min(2).max(12), title: z.string().min(5).max(120), priority: z.enum(["P1", "P2", "P3"]).default("P2") }),
    output: Any, datasets: ["incidents", "asset_registry"],
    facilityOf: (i) => SEED_INCIDENTS.find((x) => x.id === i.incidentId)?.facilityId,
    run: (i) => {
      const x = SEED_INCIDENTS.find((y) => y.id === i.incidentId)!;
      const f = facilityById(x.facilityId)!;
      const known = [...f.meters.map((m) => m.id), ...f.valves.map((v) => v.id), ...f.tanks.map((t) => t.id)];
      if (!known.includes(i.equipment)) throw new PolicyError("invalid_input", `Equipment ${i.equipment} is not registered at ${f.name}.`);
      return { draft: { facilityId: f.id, incidentId: x.id, equipment: i.equipment, title: i.title, priority: i.priority, status: "Draft", requiresApprovalFrom: ["plant_head", "maintenance", "admin"], note: "Inspection or maintenance task for people to carry out. The system does not operate valves or equipment." } };
    },
  }),
];

export type ToolName = (typeof TOOLS)[number]["name"];
export const toolByName = (n: string) => TOOLS.find((t) => t.name === n);

let traceSeq = 0;
const MAX_OUTPUT_CHARS = 24000;

/** The only way anything (local engine, live AI, UI) executes a tool. */
export function executeTool(name: string, rawArgs: unknown, role: Role): { trace: ToolTrace; output?: unknown } {
  const t0 = performance.now();
  const tool = toolByName(name);
  const base = { id: `tr-${Date.now().toString(36)}-${(traceSeq++).toString(36)}`, tool: name, args: rawArgs, datasets: tool?.datasets ?? [], units: tool?.units, method: tool?.method, at: new Date().toISOString() };
  const fail = (code: string, message: string) => ({ trace: { ...base, ok: false, error: { code, message }, durationMs: round(performance.now() - t0, 2) } as ToolTrace });
  if (!tool) return fail("not_found", `No tool named ${name}.`);
  if (!can(role, tool.permission)) return fail("forbidden", `Role cannot use ${name} (needs ${tool.permission}).`);
  const parsed = (tool.input as z.ZodType).safeParse(rawArgs ?? {});
  if (!parsed.success) return fail("invalid_input", parsed.error.issues.map((x) => `${x.path.join(".") || "input"}: ${x.message}`).join("; "));
  const args = parsed.data as never;
  const fid = tool.facilityOf?.(args);
  if (fid && !inScope(role, fid)) return fail("out_of_scope", `Facility ${fid} is outside this role's scope.`);
  try {
    const out = calcSafe(() => (tool.run as (a: never, c: { role: Role }) => unknown)(args, { role }), 3000);
    const checked = (tool.output as z.ZodType).safeParse(out);
    if (!checked.success) return fail("invalid_output", "Tool output failed its schema check and was withheld.");
    let output = checked.data;
    const s = JSON.stringify(output);
    if (s.length > MAX_OUTPUT_CHARS) output = { truncated: true, preview: s.slice(0, MAX_OUTPUT_CHARS) };
    return { trace: { ...base, args, ok: true, output, durationMs: round(performance.now() - t0, 2) }, output };
  } catch (e) {
    if (e instanceof PolicyError) return fail(e.code, e.message);
    return fail("error", "Tool failed. Details withheld.");
  }
}

/** JSON-schema descriptors for the LLM and the engineering page. */
export function toolSchemas() {
  return TOOLS.map((t) => ({
    type: "function" as const,
    function: { name: t.name, description: t.description, parameters: z.toJSONSchema(t.input as z.ZodType, { io: "input" }) as Record<string, unknown> },
    meta: { permission: t.permission, datasets: t.datasets, units: t.units ?? null, method: t.method ?? null },
  }));
}
