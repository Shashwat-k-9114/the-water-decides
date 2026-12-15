"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Send, FileSearch, X } from "lucide-react";
import { useStore } from "@/lib/state/store";
import { ROLES } from "@/lib/tools/policy";
import type { AskResult } from "@/lib/engine/types";
import type { ToolTrace } from "@/lib/tools/registry";

const SUGGESTED = [
  "What happened on Line 3 last night?",
  "How much water was lost, and how was it calculated?",
  "Is the V-12 cause confirmed?",
  "What did the incident cost?",
  "Which incidents are still unresolved?",
  "Which meters can't be trusted right now?",
  "Show the BRSR disclosure draft for Sample Dairy.",
  "Compare this month with last month for Sample Dairy.",
  "Summarise the incident in Kannada.",
  "Draft a work order to inspect V-12.",
  "Close V-12 now.",
];

interface Turn { id: string; q: string; r?: AskResult; error?: string }

export function EvidenceDrawer({ traces, onClose }: { traces: ToolTrace[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); prev?.focus(); };
  }, [onClose]);
  return (
    <>
      <div className="drawer-scrim" onClick={onClose} aria-hidden />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="ev-title" ref={ref} tabIndex={-1}>
        <div className="row" style={{ justifyContent: "space-between" }}><h2 id="ev-title">Evidence</h2><button className="btn ghost sm" onClick={onClose} aria-label="Close evidence"><X aria-hidden /></button></div>
        <p className="small muted">Every tool call behind this answer: inputs after validation, the datasets read, the method, timing and the exact output the answer was written from.</p>
        {traces.length === 0 && <div className="empty">No tools were called. The request was screened before any tool ran.</div>}
        {traces.map((t, k) => (
          <div key={t.id} className="card" style={{ marginTop: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}><b className="mono" style={{ color: "var(--txt)" }}>{k + 1}. {t.tool}</b><span className={`tag ${t.ok ? "green" : "red"}`}>{t.ok ? "ok" : t.error?.code}</span></div>
            <div className="small muted" style={{ marginTop: 6 }}>Datasets: {t.datasets.join(", ") || "none"}{t.units ? ` · Units: ${t.units}` : ""} · {t.durationMs} ms · trace {t.id}</div>
            {t.method && <div className="small" style={{ marginTop: 6 }}>Method: {t.method}</div>}
            {t.error && <div className="small lvl-low" style={{ marginTop: 6 }}>{t.error.message}</div>}
            <details style={{ marginTop: 8 }}><summary className="small">Input</summary><pre className="code">{JSON.stringify(t.args, null, 2)}</pre></details>
            {t.ok && <details><summary className="small">Output</summary><pre className="code">{JSON.stringify(t.output, null, 2)}</pre></details>}
          </div>
        ))}
      </div>
    </>
  );
}

