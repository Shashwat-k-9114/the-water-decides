import Link from "next/link";
import type { Metadata } from "next";
import { FACILITIES } from "@/lib/data/facilities";
import { FY } from "@/lib/data/generate";
import { totals, intensity, dataQuality } from "@/lib/domain/calc";
import { PageHead, nf } from "@/components/ui";

export const metadata: Metadata = { title: "Facilities" };

export default function Facilities() {
  const dq = dataQuality();
  return (
    <>
      <PageHead eyebrow="Five fictional sites" title="Facilities" lede={`Each facility has its own sources, meters, process areas and production unit. Intensities use different units by sector, so they are compared against each site's own history, never across sectors. Totals are ${FY.label}.`} />
      <div className="grid g2">
        {FACILITIES.map((f) => {
          const t = totals(f.id, FY.start, FY.end);
          const it = intensity(f.id, FY.start, FY.end);
          const q = dq.find((d) => d.facilityId === f.id)!;
          return (
            <Link key={f.id} href={`/facilities/${f.id}`} className="card" style={{ textDecoration: "none", color: "var(--body)" }}>
              <div className="card-head"><h2>{f.name}</h2><span className="tag">{f.id}</span></div>
              <div className="small muted">{f.sector} · {f.location}</div>
              <div className="grid g3" style={{ marginTop: 14, gap: 10 }}>
                <div><div className="small muted">Withdrawn</div><div className="mono" style={{ color: "var(--txt)" }}>{nf(t.withdrawal)} kL</div></div>
                <div><div className="small muted">Consumed</div><div className="mono" style={{ color: "var(--txt)" }}>{nf(t.consumption)} kL</div></div>
                <div><div className="small muted">Intensity</div><div className="mono" style={{ color: "var(--txt)" }}>{it.consumptionIntensity} <span className="small muted">{it.unit.replace("kL per ", "kL/")}</span></div></div>
              </div>
              <div className="row small" style={{ marginTop: 12 }}>
                <span className="tag">{f.meters.length} meters</span>
                <span className="tag">{f.sources.map((s) => s.type.replace("_", " ")).join(" + ")}</span>
                {q.meters.map((m) => <span key={m.id} className="tag amber">{m.id} {m.health}</span>)}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
