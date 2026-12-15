import type { Metadata } from "next";
import { Tour } from "@/components/Tour";
import { replayData } from "@/lib/domain/replay";
export const metadata: Metadata = { title: "Executive tour" };
export default function Page() { return <Tour d={replayData()} />; }
