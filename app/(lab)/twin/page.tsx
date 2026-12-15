import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Twin } from "@/components/Twin";
import { replayData } from "@/lib/domain/replay";

export const metadata: Metadata = { title: "Digital Twin" };
export default function TwinPage() {
  return (
    <>
      <PageHead eyebrow="Digital Twin · Sample Dairy, Unit 2" title="The plant at 2:14 a.m." lede="A schematic of the fictional dairy driven by its minute-level telemetry. Play the night forward and watch Line 3. Select a meter to see what it measures. Animated pipes show flow; amber means abnormal." />
      <Twin d={replayData("01:50", "03:10")} />
    </>
  );
}
