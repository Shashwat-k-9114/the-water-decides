import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Audit } from "@/components/Audit";
export const metadata: Metadata = { title: "Audit & Evidence" };
export default function Page() {
  return (
    <>
      <PageHead eyebrow="Audit & Evidence" title="Who did what, and what was refused" lede="Every question, tool call, approval, refusal and integration run in this session. The log lives in this browser only, so a reviewer sees their own trail. In production it would be an append-only store; here it is honest about being a demo." />
      <Audit />
    </>
  );
}
