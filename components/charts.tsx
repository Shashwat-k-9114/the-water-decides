// Hand-rolled, dependency-free SVG charts. Each renders an accessible summary and an optional data table.
type Pt = { x: string; y: number };

const fmt = (n: number) => (Math.abs(n) >= 1000 ? n.toLocaleString("en-IN", { maximumFractionDigits: 0 }) : n.toLocaleString("en-IN", { maximumFractionDigits: 1 }));
/** Axis maximum and tick step with "nice" values (1, 2, 2.5, 5 × 10^n), aiming for ~4 intervals. */
function niceScale(v: number) {
  if (v <= 0) return { max: 1, step: 0.25 };
  const raw = v / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  return { max: Math.ceil(v / step) * step, step };
}
const ticksOf = (sc: { max: number; step: number }) => Array.from({ length: Math.round(sc.max / sc.step) + 1 }, (_, i) => i * sc.step);

export function LineChart({
  series, height = 240, label, unit, baseline, markers = [], shadeAbove, xTicks = 6, colors = ["var(--teal)", "var(--amber)", "var(--violet)"], table = true, cursorIndex,
}: {
  series: { name: string; points: Pt[] }[];
  height?: number; label: string; unit: string; baseline?: number;
  markers?: { x: string; label: string; color?: string }[];
  shadeAbove?: { from: string; to: string };
  xTicks?: number; colors?: string[]; table?: boolean; cursorIndex?: number;
}) {
  const W = 760, H = height, L = 52, R = 14, T = 14, B = 30;
  const n = series[0]?.points.length ?? 0;
  const sc = niceScale(Math.max(...series.flatMap((s) => s.points.map((p) => p.y)), baseline ?? 0) * 1.04);
  const max = sc.max;
  const x = (i: number) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const idx = (lbl: string) => series[0].points.findIndex((p) => p.x === lbl);
  const path = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join("");
  const step = Math.max(1, Math.round(n / xTicks));
  let shade = "";
  if (shadeAbove && baseline !== undefined) {
    const a = idx(shadeAbove.from), b = idx(shadeAbove.to);
    if (a >= 0 && b >= a) {
      const pts = series[0].points.slice(a, b + 1);
      shade = `M${x(a)},${y(baseline)}` + pts.map((p, k) => `L${x(a + k)},${y(Math.max(p.y, baseline))}`).join("") + `L${x(b)},${y(baseline)}Z`;
    }
  }
  const s0 = series[0]?.points ?? [];
  const summary = `${label}. ${series.map((s) => `${s.name}: from ${fmt(s.points[0]?.y ?? 0)} to ${fmt(s.points[s.points.length - 1]?.y ?? 0)} ${unit}, peak ${fmt(Math.max(...s.points.map((p) => p.y)))} ${unit}`).join("; ")}.`;
  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} preserveAspectRatio="xMidYMid meet">
        {ticksOf(sc).map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {s0.map((p, i) => ((i % step === 0 && n - 1 - i >= step * 0.6) || i === n - 1 ? <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{p.x}</text> : null))}
        {shade && <path d={shade} fill="var(--amber)" opacity={0.22} />}
        {baseline !== undefined && <g><line x1={L} x2={W - R} y1={y(baseline)} y2={y(baseline)} stroke="var(--muted)" strokeDasharray="4 4" /><text x={W - R} y={y(baseline) - 6} textAnchor="end">baseline {fmt(baseline)}</text></g>}
        {markers.map((m, k) => { const i = idx(m.x); if (i < 0) return null; const right = x(i) > W * 0.7; return <g key={k}><line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke={m.color ?? "var(--edge)"} strokeDasharray="2 3" /><text x={x(i) + (right ? -4 : 4)} y={H - B - 8 - (k % 2) * 14} textAnchor={right ? "end" : "start"} style={{ fill: m.color ?? "var(--body)", paintOrder: "stroke", stroke: "var(--panel)", strokeWidth: 4 }}>{m.label}</text></g>; })}
        {series.map((s, k) => <path key={s.name} d={path(s.points)} fill="none" stroke={colors[k % colors.length]} strokeWidth={2} strokeLinejoin="round" />)}
        {cursorIndex !== undefined && cursorIndex >= 0 && cursorIndex < n && (
          <g><line x1={x(cursorIndex)} x2={x(cursorIndex)} y1={T} y2={H - B} stroke="var(--focus)" /><circle cx={x(cursorIndex)} cy={y(s0[cursorIndex].y)} r={4.5} fill="var(--focus)" /></g>
        )}
        <text x={L} y={T - 2} style={{ fill: "var(--muted)" }}>{unit}</text>
      </svg>
      {series.length > 1 && <div className="legend">{series.map((s, k) => <span key={s.name}><i style={{ background: colors[k % colors.length] }} />{s.name}</span>)}</div>}
      {table && (
        <details className="data"><summary>Data table</summary>
          <div className="table-wrap" tabIndex={0} style={{ maxHeight: 260, overflowY: "auto" }}>
            <table><thead><tr><th>Point</th>{series.map((s) => <th key={s.name} className="num">{s.name} ({unit})</th>)}</tr></thead>
              <tbody>{s0.map((p, i) => <tr key={i}><td className="mono">{p.x}</td>{series.map((s) => <td key={s.name} className="num">{fmt(s.points[i]?.y ?? 0)}</td>)}</tr>)}</tbody></table>
          </div>
        </details>
      )}
    </figure>
  );
}

