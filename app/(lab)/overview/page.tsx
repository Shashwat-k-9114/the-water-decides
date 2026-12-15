import Link from "next/link";
import type { Metadata } from "next";
import { FACILITIES } from "@/lib/data/facilities";
import { DATA_END, FY, addDays } from "@/lib/data/generate";
import { portfolioKpis, monthly, totals, dailySeries, excessFlow, estimateCost, dataQuality } from "@/lib/domain/calc";
import { Kpi, PageHead, nf } from "@/components/ui";
import { StackedBars, Spark } from "@/components/charts";
import { IncidentList } from "@/components/IncidentList";

export const metadata: Metadata = { title: "Executive Overview" };

export default function Overview() {
  const start = addDays(DATA_END, -29);
  const k = portfolioKpis(start, DATA_END);
  const prev = totals("all", addDays(start, -30), addDays(start, -1));
  const ex = excessFlow();
  const cost = estimateCost("SD-02", ex.excessKl);
  const fy = monthly("all", FY.start, FY.end).map((m) => ({ x: new Date(m.month + "-01T00:00:00Z").toLocaleString("en-GB", { month: "short", timeZone: "UTC" }), groundwater: m.groundwater, third_party: m.third_party, surface_water: m.surface_water }));
  const dq = dataQuality();
  const pct = (a: number, b: number) => `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(1)}%`;
  return (
    <>
      <PageHead eyebrow="Portfolio · 16 Dec 2026, 08:05 IST" title="Executive Overview" lede="Five fictional facilities across dairy, steel, pharmaceuticals, beverages and a commercial campus. Figures cover the last 30 days of synthetic readings unless stated." />
      <div className="callout amber" style={{ marginBottom: 18 }}>
        <b>Last night, Sample Dairy:</b> water kept flowing on Line 3 after the 02:14 cleaning cycle ended. {nf(ex.excessKl, 2)} kL lost before V-12 was closed and flow verified normal at 02:44. <Link href="/incidents/INC-0412">Open the incident</Link> · <Link href="/assistant?q=What%20happened%20on%20Line%203%20last%20night%3F">Ask about it</Link>
      </div>
      <div className="grid g4">
        <Kpi label="Water withdrawn, last 30 days" value={nf(k.withdrawal)} unit="kL" note={`${pct(k.withdrawal, prev.withdrawal)} on the previous 30 days`} />
        <Kpi label="Consumed (withdrawn − discharged)" value={nf(k.consumption)} unit="kL" note="BRSR Core definition" />
        <Kpi label="Recycled and reused" value={`${k.recycledSharePct}`} unit="% of withdrawal" note={`${nf(k.recycled)} kL`} />
        <Kpi label="Open incidents" value={`${k.activeIncidents}`} note={`${k.resolvedIncidents} resolved in December`} />
      </div>
      <div className="grid g-side" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head"><h2>Withdrawal by source, {FY.label}</h2><span className="small muted">All facilities, kL per month</span></div>
          <StackedBars rows={fy} unit="kL" label={`Monthly water withdrawal by source, ${FY.label}, all facilities`} keys={[{ key: "surface_water", name: "Surface water", color: "#4f8fb8" }, { key: "groundwater", name: "Groundwater", color: "var(--teal-2)" }, { key: "third_party", name: "Third-party water", color: "var(--amber)" }]} />
        </div>
        <div className="card">
          <div className="card-head"><h2>What needs a decision</h2></div>
          <ol className="stack small" style={{ paddingLeft: 18, margin: 0 }}>
            <li><b>Approve a V-12 inspection.</b> The cause of last night&apos;s loss is supported but not sensor-confirmed. <Link href="/work-orders">Work orders</Link></li>
            <li><b>Sample Pharma reuse figures are unreliable.</b> FM-45 drifting; December reuse cannot be disclosed until recalibrated. <Link href="/incidents/INC-0415">INC-0415</Link></li>
            <li><b>Sample Steel groundwater is estimated</b> since 12 Dec: FM-22 offline. <Link href="/incidents/INC-0413">INC-0413</Link></li>
            <li><b>BRSR intensity per rupee</b> waits on audited turnover from finance. <Link href="/disclosures">Disclosures</Link></li>
          </ol>
          <hr className="divider" />
          <div className="small muted">Last night&apos;s loss at the synthetic blended tariff: <b className="mono" style={{ color: "var(--txt)" }}>₹{nf(cost.costInr)}</b>. Small alone; the value is in catching the repeat.</div>
        </div>
      </div>
      <div className="card flush" style={{ marginTop: 16 }}>
        <div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Facilities</h2><Link href="/facilities" className="small">All facilities</Link></div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead><tr><th>Facility</th><th>Sector</th><th className="num">Withdrawn, 30 days (kL)</th><th>Trend</th><th className="num">Data received</th></tr></thead>
            <tbody>
              {FACILITIES.map((f) => {
                const t = totals(f.id, start, DATA_END);
                const s = dailySeries(f.id, start, DATA_END).map((d) => d.withdrawal);
                const q = dq.find((d) => d.facilityId === f.id)!;
                return (
                  <tr key={f.id}>
                    <td><Link href={`/facilities/${f.id}`}>{f.name}</Link></td>
                    <td className="small">{f.sector}</td>
                    <td className="num">{nf(t.withdrawal)}</td>
                    <td><Spark values={s} label={`Daily withdrawal, ${f.name}, last 30 days`} /></td>
                    <td className="num"><span className={q.completenessLast7Days < 0.9 ? "lvl-low" : q.completenessLast7Days < 0.98 ? "lvl-medium" : ""}>{(q.completenessLast7Days * 100).toFixed(1)}%</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card flush" style={{ marginTop: 16 }}>
        <div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Incidents</h2><Link href="/incidents" className="small">All incidents</Link></div>
        <IncidentList limit={6} />
      </div>
    </>
  );
}
