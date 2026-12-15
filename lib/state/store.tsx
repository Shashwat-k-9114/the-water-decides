"use client";
// Per-browser demo state. Lives in localStorage on this device only; nothing is sent to a database.
// The server validates every state-changing action (role, scope, lifecycle) via /api/actions.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SEED_INCIDENTS, SEED_WORK_ORDERS } from "../data/generate";
import type { Incident, IncidentStatus, WorkOrder } from "../data/types";
import { DEFAULT_ROLE, ROLES, type Role } from "../tools/policy";
import type { Action, ActionResult } from "../domain/actions";

export interface AuditEntry { id: string; at: string; kind: "tool" | "action" | "ask" | "integration" | "system"; actor: string; summary: string; outcome: "allowed" | "denied" | "info" | "error"; detail?: unknown }
export interface CommsMsg { id: string; incidentId: string; dir: "in" | "out"; lang: string; text: string; at: string; transport: "mock-whatsapp" | "mock-sms" | "mock-email" }

interface State {
  v: 3;
  role: Role;
  sessionId: string;
  incidents: Incident[];
  workOrders: WorkOrder[];
  audit: AuditEntry[];
  comms: CommsMsg[];
  delivered: string[];
  reviewed: string[]; // facility ids whose disclosure draft was marked reviewed
  tourStep: number;
}
const KEY = "twd-state-v3";
const rid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const fresh = (): State => ({ v: 3, role: DEFAULT_ROLE, sessionId: rid(), incidents: structuredClone(SEED_INCIDENTS), workOrders: structuredClone(SEED_WORK_ORDERS), audit: [{ id: rid(), at: new Date().toISOString(), kind: "system", actor: "system", summary: "Demo state created from seeded synthetic data.", outcome: "info" }], comms: [], delivered: [], reviewed: [], tourStep: 0 });

interface Ctx extends State {
  ready: boolean;
  setRole: (r: Role) => void;
  log: (e: Omit<AuditEntry, "id" | "at">) => void;
  act: (a: Action) => Promise<ActionResult>;
  addComms: (m: Omit<CommsMsg, "id">) => void;
  markDelivered: (key: string) => void;
  setTourStep: (n: number) => void;
  reset: () => void;
  accessCode: string;
  setAccessCode: (c: string) => void;
}
const C = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(fresh);
  const [ready, setReady] = useState(false);
  const [accessCode, setCode] = useState("");
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as State;
        // Hydrating from browser storage after mount is synchronisation with an external system.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (p.v === 3 && p.role in ROLES) setS(p);
      }
      setCode(sessionStorage.getItem("twd-live-code") ?? "");
    } catch { /* storage unavailable: run in memory */ }
    loaded.current = true;
    setReady(true);
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem(KEY, JSON.stringify({ ...s, audit: s.audit.slice(0, 300) })); } catch { /* ignore */ }
  }, [s]);

  const log = useCallback((e: Omit<AuditEntry, "id" | "at">) => setS((p) => ({ ...p, audit: [{ ...e, id: rid(), at: new Date().toISOString() }, ...p.audit].slice(0, 300) })), []);

  const act = useCallback(async (a: Action): Promise<ActionResult> => {
    let res: ActionResult;
    try {
      const r = await fetch("/api/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role: s.role, action: a }) });
      const j = await r.json();
      res = r.ok ? j : { ok: false, code: j.error?.code ?? "error", message: j.error?.message ?? "Request failed", audit: { action: a.type, role: s.role, roleLabel: ROLES[s.role].label, outcome: "denied", detail: j.error?.message ?? "" } };
    } catch {
      res = { ok: false, code: "network", message: "Could not reach the server.", audit: { action: a.type, role: s.role, roleLabel: ROLES[s.role].label, outcome: "denied", detail: "network" } };
    }
    setS((p) => {
      const audit: AuditEntry = { id: rid(), at: new Date().toISOString(), kind: "action", actor: ROLES[p.role].label, summary: res.audit.detail || res.message, outcome: res.ok ? "allowed" : "denied", detail: a };
      let next: State = { ...p, audit: [audit, ...p.audit].slice(0, 300) };
      if (!res.ok) return next;
      const now = "2026-12-16T" + new Date().toTimeString().slice(0, 5);
      if (a.type === "incident.transition") {
        next = { ...next, incidents: p.incidents.map((i) => (i.id === a.incidentId ? { ...i, status: a.to as IncidentStatus, resolvedAt: a.to === "Resolved" ? now : i.resolvedAt, events: [...i.events, { t: now, actor: ROLES[p.role].label + " (demo)", kind: "approval" as const, text: a.note || `Status changed to ${a.to}.`, status: a.to as IncidentStatus }] } : i)) };
      }
      if (a.type === "workorder.create") {
        const id = `WO-${2210 + p.workOrders.length}`;
        next = { ...next, workOrders: [{ id, facilityId: a.facilityId, incidentId: a.incidentId, title: a.title, equipment: a.equipment, priority: a.priority, assignee: "Unassigned", status: "Draft", origin: a.origin, createdAt: now, notes: a.origin === "ai_draft" ? "Drafted from an assistant answer. Needs approval." : "", history: [{ t: now, actor: ROLES[p.role].label, text: "Draft created." }] }, ...p.workOrders] };
      }
      if (a.type === "workorder.decide") {
        next = { ...next, workOrders: p.workOrders.map((w) => (w.id === a.workOrderId ? { ...w, status: a.to, history: [...w.history, { t: now, actor: ROLES[p.role].label, text: `${a.from} → ${a.to}${a.note ? `: ${a.note}` : ""}` }] } : w)) };
      }
      if (a.type === "disclosure.approve") next = { ...next, reviewed: Array.from(new Set([...p.reviewed, a.facilityId])) };
      return next;
    });
    return res;
  }, [s.role]);

  const value = useMemo<Ctx>(() => ({
    ...s, ready, accessCode, log, act,
    setRole: (r) => setS((p) => ({ ...p, role: r, audit: [{ id: rid(), at: new Date().toISOString(), kind: "system" as const, actor: "visitor", summary: `Demo role switched to ${ROLES[r].label}. (A demo switcher, not authentication.)`, outcome: "info" as const }, ...p.audit] })),
    addComms: (m) => setS((p) => ({ ...p, comms: [...p.comms, { ...m, id: rid() }] })),
    markDelivered: (k) => setS((p) => ({ ...p, delivered: Array.from(new Set([...p.delivered, k])) })),
    setTourStep: (n) => setS((p) => ({ ...p, tourStep: n })),
    reset: () => { try { localStorage.removeItem(KEY); sessionStorage.removeItem("twd-live-code"); } catch { /* ignore */ } setCode(""); setS(fresh()); },
    setAccessCode: (c) => { setCode(c); try { if (c) sessionStorage.setItem("twd-live-code", c); else sessionStorage.removeItem("twd-live-code"); } catch { /* ignore */ } },
  }), [s, ready, accessCode, log, act]);

  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useStore() {
  const c = useContext(C);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}
