"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, Factory, Waves, Workflow, Sparkles, Siren, MessagesSquare, ClipboardList, FileBarChart, Cable, ShieldCheck, FlaskConical, Cpu, Compass, Settings, Menu, Circle } from "lucide-react";
import { NAV, BOTTOM } from "@/lib/nav";
import { useStore } from "@/lib/state/store";
import { ROLES, type Role } from "@/lib/tools/policy";

const ICONS = { LayoutDashboard, Factory, Waves, Workflow, Sparkles, Siren, MessagesSquare, ClipboardList, FileBarChart, Cable, ShieldCheck, FlaskConical, Cpu, Compass, Settings } as const;
const icon = (n: string) => { const C = ICONS[n as keyof typeof ICONS] ?? Circle; return <C aria-hidden />; };
const ALL = NAV.flatMap((g) => g.items);
const SHORT: Record<string, string> = { "/overview": "Overview", "/assistant": "Ask", "/incidents": "Incidents", "/twin": "Twin", "/disclosures": "Reports" };

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  // The drawer remembers which page it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);
  const { role, setRole } = useStore();
  const [live, setLive] = useState<{ configured: boolean } | null>(null);
  useEffect(() => { fetch("/api/health").then((r) => r.json()).then((j) => setLive(j.liveAi)).catch(() => setLive({ configured: false })); }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const active = (h: string) => path === h || path.startsWith(h + "/");
  const current = ALL.find((i) => active(i.href));

  return (
    <div className="shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden />}
      <aside className="sidebar" data-open={open} aria-label="Primary">
        <Link href="/" className="brand"><b>The Water Decides</b><span>Interactive Intelligence Lab</span></Link>
        <nav className="nav">
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="nav-group">{g.group}</div>
              {g.items.map((i) => <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}>{icon(i.icon)}{i.label}</Link>)}
            </div>
          ))}
        </nav>
        <div className="small muted" style={{ padding: "0 10px" }}>Synthetic data. Independent portfolio project by <a href="https://shashwatkashyap.com" target="_blank" rel="noopener noreferrer">Shashwat Kashyap</a>.</div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="btn ghost sm menu-btn" onClick={() => setOpen(true)} aria-label="Open navigation" aria-expanded={open}><Menu aria-hidden /></button>
          <span className="small muted crumb" aria-hidden>{current?.label}</span>
          <span className="spacer" />
          <span className="mode" data-mode={live?.configured ? "live" : "local"} title="Which execution modes this deployment offers">
            <span className="dot" aria-hidden />
            <span className="long">{live === null ? "Checking modes…" : live.configured ? "Live AI available with access code · Local mode on" : "Local analytical mode · Live AI not configured"}</span><span className="short">{live?.configured ? "Live AI + local" : "Local mode"}</span>
          </span>
          <label className="row small muted role-pick" style={{ gap: 6 }}>
            <span>Demo role</span>
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Demo role (not authentication)">
              {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
        </header>
        <main id="main" className="content" tabIndex={-1}>{children}</main>
        <footer className="disclosure-strip" aria-label="Disclosures">
          <span><b>Synthetic data.</b> Fictional facilities, people and readings.</span>
          <span><b>Not connected</b> to FluxGen or any customer system.</span>
          <span><b>Cannot operate equipment.</b></span>
          <span><b>AI output needs human verification.</b></span>
          <span>Independent portfolio project, not an official FluxGen product. <Link href="/guide#about">About</Link></span>
        </footer>
      </div>
      <nav className="bottom-nav" aria-label="Quick">
        {BOTTOM.map((h) => { const i = ALL.find((x) => x.href === h)!; return <Link key={h} href={h} aria-current={active(h) ? "page" : undefined}>{icon(i.icon)}<span>{SHORT[h]}</span></Link>; })}
      </nav>
    </div>
  );
}
