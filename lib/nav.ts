export interface NavItem { href: string; label: string; icon: string }
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Operate", items: [
    { href: "/overview", label: "Executive Overview", icon: "LayoutDashboard" },
    { href: "/facilities", label: "Facilities", icon: "Factory" },
    { href: "/intelligence", label: "Water Intelligence", icon: "Waves" },
    { href: "/twin", label: "Digital Twin", icon: "Workflow" },
    { href: "/assistant", label: "AI Intelligence", icon: "Sparkles" },
  ] },
  { group: "Respond", items: [
    { href: "/incidents", label: "Incidents & Alerts", icon: "Siren" },
    { href: "/comms", label: "Operator Communications", icon: "MessagesSquare" },
    { href: "/work-orders", label: "Work Orders", icon: "ClipboardList" },
  ] },
  { group: "Report & govern", items: [
    { href: "/disclosures", label: "Sustainability & Disclosures", icon: "FileBarChart" },
    { href: "/integrations", label: "Enterprise Integrations", icon: "Cable" },
    { href: "/audit", label: "Audit & Evidence", icon: "ShieldCheck" },
    { href: "/evaluation", label: "AI Evaluation", icon: "FlaskConical" },
  ] },
  { group: "About", items: [
    { href: "/engineering", label: "Engineering deep dive", icon: "Cpu" },
    { href: "/guide", label: "Demo Guide", icon: "Compass" },
    { href: "/settings", label: "Settings", icon: "Settings" },
  ] },
];
export const BOTTOM = ["/overview", "/assistant", "/incidents", "/twin", "/disclosures"] as const;
