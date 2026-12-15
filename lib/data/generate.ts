// Seeded, reproducible synthetic data. Nothing here is random at runtime:
// every value comes from a fixed seed, so every page, export and AI answer reconciles.
import { FACILITIES, PEOPLE } from "./facilities";
import type { DailyRecord, Incident, MaintenanceEvent, MinutePoint, ScheduleItem, WorkOrder, Facility } from "./types";

export const SEED = 20261216;
export const DEMO_NOW = "2026-12-16T08:05"; // fixed "now" for the demonstration, IST
export const DATA_START = "2025-04-01";
export const DATA_END = "2026-12-15";
export const FY = { label: "FY 2025–26", start: "2025-04-01", end: "2026-03-31" };
export const INCIDENT_NIGHT = "2026-12-16";

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const gauss = (r: () => number) => {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// ---------- dates (calendar arithmetic on IST dates, no timezone library needed) ----------
export function addDays(d: string, n: number) {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
export function dayRange(start: string, end: string) {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}
const weekday = (d: string) => new Date(d + "T00:00:00Z").getUTCDay(); // 0 = Sunday

/** Integer allocation that sums exactly to `total` (largest-remainder method). */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (w / sum) * total);
  const floors = raw.map(Math.floor);
  let rem = total - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < order.length && rem > 0; k++, rem--) floors[order[k][1]]++;
  return floors;
}

function dayWeights(f: Facility, days: string[], stream: string, noise = 0.05) {
  const r = mulberry32(SEED ^ hash(f.id + stream));
  return days.map((d) => {
    const month = Number(d.slice(5, 7));
    const season = month >= 4 && month <= 6 ? 1.1 : month >= 7 && month <= 9 ? 0.95 : 1.0;
    const wd = weekday(d);
    const weekly = f.sector === "Commercial facility" ? (wd === 0 || wd === 6 ? 0.42 : 1.08) : wd === 0 ? 0.86 : 1.02;
    const shutdown = f.id === "SD-02" && (d === "2025-10-21" || d === "2025-10-22") ? 0.35 : 1;
    return Math.max(0.05, season * weekly * shutdown * (1 + noise * gauss(r)));
  });
}

let _daily: DailyRecord[] | null = null;
export function dailyRecords(): DailyRecord[] {
  if (_daily) return _daily;
  const out: DailyRecord[] = [];
  const fyDays = dayRange(FY.start, FY.end);
  const postDays = dayRange(addDays(FY.end, 1), DATA_END);
  for (const f of FACILITIES) {
    const t = f.fyTargets;
    const series = (days: string[], scale: number, tag: string) => {
      const ww = dayWeights(f, days, "w" + tag);
      const pw = dayWeights(f, days, "p" + tag, 0.04).map((p, i) => 0.7 * p + 0.3 * ww[i]);
      const bySource: Record<string, number[]> = {};
      for (const [sid, tot] of Object.entries(t.withdrawalBySource)) {
        const sw = dayWeights(f, days, "s" + sid + tag, 0.03).map((s, i) => 0.6 * ww[i] + 0.4 * s);
        bySource[sid] = allocate(Math.round(tot * scale), sw);
      }
      const dis = allocate(Math.round(t.discharge * scale), ww.map((w, i) => w * (0.98 + 0.04 * ((i * 7) % 5) / 5)));
      const rec = allocate(Math.round(t.recycled * scale), ww);
      const prod = allocate(Math.round(t.production * scale), pw);
      const rq = mulberry32(SEED ^ hash(f.id + "q" + tag));
      days.forEach((d, i) => {
        const wbs: Record<string, number> = {};
        for (const sid of Object.keys(bySource)) wbs[sid] = bySource[sid][i];
        let completeness = 0.996 + 0.004 * rq();
        if (f.id === "SS-04" && d >= "2026-12-12") completeness = 0.62; // FM-22 offline (connectivity loss)
        if (f.id === "SC-01" && d >= "2026-11-20") completeness = 0.83; // FM-84 flatlined
        if (f.id === "SP-01" && d >= "2026-12-08") completeness = 0.94; // FM-45 drifting
        out.push({
          date: d, facilityId: f.id, withdrawalBySource: wbs,
          withdrawal: Object.values(wbs).reduce((a, b) => a + b, 0),
          discharge: dis[i], recycled: rec[i], production: prod[i], completeness: Math.round(completeness * 1000) / 1000,
        });
      });
    };
    series(fyDays, 1, "fy");
    // Post-FY: same run-rate, +3% growth, scaled to the number of days.
    series(postDays, (postDays.length / fyDays.length) * 1.03, "post");
  }
  _daily = out;
  return out;
}

