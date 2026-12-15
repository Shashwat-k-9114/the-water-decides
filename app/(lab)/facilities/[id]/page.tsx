import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FACILITIES, facilityById } from "@/lib/data/facilities";
import { FY, DATA_END, addDays, SCHEDULES, MAINTENANCE } from "@/lib/data/generate";
import { waterBalance, intensity, dailySeries, dataQuality } from "@/lib/domain/calc";
import { PageHead, Kpi, nf } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { IncidentList } from "@/components/IncidentList";

export function generateStaticParams() { return FACILITIES.map((f) => ({ id: f.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params; return { title: facilityById(id)?.name ?? "Facility" };
}

export default async function Facility({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = facilityById(id);
  if (!f) notFound();
  const wb = waterBalance(f.id, FY.start, FY.end);
  const it = intensity(f.id, FY.start, FY.end);
  const start = addDays(DATA_END, -89);
  const s = dailySeries(f.id, start, DATA_END);
  const q = dataQuality(f.id)[0];
  return (
    <>
      <PageHead eyebrow={`${f.id} · ${f.sector}`} title={f.name} lede={<>{f.location}. <span className="muted">Boundary: {f.boundary}</span></>}>
        {f.id === "SD-02" && <Link className="btn" href="/twin">Open digital twin</Link>}
        <Link className="btn" href={`/assistant?q=${encodeURIComponent(`Show the FY 2025–26 water balance for ${f.shortName}.`)}`}>Ask about this site</Link>
      </PageHead>
      <div className="grid g4">
        <Kpi label={`Withdrawn, ${FY.label}`} value={nf(wb.withdrawal)} unit="kL" note={wb.withdrawalBySource.map((x) => `${x.type.replace("_", " ")} ${nf(x.kl)}`).join(" · ")} />
        <Kpi label="Discharged" value={nf(wb.discharge)} unit="kL" note={f.discharge[0].name} />
        <Kpi label="Consumed" value={nf(wb.consumption)} unit="kL" note="Withdrawal − discharge" />
        <Kpi label="Consumption intensity" value={String(it.consumptionIntensity)} unit={it.unit} note={`${nf(it.production)} ${it.productionLabel}`} />
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h2>Daily withdrawal and consumption, last 90 days</h2><span className="small muted">kL per day</span></div>
        <LineChart series={[{ name: "Withdrawal", points: s.map((d) => ({ x: d.date.slice(5), y: d.withdrawal })) }, { name: "Consumption", points: s.map((d) => ({ x: d.date.slice(5), y: d.consumption })) }]} unit="kL/day" label={`Daily water withdrawal and consumption at ${f.name}, last 90 days`} />
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card flush">
          <div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Meters</h2><span className="small muted">{(q.completenessLast7Days * 100).toFixed(1)}% of readings received, last 7 days</span></div>
          <div className="table-wrap" tabIndex={0}><table>
            <thead><tr><th>Meter</th><th>Measures</th><th>Role</th><th>Health</th><th>Calibrated</th></tr></thead>
            <tbody>{f.meters.map((m) => <tr key={m.id}><td className="mono">{m.id}</td><td className="small">{m.name}</td><td className="small">{m.role}</td><td><span className={`tag ${m.health === "ok" ? "green" : "amber"}`}>{m.health}</span></td><td className="small mono">{m.calibratedOn}</td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Process areas and valves</h3>
            <ul className="small" style={{ paddingLeft: 18 }}>
              {f.areas.map((a) => <li key={a.id}>{a.name}: {a.meterIds.join(", ")}{a.valveIds.length ? `; valves ${a.valveIds.join(", ")}` : ""}</li>)}
            </ul>
            <div className="small">{f.valves.map((v) => <div key={v.id}><span className="mono">{v.id}</span> {v.name}: {v.telemetry ? <span className="lvl-high">position sensed</span> : <span className="lvl-medium">no position sensor</span>}</div>)}</div>
          </div>
          <div className="card">
            <h3>Schedule</h3>
            <ul className="small" style={{ paddingLeft: 18, marginBottom: 8 }}>{SCHEDULES.filter((x) => x.facilityId === f.id).map((x, i) => <li key={i}>{x.area}: {x.kind.toUpperCase()} {x.start}–{x.end}, {x.days}</li>)}</ul>
            <h3>Maintenance</h3>
            <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>{MAINTENANCE.filter((x) => x.facilityId === f.id).map((x, i) => <li key={i}><span className="mono">{x.date}</span> {x.equipment}: {x.text}</li>)}</ul>
          </div>
        </div>
      </div>
      <div className="card flush" style={{ marginTop: 16 }}>
        <div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Incidents at this site</h2></div>
        <IncidentList facilityId={f.id} />
      </div>
    </>
  );
}
