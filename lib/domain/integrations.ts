// Simulated enterprise adapters. Each builds a real payload from the synthetic data and "delivers" it
// through a mock transport. Nothing leaves the server: there are no outbound network calls here.
import { z } from "zod";
import { SEED_INCIDENTS, SEED_WORK_ORDERS, FY } from "../data/generate";
import { disclosureDraft, dailySeries, excessFlow } from "./calc";

import { ADAPTERS, type AdapterId } from "./adapters";
export { ADAPTERS, type AdapterId };

export const RunSchema = z.object({
  adapter: z.enum(ADAPTERS.map((a) => a.id) as [AdapterId, ...AdapterId[]]),
  failure: z.enum(["none", "transient", "permanent", "timeout"]).default("none"),
  deliveredKeys: z.array(z.string().max(40)).max(200).default([]),
});

function fnv(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
const canonical = (o: unknown): string => (Array.isArray(o) ? `[${o.map(canonical).join(",")}]` : o && typeof o === "object" ? `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical((o as Record<string, unknown>)[k])}`).join(",")}}` : JSON.stringify(o));

export interface Mapping { from: string; to: string; transform?: string }

export function buildPayload(id: AdapterId): { mapping: Mapping[]; payload: unknown } {
  const inc = SEED_INCIDENTS[0];
  const wo = SEED_WORK_ORDERS[0];
  const ex = excessFlow();
  switch (id) {
    case "sap_pm":
      return {
        mapping: [{ from: "workOrder.id", to: "QMNUM (external ref)" }, { from: "workOrder.equipment", to: "EQUNR", transform: "Asset registry lookup" }, { from: "workOrder.title", to: "QMTXT", transform: "Truncate to 40 chars" }, { from: "workOrder.priority", to: "PRIOK", transform: "P1→1, P2→2, P3→3" }, { from: "facility.id", to: "IWERK (planning plant)", transform: "Plant code map" }],
        payload: { QMART: "M2", QMNUM_EXT: wo.id, EQUNR: `EQ-${wo.equipment}`, QMTXT: wo.title.slice(0, 40), PRIOK: wo.priority.slice(1), IWERK: "SP01", STRMN: wo.createdAt.slice(0, 10) },
      };
    case "salesforce":
      return {
        mapping: [{ from: "incident.id", to: "Case.External_Id__c" }, { from: "incident.title", to: "Case.Subject" }, { from: "incident.severity", to: "Case.Priority", transform: "critical/high→High" }, { from: "incident.summary", to: "Case.Description" }, { from: "calculate_excess_flow.excessKl", to: "Case.Water_Loss_kL__c" }],
        payload: { External_Id__c: inc.id, Subject: inc.title, Priority: "High", Status: "Closed", Origin: "Water monitoring", Description: inc.summary, Water_Loss_kL__c: ex.excessKl },
      };
    case "powerbi":
      return {
        mapping: [{ from: "dailyRecord.date", to: "rows[].Date" }, { from: "dailyRecord.withdrawal", to: "rows[].WithdrawalKL" }, { from: "withdrawal − discharge", to: "rows[].ConsumptionKL" }],
        payload: { rows: dailySeries("SD-02", "2026-12-09", "2026-12-15").map((d) => ({ Facility: "SD-02", Date: d.date, WithdrawalKL: d.withdrawal, ConsumptionKL: d.consumption })) },
      };
    case "cmms":
      return {
        mapping: [{ from: "workOrder.*", to: "workOrder.*", transform: "1:1 with status vocabulary map" }],
        payload: { externalId: wo.id, site: wo.facilityId, asset: wo.equipment, summary: wo.title, priority: wo.priority, state: "APPROVED", requestedBy: "system", linkedEvent: wo.incidentId },
      };
    case "sustainability": {
      const d = disclosureDraft("SD-02");
      return {
        mapping: [{ from: "disclosure.rows[].key", to: "metric_code" }, { from: "rows[].value", to: "value" }, { from: "rows[].unit", to: "unit" }, { from: "rows[].lineage", to: "evidence_reference" }],
        payload: { entity: "SD-02", period: FY.label, metrics: d.rows.map((r) => ({ metric_code: r.key, value: r.value, unit: r.unit, evidence_reference: r.lineage, status: r.value === null ? "missing_input" : "draft" })) },
      };
    }
    case "rest":
      return {
        mapping: [{ from: "incident.events[last]", to: "event" }, { from: "HMAC(body)", to: "X-Signature header", transform: "Simulated signature" }],
        payload: { type: "incident.resolved", incidentId: inc.id, facilityId: inc.facilityId, at: inc.resolvedAt, verification: inc.verification, excessKl: ex.excessKl },
      };
  }
}

export interface Attempt { n: number; atMs: number; status: number | "timeout"; note: string }

/** Simulated delivery with idempotency and exponential backoff (1 s, 2 s, 4 s; capped at 4 attempts). Time is simulated, not slept. */
export function runIntegration(input: z.infer<typeof RunSchema>) {
  const { mapping, payload } = buildPayload(input.adapter);
  const key = `${input.adapter}-${fnv(canonical(payload))}`;
  if (input.deliveredKeys.includes(key)) {
    return { adapter: input.adapter, idempotencyKey: key, outcome: "duplicate_skipped" as const, attempts: [] as Attempt[], mapping, payload, note: "Same payload already delivered: skipped by idempotency key." };
  }
  const attempts: Attempt[] = [];
  let t = 0;
  const backoff = [0, 1000, 2000, 4000];
  for (let n = 1; n <= 4; n++) {
    t += backoff[n - 1];
    if (input.failure === "permanent") {
      attempts.push({ n, atMs: t, status: 422, note: "Target rejected the payload (validation). Not retried: retrying cannot fix a bad payload." });
      return { adapter: input.adapter, idempotencyKey: key, outcome: "failed_permanent" as const, attempts, mapping, payload, note: "Sent to the dead-letter queue for a person to review." };
    }
    if (input.failure === "timeout" && n <= 4) {
      attempts.push({ n, atMs: t, status: "timeout", note: "No response within 10 s." });
      if (n === 4) return { adapter: input.adapter, idempotencyKey: key, outcome: "failed_retries_exhausted" as const, attempts, mapping, payload, note: "Four attempts timed out. Queued for later; the same idempotency key prevents a double post." };
      continue;
    }
    if (input.failure === "transient" && n <= 2) {
      attempts.push({ n, atMs: t, status: 503, note: "Target temporarily unavailable. Retrying with backoff." });
      continue;
    }
    attempts.push({ n, atMs: t, status: 201, note: "Accepted by mock transport." });
    return { adapter: input.adapter, idempotencyKey: key, outcome: "delivered" as const, attempts, mapping, payload, note: "Delivered to the mock transport. No external system was contacted." };
  }
  return { adapter: input.adapter, idempotencyKey: key, outcome: "failed_retries_exhausted" as const, attempts, mapping, payload, note: "" };
}