// ---------- minute-level telemetry around the canonical incident ----------
export const CANONICAL = {
  incidentId: "INC-0412",
  facilityId: "SD-02",
  meterId: "FM-07",
  cipMeterId: "FM-06",
  valveId: "V-12",
  windowStart: "00:00",
  windowEnd: "06:00",
  plateauM3h: 22.0,
  times: {
    cycleEnd: "02:14", detectable: "02:16", alert: "02:22", ack: "02:26", investigating: "02:27",
    correction: "02:38", verified: "02:44", investigation: "08:05",
  },
  rules: {
    detection: "Flow above 3 × baseline and above 6 m³/h for 2 consecutive minutes, outside a scheduled CIP window.",
    alert: "Anomaly sustained for 6 minutes (suppresses short transients).",
    verification: "Flow within baseline + 15% for 3 consecutive minutes after a correction is reported.",
    baseline: "Median FM-07 flow between 01:00 and 04:00 over the previous 30 nights (no incidents on those nights).",
    excess: "Sum over each minute from 02:15 to 02:44 of (flow − baseline) × 1/60 h. m³ and kL are equal.",
  },
};

const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function nightSeries(date: string, meter: string, gen: (min: number, r: () => number) => number): MinutePoint[] {
  const r = mulberry32(SEED ^ hash(date + meter));
  const out: MinutePoint[] = [];
  for (let mm = minutesOf(CANONICAL.windowStart); mm < minutesOf(CANONICAL.windowEnd); mm++) {
    out.push({ t: `${date}T${hhmm(mm)}`, flow: Math.round(gen(mm, r) * 1000) / 1000, quality: "good" });
  }
  return out;
}

const fm07Quiet = (date: string) => {
  const nightMean = 1.92 + 0.16 * mulberry32(SEED ^ hash("mean" + date))();
  return (_m: number, r: () => number) => Math.max(0.6, nightMean + 0.12 * gauss(r));
};

let _baselineNights: { date: string; points: MinutePoint[] }[] | null = null;
export function baselineNights() {
  if (_baselineNights) return _baselineNights;
  _baselineNights = dayRange(addDays(INCIDENT_NIGHT, -30), addDays(INCIDENT_NIGHT, -1)).map((d) => ({ date: d, points: nightSeries(d, "FM-07", fm07Quiet(d)) }));
  return _baselineNights;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};

/** Baseline flow for FM-07, computed (not typed in) from 30 prior nights. */
export function fm07Baseline() {
  const inWindow = (p: MinutePoint) => p.t.slice(11) >= "01:00" && p.t.slice(11) < "04:00";
  const all = baselineNights().flatMap((n) => n.points.filter(inWindow).map((p) => p.flow));
  return Math.round(median(all) * 1000) / 1000;
}

let _incident: MinutePoint[] | null = null;
export function incidentNight(): MinutePoint[] {
  if (_incident) return _incident;
  const B = fm07Baseline();
  const P = CANONICAL.plateauM3h;
  const quiet = fm07Quiet(INCIDENT_NIGHT);
  const fixed: Record<string, number> = {
    "02:15": 9.5, "02:16": 16.8, "02:39": 0.62 * P, "02:40": 0.33 * P, "02:41": 0.14 * P,
    "02:42": B + 0.2, "02:43": B + 0.12, "02:44": B + 0.05,
  };
  _incident = nightSeries(INCIDENT_NIGHT, "FM-07", (mm, r) => {
    const k = hhmm(mm);
    if (k in fixed) return fixed[k];
    if (k >= "02:17" && k <= "02:38") return P + 0.4 * gauss(r);
    return quiet(mm, r);
  });
  return _incident;
}

let _cip: MinutePoint[] | null = null;
export function cipNight(): MinutePoint[] {
  if (_cip) return _cip;
  _cip = nightSeries(INCIDENT_NIGHT, "FM-06", (mm, r) => {
    const k = hhmm(mm);
    if (k >= "01:30" && k < "02:14") return 14 + 0.6 * gauss(r);
    return Math.max(0, 0.3 + 0.05 * gauss(r));
  });
  return _cip;
}

