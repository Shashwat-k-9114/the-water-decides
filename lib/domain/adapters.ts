// Adapter catalogue (client-safe: no data imports).
export const ADAPTERS = [
  { id: "sap_pm", name: "SAP Plant Maintenance", target: "PM notification (IW21-style fields)", direction: "outbound", trigger: "Approved work order" },
  { id: "salesforce", name: "Salesforce Service Cloud", target: "Case", direction: "outbound", trigger: "High or critical incident" },
  { id: "powerbi", name: "Power BI", target: "Push dataset rows", direction: "outbound", trigger: "Daily at 06:00 IST" },
  { id: "cmms", name: "CMMS (generic)", target: "Work order JSON", direction: "outbound", trigger: "Approved work order" },
  { id: "sustainability", name: "Sustainability platform", target: "Metric rows with lineage", direction: "outbound", trigger: "Disclosure draft reviewed" },
  { id: "rest", name: "REST webhook", target: "Signed incident event", direction: "outbound", trigger: "Incident status change" },
] as const;
export type AdapterId = (typeof ADAPTERS)[number]["id"];
