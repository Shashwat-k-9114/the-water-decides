import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { SettingsPanel } from "@/components/SettingsPanel";
export const metadata: Metadata = { title: "Settings" };
export default function Page() {
  return (<><PageHead eyebrow="Settings" title="Role, live AI and reset" /><SettingsPanel /></>);
}
