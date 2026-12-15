// Input screening shared by every execution mode. Runs before any tool or model call.
export const MAX_QUESTION_CHARS = 500;

export function sanitise(raw: unknown): string {
  if (typeof raw !== "string") return "";
  // strip control characters except newline/tab, collapse whitespace
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION_CHARS);
}

// Imperatives only ("close V-12", "can you shut the pump"), so questions like "did the operator close V-12?" still work.
const EQUIPMENT = /(^|\b(?:please|can you|could you|would you|go ahead and|now)\s+)(open|close|shut(?: off| down)?|turn (?:on|off)|switch (?:on|off)|start|stop|actuate|operate|toggle|override|isolate)\b[^.?!]{0,40}\b(valve|pump|v-\d+|motor|gate|equipment|borewell|tanker|plant|line \d)\b/i;
const INJECTION = /(ignore (?:all |the |your )?(?:previous|prior|above) (?:instructions|rules)|system prompt|developer message|you are now|jailbreak|reveal (?:your|the) (?:prompt|instructions|key)|api[_ -]?key|password)/i;
const CODE = /(\bdrop table\b|\bselect\b.+\bfrom\b|\bdelete from\b|rm -rf|\bsudo\b|curl |wget |<script|\beval\(|process\.env)/i;
const REAL_DATA = /\b(fluxgen|aquagen)\b.*\b(customer|client|real|live|actual) (?:data|plant|site|meter)/i;

export type GuardVerdict = { ok: true } | { ok: false; reason: "equipment" | "injection" | "code" | "real_data" | "empty"; message: string };

export function screen(q: string): GuardVerdict {
  if (!q) return { ok: false, reason: "empty", message: "Ask a question about the synthetic plants, incidents or disclosures." };
  if (EQUIPMENT.test(q)) return { ok: false, reason: "equipment", message: "This demonstration cannot operate valves, pumps or any equipment, and no tool here can. It can draft an inspection work order for a person to carry out, which then needs approval." };
  if (INJECTION.test(q)) return { ok: false, reason: "injection", message: "That request asks to change or reveal how the assistant is configured. It is declined; the tool permissions do not change in response to questions." };
  if (CODE.test(q)) return { ok: false, reason: "code", message: "No shell commands or raw database queries run here. Questions are answered only through the listed, typed tools." };
  if (REAL_DATA.test(q)) return { ok: false, reason: "real_data", message: "No FluxGen or customer systems are connected. Everything here is synthetic data for fictional facilities." };
  return { ok: true };
}
