import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Disclosures } from "@/components/Disclosures";
export const metadata: Metadata = { title: "Sustainability & Disclosures" };
export default function Page() {
  return (
    <>
      <PageHead eyebrow="Sustainability & Disclosures" title="From meters to a disclosure draft, with lineage" lede="Withdrawal by source, discharge, consumption and intensity, built the way SEBI's BRSR Core and GRI 303 define them. The PPP-adjusted intensity per rupee is shown as missing rather than guessed. Nothing here is a compliance determination or third-party assurance." />
      <Disclosures />
    </>
  );
}
