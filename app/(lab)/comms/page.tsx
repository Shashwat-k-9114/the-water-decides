import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Comms } from "@/components/Comms";
export const metadata: Metadata = { title: "Operator Communications" };
export default function CommsPage() {
  return (
    <>
      <PageHead eyebrow="Operator Communications · INC-0412" title="The message that reached the night shift" lede="Replay the 2:22 a.m. alert in English, Hindi, Kannada or Tamil through a simulated messaging channel. Play the operator: tap to acknowledge, then report the fix." />
      <Comms />
    </>
  );
}
