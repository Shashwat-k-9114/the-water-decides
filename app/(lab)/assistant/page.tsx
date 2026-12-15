import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Assistant } from "@/components/Assistant";

export const metadata: Metadata = { title: "AI Intelligence" };
export default function AssistantPage() {
  return (
    <>
      <PageHead eyebrow="AI Intelligence · governed tools" title="Ask the plant" lede="Every number comes from a typed, permission-checked tool, never from the model's arithmetic. When no model is available, local analytical mode answers the same questions with the same tools and says so." />
      <Suspense fallback={<div className="empty">Loading…</div>}><Assistant /></Suspense>
    </>
  );
}
