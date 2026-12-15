import type { ToolTrace } from "../tools/registry";

export type ExecMode = "live" | "local" | "guided";

export interface Claim {
  text: string;
  level: "high" | "medium" | "low" | "calculated" | "refused";
  basis: string;
}

export interface AskResult {
  mode: ExecMode;
  /** Shown to the visitor. Never says "AI" when mode is local or guided. */
  modeLabel: string;
  answer: string[]; // paragraphs
  claims: Claim[];
  traces: ToolTrace[];
  followUps: string[];
  refused?: boolean;
  notice?: string; // e.g. why live AI fell back
  intent?: string;
  model?: string;
  latencyMs: number;
}

export const MODE_LABEL: Record<ExecMode, string> = {
  live: "Live AI: a language model chose the tools and wrote this answer",
  local: "Local analytical mode: rule-based intent matching and deterministic calculations (no language model)",
  guided: "Guided demonstration: a pre-scripted walkthrough using the same calculations",
};
