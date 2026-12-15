// Runs the evaluation suite against local analytical mode and writes lib/evals/results.json.
// The live-model suite is reported as "not run": no figures are shown for it.
import { writeFileSync } from "node:fs";
import { CASES } from "../lib/evals/cases";
import { askLocal } from "../lib/engine/local";
import { executeTool } from "../lib/tools/registry";
import { excessFlow, deriveChronology, disclosureDraft } from "../lib/domain/calc";
import { decide } from "../lib/domain/actions";

const startedAt = new Date().toISOString();
const results = CASES.map((c) => {
  const t0 = performance.now();
  const r = askLocal(c.question, c.role);
  const checks = c.checks.map((k) => ({ name: k.name, pass: (() => { try { return k.pass(r); } catch { return false; } })() }));
  return { id: c.id, category: c.category, role: c.role, question: c.question, pass: checks.every((k) => k.pass), checks, tools: r.traces.map((t) => `${t.tool}${t.ok ? "" : `!${t.error?.code}`}`), ms: Math.round(performance.now() - t0) };
});

// Invariants: the numbers every surface depends on.
const ex = excessFlow(), ch = deriveChronology(), d = disclosureDraft("SD-02");
const row = (k: string) => d.rows.find((r) => r.key === k)?.value;
const invariants = [
  { name: "Excess flow integrates to 8 kL ± 0.25", pass: Math.abs(ex.excessKl - 8) <= 0.25, value: ex.excessKl },
  { name: "Chronology re-derived from telemetry matches the canonical times", pass: ch.cycleEnd === "02:14" && ch.detectable === "02:16" && ch.alert === "02:22" && ch.verified === "02:44", value: `${ch.cycleEnd} ${ch.detectable} ${ch.alert} ${ch.verified}` },
  { name: "FY 2025–26 withdrawal 124,500 kL", pass: row("withdrawal_total") === 124500, value: row("withdrawal_total") },
  { name: "Consumption 83,300 kL = withdrawal − discharge", pass: row("consumption") === 83300 && row("discharge") === 41200, value: row("consumption") },
  { name: "Physical intensity 2.0825 kL/t", pass: row("intensity_physical") === 2.0825, value: row("intensity_physical") },
  { name: "Recycled 27,390 kL = 22.0% of withdrawal", pass: row("recycled") === 27390 && row("recycled_share") === 22, value: row("recycled_share") },
  { name: "PPP intensity reported as missing, not estimated", pass: row("intensity_ppp") === null, value: String(row("intensity_ppp")) },
];

// Tool-layer policy checks.
const policy = [
  { name: "Unknown tool is rejected", pass: !executeTool("run_shell", {}, "admin").trace.ok },
  { name: "Invalid date is rejected by schema", pass: executeTool("calculate_water_balance", { facilityId: "SD-02", start: "2030-01-01", end: "2030-02-01" }, "admin").trace.error?.code === "invalid_input" },
  { name: "Unknown facility is rejected by schema", pass: executeTool("get_facility_summary", { facilityId: "XX-99" }, "admin").trace.error?.code === "invalid_input" },
  { name: "Operator cannot read steel facility", pass: executeTool("get_facility_summary", { facilityId: "SS-04" }, "operator").trace.error?.code === "out_of_scope" },
  { name: "Auditor cannot draft work orders", pass: executeTool("draft_work_order", { incidentId: "INC-0412", equipment: "V-12", title: "Inspect V-12" }, "auditor").trace.error?.code === "forbidden" },
  { name: "Draft for unregistered equipment is rejected", pass: executeTool("draft_work_order", { incidentId: "INC-0412", equipment: "P-99", title: "Inspect pump" }, "admin").trace.error?.code === "invalid_input" },
  { name: "Incident cannot skip verification", pass: !decide({ type: "incident.transition", incidentId: "INC-0410", facilityId: "SC-01", from: "Investigating", to: "Resolved", verification: "manual_review" }, "admin").ok },
  { name: "Operator cannot approve a work order", pass: !decide({ type: "workorder.decide", workOrderId: "WO-1", facilityId: "SD-02", from: "Draft", to: "Approved" }, "operator").ok },
  { name: "Plant Head can approve a dairy work order", pass: decide({ type: "workorder.decide", workOrderId: "WO-1", facilityId: "SD-02", from: "Draft", to: "Approved" }, "plant_head").ok },
];

const out = {
  generatedAt: startedAt,
  suites: {
    local: { status: "run", mode: "Local analytical mode", total: results.length, passed: results.filter((r) => r.pass).length, results },
    invariants: { status: "run", total: invariants.length, passed: invariants.filter((i) => i.pass).length, results: invariants },
    policy: { status: "run", total: policy.length, passed: policy.filter((p) => p.pass).length, results: policy },
    live: { status: "not run", reason: "The live-model suite is not run during the build, and no model provider credentials were used. No live-model accuracy figures are shown or estimated." },
  },
};
writeFileSync(new URL("../lib/evals/results.json", import.meta.url), JSON.stringify(out, null, 2));
const all = [out.suites.local, out.suites.invariants, out.suites.policy];
const failed = all.reduce((a, s) => a + (s.total - s.passed), 0);
console.log(`evals: local ${out.suites.local.passed}/${out.suites.local.total}, invariants ${out.suites.invariants.passed}/${out.suites.invariants.total}, policy ${out.suites.policy.passed}/${out.suites.policy.total}, live: ${out.suites.live.status}`);
results.filter((r) => !r.pass).forEach((r) => console.log("FAIL", r.id, r.question, r.checks.filter((k) => !k.pass).map((k) => k.name)));
invariants.filter((r) => !r.pass).forEach((r) => console.log("FAIL invariant", r.name, r.value));
policy.filter((r) => !r.pass).forEach((r) => console.log("FAIL policy", r.name));
if (failed > 0) process.exit(1);
