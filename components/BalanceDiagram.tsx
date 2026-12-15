import { nf } from "./ui";
// Water balance as a proportional flow diagram (widths scale with volume).
export function BalanceDiagram({ sources, discharge, consumption, recycled, label }: { sources: { name: string; kl: number }[]; discharge: number; consumption: number; recycled: number; label: string }) {
  const W = 760, H = 250;
  const total = sources.reduce((a, s) => a + s.kl, 0) || 1;
  const scale = (v: number) => Math.max(4, (v / total) * 150);
  const src = sources.reduce<{ name: string; kl: number; y: number; h: number }[]>((acc, s) => {
    const prev = acc[acc.length - 1];
    return [...acc, { ...s, y: prev ? prev.y + prev.h + 14 : 30, h: scale(s.kl) }];
  }, []);
  const midH = scale(total), midY = 40;
  const cH = scale(consumption), dH = scale(discharge);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}. Withdrawal ${nf(total)} kL from ${sources.map((s) => `${s.name} ${nf(s.kl)} kL`).join(", ")}; discharge ${nf(discharge)} kL; consumption ${nf(consumption)} kL; recycled internally ${nf(recycled)} kL.`}>
      {src.map((s, i) => (
        <g key={i}>
          <path d={`M170,${s.y + s.h / 2} C260,${s.y + s.h / 2} 260,${midY + midH / 2} 330,${midY + midH / 2}`} stroke={i ? "var(--amber)" : "var(--teal-2)"} strokeWidth={s.h} fill="none" opacity={0.55} />
          <text x={8} y={s.y + s.h / 2 - 4} style={{ fill: "var(--txt)" }}>{s.name.length > 30 ? s.name.slice(0, 29) + "…" : s.name}</text>
          <text x={8} y={s.y + s.h / 2 + 11}>{nf(s.kl)} kL</text>
        </g>
      ))}
      <rect x={330} y={midY} width={110} height={midH} fill="var(--panel-2)" stroke="var(--edge)" rx={4} />
      <text x={385} y={midY - 8} textAnchor="middle" style={{ fill: "var(--txt)" }}>Withdrawal {nf(total)} kL</text>
      <path d={`M440,${midY + cH / 2} C520,${midY + cH / 2} 520,${50 + cH / 2} 590,${50 + cH / 2}`} stroke="var(--teal)" strokeWidth={cH} fill="none" opacity={0.4} />
      <path d={`M440,${midY + cH + dH / 2} C520,${midY + cH + dH / 2} 520,${170 + dH / 2} 590,${170 + dH / 2}`} stroke="#7d93a0" strokeWidth={dH} fill="none" opacity={0.5} />
      <text x={600} y={50 + cH / 2 - 2} style={{ fill: "var(--txt)" }}>Consumed</text><text x={600} y={50 + cH / 2 + 13}>{nf(consumption)} kL</text>
      <text x={600} y={170 + dH / 2 - 2} style={{ fill: "var(--txt)" }}>Discharged</text><text x={600} y={170 + dH / 2 + 13}>{nf(discharge)} kL</text>
      <path d={`M430,${midY + midH + 6} C430,${H - 12} 340,${H - 12} 340,${midY + midH + 6}`} stroke="var(--green)" strokeWidth={2.5} fill="none" strokeDasharray="5 5" markerEnd="" />
      <text x={385} y={H - 4} textAnchor="middle" style={{ fill: "var(--green)" }}>Recycled inside the fence {nf(recycled)} kL (not withdrawal)</text>
    </svg>
  );
}
