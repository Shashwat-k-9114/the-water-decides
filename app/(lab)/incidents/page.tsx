import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { IncidentList } from "@/components/IncidentList";
import { CANONICAL } from "@/lib/data/generate";
import { LIFECYCLE } from "@/lib/domain/actions";

export const metadata: Metadata = { title: "Incidents & Alerts" };
export default function Incidents() {
  return (
    <>
      <PageHead eyebrow="Incidents & Alerts" title="Every alert, from detection to verified resolution" lede={<>Lifecycle: {LIFECYCLE.join(" → ")}. Nothing closes without verification, by telemetry where a sensor exists and by manual review where it does not. One record is kept as normal operational variation, to show the system telling the difference.</>} />
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Detection rules used in this dataset</h3>
        <ul className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
          <li><b>Detection:</b> {CANONICAL.rules.detection}</li>
          <li><b>Alerting:</b> {CANONICAL.rules.alert}</li>
          <li><b>Verification:</b> {CANONICAL.rules.verification}</li>
        </ul>
      </div>
      <div className="card flush"><IncidentList /></div>
    </>
  );
}
