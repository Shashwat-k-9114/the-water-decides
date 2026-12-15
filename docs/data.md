# Synthetic data

* Seed `20261216`; generator `lib/data/generate.ts` (mulberry32 PRNG, FNV hashing). Nothing is random at runtime.
* Daily records 2025-04-01 to 2026-12-15 for five fictional facilities. FY 2025–26 totals are reproduced exactly
  using largest-remainder allocation across days.
* Timezone: all timestamps are IST (Asia/Kolkata) wall-clock strings.

## Canonical incident (INC-0412, Sample Dairy, night of 16 Dec 2026)

| Time | Event | Source |
| --- | --- | --- |
| 02:14 | CIP cycle ends (FM-06 drops) | telemetry |
| 02:16 | Anomaly detectable (> 3 × baseline, > 6 m³/h for 2 minutes) | rule on telemetry |
| 02:22 | Alert (sustained 6 minutes) | rule |
| 02:26 | Acknowledged in Hindi | operator |
| 02:38 | V-12 closure reported (no position sensor) | operator |
| 02:44 | Verified: within baseline + 15% for 3 minutes | rule on telemetry |
| 08:05 | Investigation in the lab ("now") | — |

The chronology is re-derived from the minute data by `deriveChronology()` and checked in tests.

**Excess water** = Σ over minutes 02:15–02:44 of (FM-07 flow − baseline) / 60. Baseline = median FM-07 flow
01:00–04:00 over the previous 30 nights (≈ 2.00 m³/h). Result ≈ 8.03 kL.

## Sample Dairy, FY 2025–26 (disclosure figures)

| Metric | Value |
| --- | --- |
| Groundwater withdrawal | 74,500 kL |
| Third-party withdrawal | 50,000 kL |
| Total withdrawal | 124,500 kL |
| Discharge (to CETP after ETP) | 41,200 kL |
| Consumption (withdrawal − discharge) | 83,300 kL |
| Production | 40,000 t milk processed |
| Physical consumption intensity | 2.0825 kL/t |
| Recycled and reused | 27,390 kL = 22.0% of withdrawal |
| Intensity per ₹ turnover, PPP-adjusted | awaiting finance data (not estimated) |

References: SEBI BRSR Core (Annexure I, July 2023) and GRI 303 (2018). Drafts are illustrations, not
compliance determinations or assurance.
