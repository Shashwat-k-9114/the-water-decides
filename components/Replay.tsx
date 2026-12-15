"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { LineChart } from "./charts";

export interface ReplayData {
  fm07: { t: string; flow: number }[];
  fm06: { t: string; flow: number }[];
  baseline: number;
  events: { t: string; actor: string; kind: string; text: string; status?: string }[];
  window: { start: string; end: string };
  excessKl: number;
}

const hm = (t: string) => t.slice(11, 16);

export function useReplay(d: ReplayData, startAt = "02:05") {
  const startIdx = Math.max(0, d.fm07.findIndex((p) => hm(p.t) === startAt));
  const [i, setI] = useState(startIdx);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => setI((x) => { if (x >= d.fm07.length - 1) { setPlaying(false); return x; } return x + 1; }), 700 / speed);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [playing, speed, d.fm07.length]);
  const now = d.fm07[i];
  const cum = useMemo(() => {
    let s = 0;
    for (let k = 0; k <= i; k++) { const p = d.fm07[k]; if (p.t >= d.window.start && p.t <= d.window.end) s += Math.max(0, p.flow - d.baseline) / 60; }
    return s;
  }, [i, d]);
  const past = d.events.filter((e) => e.t <= now.t);
  const status = [...past].reverse().find((e) => e.status)?.status ?? "Normal";
  return { i, setI, playing, setPlaying, speed, setSpeed, now, cum, past, status, reset: () => { setPlaying(false); setI(startIdx); } };
}

export function ReplayControls({ r, d }: { r: ReturnType<typeof useReplay>; d: ReplayData }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <button className="btn primary" onClick={() => r.setPlaying(!r.playing)} aria-pressed={r.playing}>{r.playing ? <Pause aria-hidden /> : <Play aria-hidden />}{r.playing ? "Pause" : "Play"}</button>
        <button className="btn" onClick={r.reset}><RotateCcw aria-hidden />Restart</button>
        <label className="row small muted" style={{ gap: 6 }}>Speed
          <select value={r.speed} onChange={(e) => r.setSpeed(Number(e.target.value))} aria-label="Replay speed">
            <option value={1}>1× (1 min / 0.7 s)</option><option value={2}>2×</option><option value={4}>4×</option><option value={8}>8×</option>
          </select>
        </label>
        <span className="mono" style={{ fontSize: 22, color: "var(--txt)", marginLeft: "auto" }} aria-live="polite" aria-atomic>{hm(r.now.t)} <span className="small muted">IST</span></span>
      </div>
      <input type="range" min={0} max={d.fm07.length - 1} value={r.i} onChange={(e) => { r.setPlaying(false); r.setI(Number(e.target.value)); }} aria-label="Replay position" aria-valuetext={`${hm(r.now.t)} IST`} />
    </div>
  );
}

export function ReplayPanel({ d, compact }: { d: ReplayData; compact?: boolean }) {
  const r = useReplay(d);
  const pts = d.fm07.map((p) => ({ x: hm(p.t), y: p.flow }));
  return (
    <div className="stack" style={{ gap: 14 }}>
      <ReplayControls r={r} d={d} />
      <div className="grid g4" style={{ gap: 10 }}>
        <div className="card kpi"><div className="label">FM-07 flow now</div><div className="value">{r.now.flow.toFixed(1)}<small>m³/h</small></div><div className="note">Baseline {d.baseline.toFixed(2)}</div></div>
        <div className="card kpi"><div className="label">Excess so far</div><div className="value">{r.cum.toFixed(2)}<small>kL</small></div><div className="note">Integrated minute by minute</div></div>
        <div className="card kpi"><div className="label">Incident status</div><div className="value" style={{ fontSize: 18 }}>{r.status}</div></div>
        <div className="card kpi"><div className="label">FM-06 (CIP supply)</div><div className="value">{(d.fm06.find((p) => p.t === r.now.t)?.flow ?? 0).toFixed(1)}<small>m³/h</small></div></div>
      </div>
      <div className="card">
        <LineChart series={[{ name: "FM-07", points: pts }]} baseline={d.baseline} unit="m³/h" label="FM-07 flow on the night of 16 Dec 2026, with baseline and incident markers" shadeAbove={{ from: "02:15", to: "02:44" }} cursorIndex={r.i} xTicks={8}
          markers={[{ x: "02:14", label: "cycle ends", color: "var(--muted)" }, { x: "02:22", label: "alert", color: "var(--violet)" }, { x: "02:38", label: "V-12 closed", color: "var(--amber)" }, { x: "02:44", label: "verified", color: "var(--green)" }]} table={!compact} />
      </div>
      {!compact && (
        <ol className="timeline" aria-label="Incident events">
          {d.events.map((e, k) => <li key={k} data-kind={e.kind} data-future={e.t > r.now.t}><span className="t">{hm(e.t)}</span><span className="node"><span /></span><div><b style={{ color: "var(--txt)", fontWeight: 500 }}>{e.status ?? e.kind}</b> <span className="small muted">· {e.actor}</span><div className="small">{e.text}</div></div></li>)}
        </ol>
      )}
    </div>
  );
}
