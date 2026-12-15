// Demo roles and server-side authorisation rules.
// These roles are chosen by the visitor (a labelled demo switcher), so they are NOT authentication.
// The server still enforces them on every tool call and action, which is what the demo shows.
export const ROLES = {
  admin: { label: "Enterprise Administrator", scope: ["SD-02", "SS-04", "SP-01", "SB-03", "SC-01"], can: ["read", "draft", "approve_work_order", "configure_integration", "run_integration"] },
  plant_head: { label: "Plant Head (Sample Dairy)", scope: ["SD-02"], can: ["read", "draft", "approve_work_order", "update_incident"] },
  operator: { label: "Plant Operator (Sample Dairy)", scope: ["SD-02"], can: ["read", "update_incident"] },
  sustainability: { label: "Sustainability Officer", scope: ["SD-02", "SS-04", "SP-01", "SB-03", "SC-01"], can: ["read", "approve_disclosure"] },
  maintenance: { label: "Maintenance Engineer", scope: ["SD-02", "SS-04", "SP-01", "SB-03", "SC-01"], can: ["read", "draft", "approve_work_order", "complete_work_order"] },
  auditor: { label: "Auditor (read-only)", scope: ["SD-02", "SS-04", "SP-01", "SB-03", "SC-01"], can: ["read"] },
} as const;

export type Role = keyof typeof ROLES;
export type Permission = "read" | "draft" | "approve_work_order" | "complete_work_order" | "update_incident" | "approve_disclosure" | "configure_integration" | "run_integration";
export const DEFAULT_ROLE: Role = "admin";

export function parseRole(v: unknown): Role {
  return typeof v === "string" && v in ROLES ? (v as Role) : DEFAULT_ROLE;
}
export function can(role: Role, p: Permission) {
  return (ROLES[role].can as readonly string[]).includes(p);
}
export function inScope(role: Role, facilityId: string) {
  return (ROLES[role].scope as readonly string[]).includes(facilityId);
}

export class PolicyError extends Error {
  constructor(public code: "forbidden" | "out_of_scope" | "invalid_input" | "invalid_output" | "timeout" | "not_found" | "unsupported", message: string) {
    super(message);
  }
}
