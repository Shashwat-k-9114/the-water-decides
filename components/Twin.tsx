"use client";
import { useState } from "react";
import { useReplay, ReplayControls, type ReplayData } from "./Replay";

type NodeDef = { id: string; x: number; y: number; w?: number; label: string; sub: string; meter?: string };
const NODES: NodeDef[] = [
  { id: "gw", x: 20, y: 40, label: "Borewells", sub: "FM-01, FM-02", meter: "FM-01" },
  { id: "tp", x: 20, y: 150, label: "Tanker supply", sub: "FM-03", meter: "FM-03" },
  { id: "t1", x: 200, y: 95, label: "Raw water tank T-1", sub: "FM-04 check meter", meter: "FM-04" },
  { id: "ro", x: 380, y: 95, label: "Softener + RO", sub: "process water" },
  { id: "l1", x: 560, y: 10, label: "Line 1 reception", sub: "FM-05", meter: "FM-05" },
  { id: "l2", x: 560, y: 80, label: "Line 2 pasteurisation", sub: "FM-08", meter: "FM-08" },
  { id: "l3", x: 560, y: 150, label: "Line 3 packing", sub: "FM-07", meter: "FM-07" },
  { id: "cip", x: 560, y: 220, label: "CIP station", sub: "FM-06", meter: "FM-06" },
  { id: "ut", x: 380, y: 220, label: "Utilities", sub: "FM-09, FM-10, FM-14" },
  { id: "etp", x: 760, y: 150, label: "Effluent treatment", sub: "ETP" },
  { id: "reuse", x: 760, y: 250, label: "Reuse", sub: "FM-11", meter: "FM-11" },
  { id: "cetp", x: 760, y: 40, label: "To CETP", sub: "FM-12, FM-13", meter: "FM-12" },
];
const W = 150, H = 48;
const c = (n: NodeDef, side: "l" | "r" | "t" | "b") => side === "l" ? [n.x, n.y + H / 2] : side === "r" ? [n.x + W, n.y + H / 2] : side === "t" ? [n.x + W / 2, n.y] : [n.x + W / 2, n.y + H];
const N = (id: string) => NODES.find((n) => n.id === id)!;
const link = (a: string, b: string, s1: "l" | "r" | "t" | "b" = "r", s2: "l" | "r" | "t" | "b" = "l") => { const [x1, y1] = c(N(a), s1), [x2, y2] = c(N(b), s2); const mx = (x1 + x2) / 2; return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`; };

export function Twin({ d }: { d: ReplayData }) {
  const r = useReplay(d, "02:08");
  const [sel, setSel] = useState<string>("FM-07");
  const fm07 = r.now.flow, fm06 = d.fm06.find((p) => p.t === r.now.t)?.flow ?? 0;
  const hot = fm07 > d.baseline * 3 && r.now.t.slice(11) > "02:14";
  const cipOn = fm06 > 1;
  const v12 = r.now.t.slice(11) < "02:14" ? "In CIP position (cycle running)" : r.now.t.slice(11) < "02:38" ? "Unknown: no position sensor (operator later reports it open)" : "Reported closed by operator at 02:38 (not sensor-confirmed)";
  const meterInfo: Record<string, string> = {
    "FM-07": `Line 3 header. Now ${fm07.toFixed(1)} m³/h against a ${d.baseline.toFixed(2)} m³/h night baseline. Verified ±1.5% on 4 Nov 2026.`,
    "FM-06": `CIP station supply. Now ${fm06.toFixed(1)} m³/h. The scheduled Line 3 cycle runs 01:30–02:14.`,
    "FM-04": "Raw-water main check meter. Reads 0.6% below the sum of source meters over FY 2025–26: inside a 2% tolerance.",
    "FM-01": "Borewell outlets BW-1 and BW-2 (groundwater). Synthetic tariff ₹18/kL.",
    "FM-03": "Tanker receiving line (third-party water). Synthetic tariff ₹95/kL.",
    "FM-05": "Line 1 header. Idle overnight.", "FM-08": "Line 2 header. Its CIP ran 23:10–23:55.",
    "FM-11": "ETP outlet to reuse: recycled water, counted separately from withdrawal.", "FM-12": "ETP outlets to the common effluent treatment plant (discharge).",
  };
  return (
    <div className="stack" style={{ gap: 14 }}>
      <ReplayControls r={r} d={d} />
      <div className="card twin twin-scroll" style={{ padding: 10 }} tabIndex={0} aria-label="Plant schematic">
        <p className="small muted" style={{ margin: "0 4px 6px" }}>Select a meter box for details. On a narrow screen, scroll the schematic sideways.</p>
        <svg viewBox="0 0 930 310" role="group" aria-label={`Schematic of Sample Dairy, Unit 2 at ${r.now.t.slice(11)} IST. Line 3 flow ${fm07.toFixed(1)} cubic metres per hour${hot ? ", abnormal" : ""}. CIP station ${cipOn ? "running" : "idle"}.`}>
          <path className="pipe flow" d={link("gw", "t1")} /><path className="pipe flow" d={link("tp", "t1")} />
          <path className="pipe flow" d={link("t1", "ro")} />
          <path className="pipe" d={link("ro", "l1")} /><path className="pipe" d={link("ro", "l2")} />
          <path className={`pipe ${hot ? "hot" : fm07 > 1 ? "flow" : ""}`} d={link("ro", "l3")} />
          <path className={`pipe ${cipOn ? "flow" : ""}`} d={link("ro", "cip", "b", "l")} />
          <path className="pipe flow" d={link("ro", "ut", "b", "t")} />
          <path className={`pipe ${hot ? "hot" : ""}`} d={link("l3", "etp")} />
          <path className="pipe flow" d={link("etp", "cetp", "t", "b")} /><path className="pipe flow" d={link("etp", "reuse", "b", "t")} />
          {NODES.map((n) => {
            const isHot = (n.id === "l3" && hot);
            const inner = (<><rect x={n.x} y={n.y} width={W} height={H} rx={6} /><text x={n.x + 10} y={n.y + 20}>{n.label}</text><text className="sub" x={n.x + 10} y={n.y + 37}>{n.sub}{n.id === "l3" ? ` · ${fm07.toFixed(1)} m³/h` : n.id === "cip" ? ` · ${fm06.toFixed(1)} m³/h` : ""}</text></>);
            return n.meter ? (
              <g key={n.id} className={`node ${isHot ? "hot" : ""}`} role="button" tabIndex={0} onClick={() => setSel(n.meter!)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(n.meter!))} style={{ cursor: "pointer" }}>{inner}{sel === n.meter && <rect x={n.x - 3} y={n.y - 3} width={W + 6} height={H + 6} rx={8} style={{ fill: "none", stroke: "var(--focus)" }} />}</g>
            ) : <g key={n.id} className="node">{inner}</g>;
          })}
          <g><circle cx={735} cy={174} r={9} fill={r.now.t.slice(11) >= "02:38" ? "var(--panel-2)" : hot ? "var(--amber)" : "var(--panel-2)"} stroke="var(--amber)" /><text x={722} y={200} style={{ font: "11px var(--mono)", fill: "var(--amber)" }}>V-12</text></g>
        </svg>
      </div>
      <div className="grid g2">
        <div className="card"><h3>Selected: <span className="mono">{sel}</span></h3><p className="small" style={{ marginTop: 6 }}>{meterInfo[sel] ?? "Meter"}</p></div>
        <div className="card"><h3>V-12 · Line 3 CIP return to drain</h3><p className="small" style={{ marginTop: 6 }}>{v12}</p><p className="small muted">The twin shows what telemetry and reports say. It cannot move V-12 or any other equipment.</p></div>
      </div>
      <div className="row small muted"><span>Status at {r.now.t.slice(11)}: <b style={{ color: "var(--txt)" }}>{r.status}</b></span><span>Excess so far: <b className="mono" style={{ color: "var(--txt)" }}>{r.cum.toFixed(2)} kL</b></span></div>
    </div>
  );
}