// ---------- operational records ----------
export const SCHEDULES: ScheduleItem[] = [
  { facilityId: "SD-02", area: "Line 3: packing", kind: "cip", start: "01:30", end: "02:14", days: "Nightly" },
  { facilityId: "SD-02", area: "Line 2: pasteurisation", kind: "cip", start: "23:10", end: "23:55", days: "Nightly" },
  { facilityId: "SD-02", area: "All lines", kind: "production", start: "06:00", end: "22:00", days: "Mon–Sat" },
  { facilityId: "SD-02", area: "Plant", kind: "shift", start: "22:00", end: "06:00", days: "Night shift, 1 operator" },
  { facilityId: "SD-02", area: "Plant", kind: "shutdown", start: "00:00", end: "23:59", days: "21–22 Oct 2025 (festival shutdown)" },
  { facilityId: "SS-04", area: "Mill", kind: "production", start: "00:00", end: "23:59", days: "Continuous, three shifts" },
  { facilityId: "SP-01", area: "Formulation", kind: "production", start: "07:00", end: "23:00", days: "Mon–Sat" },
  { facilityId: "SB-03", area: "Filler line", kind: "production", start: "06:00", end: "02:00", days: "Daily, peak season Mar–Jun" },
  { facilityId: "SC-01", area: "Towers", kind: "production", start: "08:00", end: "20:00", days: "Mon–Fri occupancy" },
];

export const MAINTENANCE: MaintenanceEvent[] = [
  { facilityId: "SD-02", date: "2026-11-28", equipment: "V-12", text: "CIP return valve V-12 actuator serviced; manual override fitted. No position sensor." },
  { facilityId: "SD-02", date: "2026-11-04", equipment: "FM-07", text: "FM-07 verified against portable ultrasonic meter, within ±1.5%." },
  { facilityId: "SD-02", date: "2026-09-19", equipment: "ETP", text: "ETP membrane cleaning; reuse diverted to discharge for 6 hours." },
  { facilityId: "SS-04", date: "2026-12-12", equipment: "FM-22", text: "Gateway at borewell field lost power after cable damage; awaiting site visit." },
  { facilityId: "SP-01", date: "2025-03-18", equipment: "FM-45", text: "Last calibration of tertiary outlet meter FM-45 (overdue)." },
  { facilityId: "SB-03", date: "2026-12-10", equipment: "V-63", text: "T-63 inlet control valve recommissioned after seal replacement." },
  { facilityId: "SC-01", date: "2026-11-20", equipment: "FM-84", text: "FM-84 reading unchanged since this date; suspected stuck register." },
];

const ev = (t: string, actor: string, kind: Incident["events"][number]["kind"], text: string, status?: Incident["status"]) => ({ t, actor, kind, text, status });
const N = (hm: string) => `${INCIDENT_NIGHT}T${hm}`;

