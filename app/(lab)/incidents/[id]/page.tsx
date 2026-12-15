import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SEED_INCIDENTS, CANONICAL } from "@/lib/data/generate";
import { excessFlow, assessCanonicalEvidence, EVIDENCE_CRITERIA, estimateCost } from "@/lib/domain/calc";
import { replayData } from "@/lib/domain/replay";
import { PageHead, nf } from "@/components/ui";
import { IncidentDetail } from "@/components/IncidentDetail";
import { ReplayPanel } from "@/components/Replay";
import { IncidentExports } from "@/components/Exports";

export function generateStaticParams() { return SEED_INCIDENTS.map((i) => ({ id: i.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> { const { id } = await params; return { title: id }; }

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const seed = SEED_INCIDENTS.find((i) => i.id === id);
  if (!seed) notFound();
  const canonical = id === CANONICAL.incidentId;
  const ex = canonical ? excessFlow() : null;
  return (
    <>
      <PageHead eyebrow={`Incident ${seed.id}`} title={seed.title}>
        {canonical && <Link className="btn" href="/assistant?q=Is%20the%20V-12%20cause%20confirmed%3F">Ask: is the cause confirmed?</Link>}
      </PageHead>
      <IncidentDetail id={id}>
        {canonical && ex && (
          <>
            <div className="card">
              <div className="card-head"><h2>Replay the night</h2><span className="small muted">FM-07, minute data, IST</span></div>
              <ReplayPanel d={replayData()} compact />
            </div>
            <div className="grid g2">
              <div className="card">
                <h3>How the {nf(ex.excessKl, 2)} kL was calculated</h3>
                <p className="small" style={{ marginTop: 8 }}>{ex.method}</p>
                <p className="small">Baseline {ex.baselineM3h} m³/h. {ex.baselineMethod}</p>
                <p className="small">{ex.minutes} readings in the window. Cost at the synthetic blended tariff: ₹{nf(estimateCost("SD-02", ex.excessKl).costInr)}.</p>
                <details className="data"><summary>All {ex.minutes} minutes</summary>
                  <div className="table-wrap" tabIndex={0} style={{ maxHeight: 280, overflowY: "auto" }}><table><thead><tr><th>Minute</th><th className="num">Flow m³/h</th><th className="num">Excess kL</th></tr></thead><tbody>{ex.rows.map((r) => <tr key={r.t}><td className="mono">{r.t.slice(11)}</td><td className="num">{r.flow.toFixed(2)}</td><td className="num">{r.excessKl.toFixed(4)}</td></tr>)}<tr><td><b>Total</b></td><td /><td className="num"><b>{ex.excessKl}</b></td></tr></tbody></table></div>
                </details>
              </div>
              <div className="card">
                <h3>Evidence, graded by documented criteria</h3>
                <ul className="small" style={{ paddingLeft: 18, marginTop: 8 }}>
                  {assessCanonicalEvidence().map((c) => <li key={c.claim}><b className={`lvl-${c.level}`}>{c.level.toUpperCase()}</b> · {c.claim}. <span className="muted">{c.basis}</span></li>)}
                </ul>
                <details className="data"><summary>Criteria</summary><ul className="small" style={{ paddingLeft: 18 }}><li>High: {EVIDENCE_CRITERIA.high}</li><li>Medium: {EVIDENCE_CRITERIA.medium}</li><li>Low: {EVIDENCE_CRITERIA.low}</li></ul></details>
              </div>
            </div>
            <IncidentExports />
          </>
        )}
      </IncidentDetail>
    </>
  );
}
