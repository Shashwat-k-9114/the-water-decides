import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Integrations } from "@/components/Integrations";
export const metadata: Metadata = { title: "Enterprise Integrations" };
export default function Page() {
  return (
    <>
      <PageHead eyebrow="Enterprise Integrations · simulated" title="Where the decision has to land" lede="An alert matters when it becomes a maintenance notification, a service case, a dashboard row or a disclosure line. These adapters show the mapping, idempotency and retry behaviour against mock targets. None of them connect to SAP, Salesforce, Power BI or any real system." />
      <Integrations />
    </>
  );
}