export function Assistant() {
  const { role, sessionId, accessCode, log, act } = useStore();
  const params = useSearchParams();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"local" | "live">("local");
  const [live, setLive] = useState(false);
  const [drawer, setDrawer] = useState<ToolTrace[] | null>(null);
  const asked = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { fetch("/api/health").then((r) => r.json()).then((j) => setLive(!!j.liveAi?.configured)).catch(() => setLive(false)); }, []);
  useEffect(() => { if (live && accessCode) setMode("live"); }, [live, accessCode]);

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    const id = Math.random().toString(36).slice(2);
    setTurns((t) => [...t, { id, q: text }]);
    setQ(""); setBusy(true);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: text, role, mode, accessCode: mode === "live" ? accessCode : undefined, sessionId }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error?.message ?? "Request failed");
      const r = j as AskResult;
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, r } : x)));
      log({ kind: "ask", actor: ROLES[role].label, summary: `${r.mode === "live" ? "Live AI" : r.mode === "guided" ? "Guided" : "Local analytical"} answer${r.refused ? " (refused)" : ""}: ${r.traces.map((x) => x.tool).join(", ") || "no tools"}`, outcome: r.refused ? "denied" : "allowed", detail: { question: text, traces: r.traces.map((x) => ({ tool: x.tool, ok: x.ok, error: x.error?.code })) } });
      r.traces.forEach((tr) => log({ kind: "tool", actor: r.mode === "live" ? "model" : "local engine", summary: `${tr.tool} ${tr.ok ? "ok" : `blocked (${tr.error?.code})`} in ${tr.durationMs} ms`, outcome: tr.ok ? "allowed" : "denied", detail: { args: tr.args, trace: tr.id } }));
    } catch (e) {
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, error: e instanceof Error ? e.message : "Something went wrong." } : x)));
    } finally {
      setBusy(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    }
  };

  useEffect(() => {
    const p = params.get("q");
    if (p && !asked.current) { asked.current = true; ask(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const createDraft = async (r: AskResult) => {
    const tr = r.traces.find((t) => t.tool === "draft_work_order" && t.ok);
    const d = (tr?.output as { draft?: { facilityId: string; incidentId: string; equipment: string; title: string; priority: "P1" | "P2" | "P3" } })?.draft;
    if (!d) return;
    const res = await act({ type: "workorder.create", facilityId: d.facilityId, incidentId: d.incidentId, equipment: d.equipment, title: d.title, priority: d.priority, origin: "ai_draft" });
    alertOnce(res.ok ? "Draft added to Work Orders. It still needs approval." : `Blocked: ${res.message}`);
  };
  const [toast, setToast] = useState<string | null>(null);
  const alertOnce = (s: string) => { setToast(s); setTimeout(() => setToast(null), 3500); };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row" role="radiogroup" aria-label="Execution mode">
        <button className="btn sm" role="radio" aria-checked={mode === "local"} onClick={() => setMode("local")} style={mode === "local" ? { borderColor: "var(--teal)", color: "var(--teal)" } : undefined}>Local analytical</button>
        <button className="btn sm" role="radio" aria-checked={mode === "live"} onClick={() => setMode("live")} disabled={!live || !accessCode} style={mode === "live" ? { borderColor: "var(--violet)", color: "var(--violet)" } : undefined}>Live AI</button>
        <span className="small muted">{!live ? "Live AI is not configured on this deployment." : !accessCode ? <>Live AI needs an access code: <Link href="/settings">Settings</Link>.</> : "Live AI uses a language model that may only act through the tools below."}</span>
      </div>
      {turns.length === 0 && (
        <div className="card">
          <h3>Try a question</h3>
          <p className="small muted" style={{ margin: "6px 0 12px" }}>Answers name their mode, show every tool call in an evidence drawer, and grade claims by documented criteria. Your role is <b>{ROLES[role].label}</b>; the tools enforce its scope.</p>
          <div className="chips">{SUGGESTED.map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}</div>
        </div>
      )}
      <div className="chat" aria-live="polite">
        {turns.map((t) => (
          <div key={t.id} className="stack" style={{ gap: 10 }}>
            <div className="msg user">{t.q}</div>
            {!t.r && !t.error && <div className="msg muted" role="status">Working through the tools…</div>}
            {t.error && <div className="msg"><span className="lvl-low">{t.error}</span></div>}
            {t.r && (
              <div className="msg answer">
                <div className="mode" data-mode={t.r.mode} style={{ marginBottom: 10 }}><span className="dot" aria-hidden />{t.r.modeLabel}{t.r.model ? ` · ${t.r.model}` : ""}</div>
                {t.r.notice && <div className="callout amber small" style={{ marginBottom: 10 }}>{t.r.notice}</div>}
                {t.r.answer.map((p, k) => <p key={k} lang={/[ऀ-ॿ]/.test(p) ? "hi" : /[ಀ-೿]/.test(p) ? "kn" : /[஀-௿]/.test(p) ? "ta" : undefined}>{p}</p>)}
                {t.r.claims.length > 0 && (
                  <ul className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }} aria-label="Claims and evidence levels">
                    {t.r.claims.map((c, k) => <li key={k}><b className={`lvl-${c.level}`}>{c.level.toUpperCase()}</b> · {c.text} <span className="muted">· {c.basis}</span></li>)}
                  </ul>
                )}
                <div className="meta">
                  <button className="btn sm" onClick={() => setDrawer(t.r!.traces)}><FileSearch aria-hidden />Evidence · {t.r.traces.length} tool call{t.r.traces.length === 1 ? "" : "s"}</button>
                  {t.r.traces.some((x) => x.tool === "draft_work_order" && x.ok) && <button className="btn sm primary" onClick={() => createDraft(t.r!)}>Add draft to Work Orders</button>}
                  <span className="small muted">{t.r.latencyMs} ms</span>
                </div>
                {t.r.followUps.length > 0 && <div className="chips" style={{ marginTop: 10 }}>{t.r.followUps.map((f) => <button key={f} className="chip" onClick={() => ask(f)}>{f}</button>)}</div>}
              </div>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <label htmlFor="q" className="sr-only">Ask about the synthetic plants</label>
        <textarea id="q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} rows={1} placeholder="Ask about incidents, water balance, disclosures…" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(q); } }} />
        <button className="btn primary" type="submit" disabled={busy || !q.trim()} aria-label="Ask"><Send aria-hidden /></button>
      </form>
      <p className="small muted">Questions are not stored on the server. A summary of each answer is kept in this browser&apos;s audit log until you reset the demo.</p>
      {drawer && <EvidenceDrawer traces={drawer} onClose={() => setDrawer(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
