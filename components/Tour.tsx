"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useStore } from "@/lib/state/store";
import { ReplayPanel, type ReplayData } from "./Replay";
import { MESSAGES } from "@/lib/i18n/messages";
import type { AskResult } from "@/lib/engine/types";

type Step = { title: string; kicker: string; body: string; ask?: string; kind?: "replay" | "message" | "decision" | "report" | "end" };
const STEPS: Step[] = [
  { kicker: "Scene 1 · 02:14", title: "The cleaning cycle ends. The water doesn't.", body: "Sample Dairy's Line 3 finishes its nightly clean-in-place at 02:14. Flow at meter FM-07 should fall to about 2 m³/h. Press play.", kind: "replay" },
  { kicker: "Scene 2 · 08:05", title: "The plant head asks what happened.", body: "The answer is assembled from typed tools: the incident timeline, the excess-flow calculation and the evidence grades. Nothing is free text the model made up.", ask: "What happened on Line 3 last night?" },
  { kicker: "Scene 3", title: "How much, exactly?", body: "Eight kilolitres is not a guess. It is thirty one-minute readings, each compared to a baseline computed from the previous thirty nights.", ask: "How much water was lost, and how was it calculated?" },
  { kicker: "Scene 4", title: "Is the cause confirmed?", body: "A system worth trusting says what it doesn't know. V-12 has no position sensor.", ask: "Is the V-12 cause confirmed?" },
  { kicker: "Scene 5 · 02:22", title: "The message that reached the night shift.", body: "In Hindi, because that is what Ramesh reads. One tap to acknowledge.", kind: "message" },
  { kicker: "Scene 6", title: "The decision stays with people.", body: "The system can draft an inspection of V-12. It cannot close a valve, and it cannot approve its own work order.", ask: "Draft a work order to inspect V-12.", kind: "decision" },
  { kicker: "Scene 7", title: "What it changes in the report.", body: "The same records feed the disclosure draft, with lineage on every line and the missing inputs listed instead of guessed.", ask: "Show the BRSR disclosure draft for Sample Dairy.", kind: "report" },
  { kicker: "Credits", title: "Now step inside it.", body: "Everything you just saw is live in the lab: the twin, the incident, the operator channel, approvals, exports, integrations and the test results.", kind: "end" },
];

export function Tour({ d }: { d: ReplayData }) {
  const { tourStep, setTourStep, role } = useStore();
  const n = Math.min(tourStep, STEPS.length - 1);
  const s = STEPS[n];
  const [got, setGot] = useState<{ n: number; ans?: AskResult; err?: string } | null>(null);
  const ans = got?.n === n ? got.ans ?? null : null;
  const err = got?.n === n ? got.err ?? null : null;
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headRef.current?.focus();
    if (!s.ask) return;
    let live = true;
    fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: s.ask, role: role === "operator" || role === "auditor" ? "plant_head" : role, mode: "guided" }) })
      .then((r) => r.json()).then((j) => { if (live) setGot({ n, ans: j }); }).catch(() => { if (live) setGot({ n, err: "Could not load this scene." }); });
    return () => { live = false; };
  }, [n, s.ask, role]);
  return (
    <div className="stack" style={{ gap: 18, maxWidth: 980 }}>
      <div className="progress" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={n + 1}><i style={{ width: `${((n + 1) / STEPS.length) * 100}%` }} /></div>
      <div>
        <span className="eyebrow">{s.kicker} · {n + 1} of {STEPS.length}</span>
        <h1 ref={headRef} tabIndex={-1} style={{ outline: "none" }}>{s.title}</h1>
        <p className="lede">{s.body}</p>
      </div>
      {s.kind === "replay" && <ReplayPanel d={d} compact />}
      {s.ask && (
        <div className="msg answer">
          <div className="small muted" style={{ marginBottom: 8 }}>Question: “{s.ask}”</div>
          {!ans && !err && <p role="status" className="muted">Calling the tools…</p>}
          {err && <p className="lvl-low">{err}</p>}
          {ans && <>
            <div className="mode" data-mode={ans.mode} style={{ marginBottom: 10 }}><span className="dot" aria-hidden />{ans.modeLabel}</div>
            {ans.answer.map((p, k) => <p key={k}>{p}</p>)}
            <div className="small muted">{ans.traces.length} tool call{ans.traces.length === 1 ? "" : "s"}: {ans.traces.map((t) => t.tool).join(", ")}</div>
          </>}
        </div>
      )}
      {s.kind === "message" && (
        <div className="phone"><div className="phone-body" style={{ minHeight: 0 }}>
          <div className="bubble in" lang="hi">{MESSAGES.alert.hi}<span className="small" lang="en" style={{ display: "block", color: "var(--muted)", marginTop: 4 }}>{MESSAGES.alert.en}</span><span className="time">02:22</span></div>
          <div className="bubble out" lang="hi">{MESSAGES.ack.hi}<span className="time">02:26</span></div>
        </div></div>
      )}
      {s.kind === "decision" && <p className="small"><Link href="/work-orders">Open Work Orders</Link> to add and approve the draft, then switch role to see who is refused.</p>}
      {s.kind === "report" && <p className="small"><Link href="/disclosures">Open the disclosure draft</Link> to export it as PDF, XLSX, CSV or JSON.</p>}
      {s.kind === "end" && (
        <div className="grid g3">
          <Link className="entry" href="/twin"><h2>Digital twin</h2><p>Replay the night on the plant schematic.</p></Link>
          <Link className="entry" href="/assistant"><h2>Ask your own question</h2><p>Same tools, your words.</p></Link>
          <Link className="entry" href="/engineering"><h2>How it works</h2><p>Registry, policies, tests and limits.</p></Link>
        </div>
      )}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="btn" onClick={() => setTourStep(Math.max(0, n - 1))} disabled={n === 0}><ArrowLeft aria-hidden />Back</button>
        {n < STEPS.length - 1 ? <button className="btn primary" onClick={() => setTourStep(n + 1)}>Next scene<ArrowRight aria-hidden /></button> : <button className="btn" onClick={() => setTourStep(0)}>Restart tour</button>}
      </div>
      <p className="small muted">Guided demonstration: scripted questions, answered by the same deterministic tools the lab uses. No language model is involved in the tour.</p>
    </div>
  );
}