export const SEED_INCIDENTS: Incident[] = [
  {
    id: "INC-0412", facilityId: "SD-02", title: "Line 3: flow continued after CIP cycle ended", category: "overnight_use",
    severity: "high", status: "Resolved", meterIds: ["FM-07", "FM-06"], valveIds: ["V-12"], assignee: PEOPLE.operator,
    detectedAt: N("02:16"), acknowledgedAt: N("02:26"), resolvedAt: N("02:44"), verification: "telemetry", isAnomaly: true,
    summary: "After the 02:14 CIP cycle ended on Line 3, FM-07 stayed far above its night baseline until the operator closed V-12 at 02:38. Flow returned to baseline by 02:44.",
    events: [
      ev(N("02:14"), "FM-06 telemetry", "telemetry", "CIP station flow drops to standby: Line 3 cleaning cycle ends, matching the 01:30–02:14 schedule."),
      ev(N("02:16"), "Anomaly rule", "telemetry", "FM-07 above 3 × baseline for 2 consecutive minutes after cycle end. Anomaly detectable.", "Detected"),
      ev(N("02:22"), "Alert service", "system", "Sustained for 6 minutes. Leakage alert raised and sent to the night-shift operator in Hindi.", "Assigned"),
      ev(N("02:26"), PEOPLE.operator, "operator", "Acknowledged: “देख लिया, जा रहा हूँ।” (Seen, on my way.)", "Acknowledged"),
      ev(N("02:27"), PEOPLE.operator, "operator", "Inspecting Line 3 CIP return line.", "Investigating"),
      ev(N("02:38"), PEOPLE.operator, "operator", "Reports closing V-12 (CIP return valve to drain). No valve-position sensor to confirm.", "Correction Reported"),
      ev(N("02:38"), "Verification rule", "system", "Waiting for FM-07 to hold within baseline + 15% for 3 consecutive minutes.", "Verification Pending"),
      ev(N("02:44"), "FM-07 telemetry", "telemetry", "FM-07 within band for 3 consecutive minutes (02:42–02:44). Resolution verified by telemetry.", "Resolved"),
    ],
  },
  {
    id: "INC-0415", facilityId: "SP-01", title: "ETP tertiary outlet: reuse flow reading drifting", category: "treatment",
    severity: "critical", status: "Investigating", meterIds: ["FM-45"], valveIds: [], assignee: PEOPLE.maintenance,
    detectedAt: "2026-12-08T11:40", acknowledgedAt: "2026-12-08T12:05", verification: "manual_review", isAnomaly: true,
    summary: "FM-45 reports reuse flow 18% above the ETP mass balance for 8 days. Meter is 21 months past calibration. Reuse figures for December cannot be used in a disclosure until resolved.",
    events: [
      ev("2026-12-08T11:40", "Data-quality rule", "telemetry", "FM-45 exceeds ETP inflow minus discharge by more than 10% for 24 hours.", "Detected"),
      ev("2026-12-08T11:41", "Alert service", "system", "Assigned to maintenance.", "Assigned"),
      ev("2026-12-08T12:05", PEOPLE.maintenance, "operator", "Acknowledged.", "Acknowledged"),
      ev("2026-12-09T10:15", PEOPLE.maintenance, "operator", "Portable meter booked; calibration vendor visit pending.", "Investigating"),
    ],
  },
  {
    id: "INC-0413", facilityId: "SS-04", title: "Borewell field meter FM-22 offline", category: "connectivity",
    severity: "high", status: "Assigned", meterIds: ["FM-22"], valveIds: [], assignee: PEOPLE.maintenance,
    detectedAt: "2026-12-12T16:20", verification: "manual_review", isAnomaly: true,
    summary: "No readings from FM-22 since 16:20 on 12 Dec. Groundwater withdrawal for the period is estimated from pump run-hours and flagged as estimated.",
    events: [
      ev("2026-12-12T16:20", "Connectivity rule", "telemetry", "No heartbeat from FM-22 gateway for 30 minutes.", "Detected"),
      ev("2026-12-12T16:21", "Alert service", "system", "Assigned to maintenance.", "Assigned"),
    ],
  },
  {
    id: "INC-0414", facilityId: "SB-03", title: "Tank T-63 approaching overflow level", category: "tank_overflow",
    severity: "high", status: "Acknowledged", meterIds: ["FM-63"], valveIds: ["V-63"], assignee: "K. Murugan (Shift Operator, fictional)",
    detectedAt: "2026-12-15T23:48", acknowledgedAt: "2026-12-15T23:55", verification: "telemetry", isAnomaly: true,
    summary: "T-63 level rose to 94% while the filler line was stopped; inlet valve V-63 reports open. Level trend now flat.",
    events: [
      ev("2026-12-15T23:48", "Level rule", "telemetry", "T-63 level above 92% and rising with filler line stopped.", "Detected"),
      ev("2026-12-15T23:49", "Alert service", "system", "Assigned to the shift operator in Tamil.", "Assigned"),
      ev("2026-12-15T23:55", "K. Murugan (Shift Operator, fictional)", "operator", "Acknowledged.", "Acknowledged"),
    ],
  },
  {
    id: "INC-0410", facilityId: "SC-01", title: "Cooling tower meter FM-84 reading unchanged", category: "meter_failure",
    severity: "medium", status: "Verification Pending", meterIds: ["FM-84"], valveIds: [], assignee: PEOPLE.maintenance,
    detectedAt: "2026-11-21T09:00", acknowledgedAt: "2026-11-21T10:12", verification: "manual_review", isAnomaly: true,
    summary: "FM-84 has reported the same register value since 20 Nov. Replacement meter fitted 14 Dec; a manual reading comparison is needed before closure.",
    events: [
      ev("2026-11-21T09:00", "Data-quality rule", "telemetry", "Zero variance in FM-84 for 24 hours during occupied hours.", "Detected"),
      ev("2026-11-21T09:01", "Alert service", "system", "Assigned to maintenance.", "Assigned"),
      ev("2026-11-21T10:12", PEOPLE.maintenance, "operator", "Acknowledged.", "Acknowledged"),
      ev("2026-12-14T15:30", PEOPLE.maintenance, "operator", "Replacement meter installed.", "Correction Reported"),
      ev("2026-12-14T15:31", "Verification rule", "system", "Manual review required: compare 3 manual readings with the new meter.", "Verification Pending"),
    ],
  },
  {
    id: "INC-0409", facilityId: "SS-04", title: "Withdrawal up 11% week on week: production campaign", category: "production_demand",
    severity: "low", status: "Resolved", meterIds: ["FM-21"], valveIds: [], assignee: "Mill shift lead (fictional)",
    detectedAt: "2026-12-07T09:00", acknowledgedAt: "2026-12-07T09:30", resolvedAt: "2026-12-07T11:00", verification: "not_required", isAnomaly: false,
    summary: "Higher withdrawal matched a scheduled heavy-section rolling campaign; water per tonne stayed within its normal band. Closed as normal operational variation.",
    events: [
      ev("2026-12-07T09:00", "Trend rule", "telemetry", "Weekly withdrawal 11% above previous week.", "Detected"),
      ev("2026-12-07T09:30", "Mill shift lead (fictional)", "operator", "Acknowledged; production campaign planned.", "Acknowledged"),
      ev("2026-12-07T11:00", "Analyst review", "system", "Intensity within ±4% of 90-day band. Not an anomaly.", "Resolved"),
    ],
  },
  {
    id: "INC-0411", facilityId: "SC-01", title: "Overnight use in Tower 2 washrooms", category: "leakage",
    severity: "medium", status: "Resolved", meterIds: ["FM-83"], valveIds: [], assignee: "Facility desk (fictional)",
    detectedAt: "2026-12-02T01:10", acknowledgedAt: "2026-12-02T07:45", resolvedAt: "2026-12-03T08:00", verification: "manual_review", isAnomaly: true,
    summary: "Night flow at FM-83 stayed at 1.4 m³/h with the building unoccupied. A running cistern valve in Tower 2 was replaced; closure confirmed by a manual night reading.",
    events: [
      ev("2026-12-02T01:10", "Anomaly rule", "telemetry", "Unoccupied-hours flow above band.", "Detected"),
      ev("2026-12-02T07:45", "Facility desk (fictional)", "operator", "Acknowledged.", "Acknowledged"),
      ev("2026-12-02T16:20", "Facility desk (fictional)", "operator", "Cistern valve replaced.", "Correction Reported"),
      ev("2026-12-03T08:00", "Facility desk (fictional)", "operator", "Manual night reading normal. Closed after review.", "Resolved"),
    ],
  },
];

export const SEED_WORK_ORDERS: WorkOrder[] = [
  {
    id: "WO-2207", facilityId: "SP-01", incidentId: "INC-0415", title: "Calibrate FM-45 tertiary outlet meter", equipment: "FM-45",
    priority: "P1", assignee: PEOPLE.maintenance, status: "Approved", origin: "seed", createdAt: "2026-12-09T10:20",
    notes: "Vendor calibration with portable reference meter.", history: [{ t: "2026-12-09T10:20", actor: PEOPLE.maintenance, text: "Created and approved." }],
  },
  {
    id: "WO-2209", facilityId: "SS-04", incidentId: "INC-0413", title: "Repair power cable to FM-22 gateway", equipment: "FM-22",
    priority: "P2", assignee: PEOPLE.maintenance, status: "In progress", origin: "seed", createdAt: "2026-12-12T17:05",
    notes: "Electrical team to inspect cable trench.", history: [{ t: "2026-12-12T17:05", actor: PEOPLE.maintenance, text: "Created and approved." }],
  },
];
