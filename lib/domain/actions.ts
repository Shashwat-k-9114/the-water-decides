// Incident lifecycle and work-order approval rules. Pure functions, enforced in the /api/actions route.
import { z } from "zod";
import type { IncidentStatus, WorkOrder } from "../data/types";
import { can, inScope, ROLES, type Role } from "../tools/policy";

export const LIFECYCLE: IncidentStatus[] = ["Detected", "Assigned", "Acknowledged", "Investigating", "Correction Reported", "Verification Pending", "Resolved"];

/** Allowed forward moves. Resolution requires Verification Pending first: nobody can skip verification. */
export const NEXT: Record<IncidentStatus, IncidentStatus[]> = {
  Detected: ["Assigned"],
  Assigned: ["Acknowledged"],
  Acknowledged: ["Investigating"],
  Investigating: ["Correction Reported"],
  "Correction Reported": ["Verification Pending"],
  "Verification Pending": ["Resolved", "Investigating"],
  Resolved: [],
};

export const ActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("incident.transition"), incidentId: z.string().max(12), facilityId: z.string().max(8), from: z.enum(LIFECYCLE as [IncidentStatus, ...IncidentStatus[]]), to: z.enum(LIFECYCLE as [IncidentStatus, ...IncidentStatus[]]), verification: z.enum(["telemetry", "manual_review", "not_required"]), note: z.string().max(280).optional() }),
  z.object({ type: z.literal("workorder.create"), facilityId: z.string().max(8), incidentId: z.string().max(12).optional(), title: z.string().min(5).max(120), equipment: z.string().min(2).max(12), priority: z.enum(["P1", "P2", "P3"]), origin: z.enum(["manual", "ai_draft"]) }),
  z.object({ type: z.literal("workorder.decide"), workOrderId: z.string().max(12), facilityId: z.string().max(8), from: z.enum(["Draft", "Approved", "Rejected", "In progress", "Completed"]), to: z.enum(["Approved", "Rejected", "In progress", "Completed"]), note: z.string().max(280).optional() }),
  z.object({ type: z.literal("disclosure.approve"), facilityId: z.string().max(8) }),
]);
export type Action = z.infer<typeof ActionSchema>;

export interface ActionResult { ok: boolean; code?: string; message: string; audit: { action: string; role: Role; roleLabel: string; outcome: "allowed" | "denied"; detail: string } }

const WO_NEXT: Record<WorkOrder["status"], WorkOrder["status"][]> = { Draft: ["Approved", "Rejected"], Approved: ["In progress"], "In progress": ["Completed"], Rejected: [], Completed: [] };

export function decide(action: Action, role: Role): ActionResult {
  const deny = (code: string, message: string): ActionResult => ({ ok: false, code, message, audit: { action: action.type, role, roleLabel: ROLES[role].label, outcome: "denied", detail: message } });
  const allow = (message: string): ActionResult => ({ ok: true, message, audit: { action: action.type, role, roleLabel: ROLES[role].label, outcome: "allowed", detail: message } });
  if (!inScope(role, action.facilityId)) return deny("out_of_scope", `${action.facilityId} is outside the ${ROLES[role].label} scope.`);

  switch (action.type) {
    case "incident.transition": {
      if (!can(role, "update_incident") && !can(role, "approve_work_order")) return deny("forbidden", `${ROLES[role].label} cannot change incident status.`);
      if (!NEXT[action.from].includes(action.to)) return deny("invalid_transition", `${action.from} → ${action.to} is not an allowed step. Next allowed: ${NEXT[action.from].join(", ") || "none"}.`);
      if (action.to === "Resolved" && action.verification === "manual_review" && role === "operator") return deny("forbidden", "Manual-review closures need a Plant Head or Maintenance Engineer, not the operator who reported the fix.");
      return allow(`${action.incidentId}: ${action.from} → ${action.to}${action.note ? ` (${action.note})` : ""}`);
    }
    case "workorder.create": {
      if (!can(role, "draft")) return deny("forbidden", `${ROLES[role].label} cannot create work orders.`);
      return allow(`Draft work order created for ${action.equipment}${action.origin === "ai_draft" ? " from an assistant draft" : ""}. Status: Draft, awaiting approval.`);
    }
    case "workorder.decide": {
      const needs = action.to === "Completed" || action.to === "In progress" ? "complete_work_order" : "approve_work_order";
      const permitted = can(role, needs) || (needs === "complete_work_order" && can(role, "approve_work_order"));
      if (!permitted) return deny("forbidden", `${ROLES[role].label} cannot move a work order to ${action.to}.`);
      if (!WO_NEXT[action.from].includes(action.to)) return deny("invalid_transition", `${action.from} → ${action.to} is not allowed.`);
      return allow(`${action.workOrderId}: ${action.from} → ${action.to}${action.note ? ` (${action.note})` : ""}`);
    }
    case "disclosure.approve": {
      if (!can(role, "approve_disclosure")) return deny("forbidden", `${ROLES[role].label} cannot mark a disclosure draft as reviewed.`);
      return allow(`${action.facilityId} FY 2025–26 water disclosure draft marked as reviewed (demo sign-off, not assurance).`);
    }
  }
}
