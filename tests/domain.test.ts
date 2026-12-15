import { describe, it, expect } from "vitest";
import { excessFlow, deriveChronology, disclosureDraft, waterBalance, intensity, totals, estimateCost, assessCanonicalEvidence } from "@/lib/domain/calc";
import { FY, dailyRecords, incidentNight, fm07Baseline } from "@/lib/data/generate";
import { FACILITIES } from "@/lib/data/facilities";

describe("canonical incident", () => {
  it("integrates FM-07 to about 8 kL against the computed baseline", () => {
    const ex = excessFlow();
    expect(ex.minutes).toBe(30);
    expect(ex.excessKl).toBeGreaterThan(7.75);
    expect(ex.excessKl).toBeLessThan(8.25);
    const manual = incidentNight().filter((p) => p.t >= ex.window.start && p.t <= ex.window.end).reduce((a, p) => a + Math.max(0, p.flow - fm07Baseline()) / 60, 0);
    expect(ex.excessKl).toBeCloseTo(manual, 2);
  });
  it("re-derives the chronology from telemetry", () => {
    expect(deriveChronology()).toMatchObject({ cycleEnd: "02:14", detectable: "02:16", alert: "02:22", correctionReported: "02:38", verified: "02:44" });
  });
  it("grades the cause as medium because V-12 has no position sensor", () => {
    expect(assessCanonicalEvidence().find((c) => c.claim.startsWith("Cause"))?.level).toBe("medium");
  });
  it("is deterministic", () => { expect(excessFlow().excessKl).toBe(excessFlow().excessKl); });
});

describe("FY 2025-26 disclosure figures", () => {
  it("reproduces the canonical dairy figures exactly", () => {
    const wb = waterBalance("SD-02", FY.start, FY.end);
    expect(wb.withdrawal).toBe(124500);
    expect(wb.withdrawalBySource.map((s) => s.kl)).toEqual([74500, 50000]);
    expect(wb.discharge).toBe(41200);
    expect(wb.consumption).toBe(83300);
    expect(wb.recycled).toBe(27390);
    expect(wb.recycledShareOfWithdrawal).toBe(22);
    expect(intensity("SD-02", FY.start, FY.end).consumptionIntensity).toBe(2.0825);
  });
  it("leaves the PPP intensity as missing", () => {
    expect(disclosureDraft("SD-02").rows.find((r) => r.key === "intensity_ppp")?.value).toBeNull();
  });
  it("hits every facility's FY targets", () => {
    for (const f of FACILITIES) {
      const t = totals(f.id, FY.start, FY.end);
      expect(t.withdrawal).toBe(Object.values(f.fyTargets.withdrawalBySource).reduce((a, b) => a + b, 0));
      expect(t.discharge).toBe(f.fyTargets.discharge);
      expect(t.recycled).toBe(f.fyTargets.recycled);
    }
  });
  it("never sums production across sectors", () => { expect(totals("all", FY.start, FY.end).production).toBeNull(); });
  it("has no negative daily values", () => { expect(dailyRecords().every((r) => r.withdrawal >= 0 && r.discharge >= 0 && r.recycled >= 0)).toBe(true); });
  it("prices water at the blended tariff", () => { const c = estimateCost("SD-02", 10); expect(c.costInr).toBe(Math.round(10 * c.tariffInrPerKl)); });
});
