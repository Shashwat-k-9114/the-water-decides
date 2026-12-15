// Domain types for the synthetic water-intelligence universe.
// Units: volumes in kilolitres (kL = m³), flow rates in m³/h, levels in % of capacity.

export type Sector = "Dairy processing" | "Steel manufacturing" | "Pharmaceutical manufacturing" | "Food and beverage" | "Commercial facility";

export type SourceType = "groundwater" | "third_party" | "surface_water";
export type DischargeDestination = "cetp" | "municipal_sewer" | "surface_water";
export type MeterRole = "inlet" | "process" | "outlet" | "recycle" | "storage";

export interface WaterSource {
  id: string;
  type: SourceType;
  name: string;
  meterId: string;
  tariffInrPerKl: number; // synthetic, stated
}

export interface Meter {
  id: string;
  name: string;
  role: MeterRole;
  nodeId: string; // node in the plant schematic
  unit: "m3/h";
  installed: string;
  calibratedOn: string;
  health: "ok" | "degraded" | "offline" | "flatline";
}

export interface Valve {
  id: string;
  name: string;
  nodeId: string;
  telemetry: boolean; // true if valve position is instrumented
}

export interface ProcessArea {
  id: string;
  name: string;
  line?: string;
  meterIds: string[];
  valveIds: string[];
}

export interface Tank {
  id: string;
  name: string;
  capacityKl: number;
}

export interface Facility {
  id: string;
  orgId: string;
  name: string;
  shortName: string;
  sector: Sector;
  location: string; // fictional
  productionUnit: string; // e.g. "t milk processed"
  productionLabel: string;
  sources: WaterSource[];
  discharge: { destination: DischargeDestination; name: string; meterIds: string[]; treatment: string }[];
  recycleMeterIds: string[];
  meters: Meter[];
  valves: Valve[];
  areas: ProcessArea[];
  tanks: Tank[];
  treatment: string[];
  boundary: string;
  fyTargets: FyTargets; // exact FY 2025-26 totals the generator must reproduce
}

export interface FyTargets {
  withdrawalBySource: Record<string, number>; // sourceId -> kL
  discharge: number;
  recycled: number;
  production: number;
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD (IST)
  facilityId: string;
  withdrawalBySource: Record<string, number>; // kL
  withdrawal: number;
  discharge: number;
  recycled: number;
  production: number;
  completeness: number; // share of expected readings received, 0..1
}

export interface MinutePoint {
  t: string; // YYYY-MM-DDTHH:mm (IST)
  flow: number; // m3/h
  quality: "good" | "estimated" | "missing";
}

export type IncidentStatus = "Detected" | "Assigned" | "Acknowledged" | "Investigating" | "Correction Reported" | "Verification Pending" | "Resolved";
export type Severity = "critical" | "high" | "medium" | "low";

export interface IncidentEvent {
  t: string; // IST timestamp
  status?: IncidentStatus;
  actor: string;
  kind: "telemetry" | "system" | "operator" | "ai" | "approval";
  text: string;
}

export interface Incident {
  id: string;
  facilityId: string;
  title: string;
  category: "leakage" | "overnight_use" | "meter_failure" | "connectivity" | "production_demand" | "tank_overflow" | "treatment" | "data_quality";
  severity: Severity;
  status: IncidentStatus;
  meterIds: string[];
  valveIds: string[];
  assignee: string;
  detectedAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  verification: "telemetry" | "manual_review" | "not_required";
  isAnomaly: boolean; // false = normal operational variation, kept for contrast
  summary: string;
  events: IncidentEvent[];
}

export interface WorkOrder {
  id: string;
  facilityId: string;
  incidentId?: string;
  title: string;
  equipment: string;
  priority: "P1" | "P2" | "P3";
  assignee: string;
  status: "Draft" | "Approved" | "Rejected" | "In progress" | "Completed";
  origin: "manual" | "ai_draft" | "seed";
  createdAt: string;
  notes: string;
  history: { t: string; actor: string; text: string }[];
}

export interface MaintenanceEvent {
  facilityId: string;
  date: string;
  equipment: string;
  text: string;
}

export interface ScheduleItem {
  facilityId: string;
  area: string;
  kind: "cip" | "production" | "shutdown" | "shift";
  start: string; // HH:mm IST
  end: string;
  days: string; // description
}
