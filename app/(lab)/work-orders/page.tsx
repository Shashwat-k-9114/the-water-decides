import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { WorkOrders } from "@/components/WorkOrders";
export const metadata: Metadata = { title: "Work Orders" };
export default function Page() {
  return (
    <>
      <PageHead eyebrow="Work Orders" title="Drafts need a person's approval" lede="The assistant can draft an inspection; only a Plant Head, Maintenance Engineer or Administrator can approve it. Operators and Auditors are refused by the server, not just hidden buttons. Try it by switching role." />
      <WorkOrders />
    </>
  );
}
