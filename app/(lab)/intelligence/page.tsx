import Link from "next/link";
import type { Metadata } from "next";
import { FACILITIES, facilityById } from "@/lib/data/facilities";
import { FY, DATA_END } from "@/lib/data/generate";
import { monthly, waterBalance, comparePeriods, recordsFor } from "@/lib/domain/calc";
import { PageHead, nf } from "@/components/ui";
import { StackedBars, LineChart } from "@/components/charts";
import { BalanceDiagram } from "@/components/BalanceDiagram";

export const metadata: Metadata = { title: "Water Intelligence" };
const mon = (m: string) => new Date(m + "-01T00:00:00Z").toLocaleString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });

export default async function Intelligence({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f: fq } = await searchParams;
  const f = facilityById(fq ?? "SD-02") ?? FACILITIES[0];
  const months = monthly(f.id, "2025-04-01", DATA_END);
  const wb = waterBalance(f.id, FY.start, FY.end);
  const cmp = comparePeriods(f.id, { start: "2026-12-01", end: DATA_END }, { start: "2025-12-01", end: "2025-12-15" });
  const intensityByMonth = months.map((m) => {
    const prod = recordsFor(f.id, m.month + "-01", m.month + "-31").reduce((a, r) => a + r.production, 0);
    return { x: mon(m.month), y: prod ? Number(((m.withdrawal - m.discharge) / prod).toFixed(3)) : 0 };
  });
  const keys = [{ key: "surface_water", name: "Surface water", color: "#4f8fb8" }, { key: "groundwater", name: "Groundwater", color: "var(--teal-2)" }, { key: "third_party", name: "Third-party", color: "var(--amber)" }].filter((k) => months.some((m) => (m as unknown as Record<string, number>)[k.key] > 0));
  return (
    <>
      <PageHead eyebrow="Water Intelligence" title={`Where the water goes · ${f.shortName}`} lede="Balance, sources, intensity and trend, all from the same seeded daily records the assistant and the exports use." />
      <nav className="tabs" aria-label="Facility">
        {FACILITIES.map((x) => <Link key={x.id} href={`/intelligence?f=${x.id}`} aria-current={x.id === f.id ? "page" : undefined} style={{ padding: "10px 12px", textDecoration: "none", color: x.id === f.id ? "var(--txt)" : "var(--muted)", borderBottom: x.id === f.id ? "2px solid var(--teal)" : "2px solid transparent", whiteSpace: "nowrap" }}>{x.shortName}</Link>)}
      </nav>
      <div className="grid g-side">
        <div className="card">
          <div className="card-head"><h2>Water balance, {FY.label}</h2><span className="small muted">Check meter gap {wb.reconciliationGapPct}%</span></div>
          <BalanceDiagram label={`Water balance, ${f.name}, ${FY.label}`} sources={wb.withdrawalBySource.map((s) => ({ name: s.name, kl: s.kl }))} discharge={wb.discharge} consumption={wb.consumption} recycled={wb.recycled} />
          <p className="small muted" style={{ marginTop: 8 }}>{wb.method}</p>
        </div>
        <div className="card">
          <h2 style={{ fontSize: 19, marginBottom: 10 }}>Year on year, 1–15 Dec</h2>
          <table>
            <tbody>
              <tr><td>Withdrawal</td><td className="num">{nf(cmp.current.withdrawal)} kL</td><td className="num">{cmp.change.withdrawalPct! > 0 ? "+" : ""}{cmp.change.withdrawalPct}%</td></tr>
              <tr><td>Consumption</td><td className="num">{nf(cmp.current.consumption)} kL</td><td className="num">{cmp.change.consumptionPct! > 0 ? "+" : ""}{cmp.change.consumptionPct}%</td></tr>
              <tr><td>Discharge</td><td className="num">{nf(cmp.current.discharge)} kL</td><td className="num">{cmp.change.dischargePct! > 0 ? "+" : ""}{cmp.change.dischargePct}%</td></tr>
              <tr><td>Readings received</td><td className="num">{(cmp.current.completeness * 100).toFixed(1)}%</td><td className="num muted">{(cmp.previous.completeness * 100).toFixed(1)}%</td></tr>
            </tbody>
          </table>
          {cmp.current.completeness < 0.9 && <div className="callout red small" style={{ marginTop: 12 }}>Fewer than 90% of expected readings arrived this period. Treat the comparison as indicative only.</div>}
          <p className="small muted" style={{ marginTop: 12 }}>Against 1–15 Dec 2025 so the season matches. Production-driven changes show up in intensity, not just volume.</p>
        </div>
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head"><h2>Withdrawal by source</h2><span className="small muted">kL per month, Apr 2025 to Dec 2026 (to the 15th)</span></div>
          <StackedBars rows={months.map((m) => ({ ...m, x: mon(m.month) }))} keys={keys} unit="kL" label={`Monthly withdrawal by source, ${f.name}`} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Consumption intensity</h2><span className="small muted">{f.productionUnit === "t" ? "kL per tonne" : `kL per ${f.productionUnit}`}, monthly</span></div>
          <LineChart series={[{ name: "Intensity", points: intensityByMonth }]} unit={f.productionUnit === "t" ? "kL/t" : `kL/${f.productionUnit}`} label={`Monthly consumption intensity, ${f.name}`} xTicks={7} height={250} />
        </div>
      </div>
    </>
  );
}