export function StackedBars({ rows, keys, label, unit, height = 240 }: { rows: { x: string; [k: string]: number | string }[]; keys: { key: string; name: string; color: string }[]; label: string; unit: string; height?: number }) {
  const W = 760, H = height, L = 60, R = 10, T = 14, B = 30;
  const totals = rows.map((r) => keys.reduce((a, k) => a + Number(r[k.key] ?? 0), 0));
  const sc = niceScale(Math.max(...totals, 1) * 1.03);
  const max = sc.max;
  const bw = (W - L - R) / rows.length;
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const summary = `${label}. ${rows.length} periods, ${keys.map((k) => k.name).join(", ")}. Highest total ${fmt(Math.max(...totals))} ${unit}.`;
  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
        {ticksOf(sc).map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
        {rows.map((r, i) => {
          let acc = 0;
          return (
            <g key={i}>
              {keys.map((k) => { const v = Number(r[k.key] ?? 0); const y0 = y(acc), y1 = y(acc + v); acc += v; return <rect key={k.key} x={L + i * bw + bw * 0.18} width={bw * 0.64} y={y1} height={Math.max(0, y0 - y1)} fill={k.color} rx={1.5} />; })}
              {(rows.length <= 12 || i % 2 === 0) && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle">{String(r.x)}</text>}
            </g>
          );
        })}
      </svg>
      <div className="legend">{keys.map((k) => <span key={k.key}><i style={{ background: k.color }} />{k.name}</span>)}</div>
      <details className="data"><summary>Data table</summary>
        <div className="table-wrap" tabIndex={0}><table><thead><tr><th>Period</th>{keys.map((k) => <th key={k.key} className="num">{k.name}</th>)}<th className="num">Total ({unit})</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td className="mono">{String(r.x)}</td>{keys.map((k) => <td key={k.key} className="num">{fmt(Number(r[k.key] ?? 0))}</td>)}<td className="num">{fmt(totals[i])}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}

export function Spark({ values, color = "var(--teal)", label }: { values: number[]; color?: string; label: string }) {
  const W = 120, H = 32, max = Math.max(...values, 1), min = Math.min(...values, 0);
  const p = values.map((v, i) => `${i ? "L" : "M"}${(i / Math.max(1, values.length - 1)) * W},${H - 2 - ((v - min) / (max - min || 1)) * (H - 4)}`).join("");
  return <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}><path d={p} fill="none" stroke={color} strokeWidth={1.6} /></svg>;
}
