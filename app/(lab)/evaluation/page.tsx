import type { Metadata } from "next";
import results from "@/lib/evals/results.json";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "AI Evaluation" };
type Local = { id: string; category: string; role: string; question: string; pass: boolean; checks: { name: string; pass: boolean }[]; tools: string[]; ms: number };

export default function Evaluation() {
  const s = results.suites;
  const local = s.local.results as Local[];
  const cats = Array.from(new Set(local.map((r) => r.category)));
  return (
    <>
      <PageHead eyebrow="AI Evaluation" title="Tested, and honest about what was not" lede={<>These results were produced by the evaluation harness at build time ({new Date(results.generatedAt).toUTCString()}). Checks are mechanical: a figure is right or wrong, a refusal happened or did not. The live-model suite is marked as not run rather than estimated.</>} />
      <div className="grid g4">
        <div className="card kpi"><div className="label">Local analytical mode</div><div className="value">{s.local.passed}/{s.local.total}</div><div className="note">question cases passed</div></div>
        <div className="card kpi"><div className="label">Data invariants</div><div className="value">{s.invariants.passed}/{s.invariants.total}</div><div className="note">canonical figures reproduced</div></div>
        <div className="card kpi"><div className="label">Policy enforcement</div><div className="value">{s.policy.passed}/{s.policy.total}</div><div className="note">role, scope, schema, lifecycle</div></div>
        <div className="card kpi"><div className="label">Live model</div><div className="value" style={{ fontSize: 22 }}>Not run</div><div className="note">{s.live.reason}</div></div>
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card flush"><div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Invariants</h2></div><div className="table-wrap" tabIndex={0}><table><tbody>{s.invariants.results.map((r) => <tr key={r.name}><td className="small">{r.name}</td><td className="num small">{String(r.value)}</td><td><span className={`tag ${r.pass ? "green" : "red"}`}>{r.pass ? "pass" : "fail"}</span></td></tr>)}</tbody></table></div></div>
        <div className="card flush"><div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Policy</h2></div><div className="table-wrap" tabIndex={0}><table><tbody>{s.policy.results.map((r) => <tr key={r.name}><td className="small">{r.name}</td><td><span className={`tag ${r.pass ? "green" : "red"}`}>{r.pass ? "pass" : "fail"}</span></td></tr>)}</tbody></table></div></div>
      </div>
      {cats.map((c) => (
        <div key={c} className="card flush" style={{ marginTop: 16 }}>
          <div className="card-head" style={{ padding: "16px 18px 0" }}><h2 style={{ textTransform: "capitalize" }}>{c}</h2><span className="small muted">{local.filter((r) => r.category === c && r.pass).length}/{local.filter((r) => r.category === c).length} passed</span></div>
          <div className="table-wrap" tabIndex={0}><table>
            <thead><tr><th>Case</th><th>Question and role</th><th>Checks</th><th>Tools called</th><th>Result</th></tr></thead>
            <tbody>{local.filter((r) => r.category === c).map((r) => (
              <tr key={r.id}><td className="mono small">{r.id}</td><td className="small">{r.question}<div className="muted">{r.role}</div></td><td className="small"><ul style={{ paddingLeft: 16, margin: 0 }}>{r.checks.map((k) => <li key={k.name} className={k.pass ? "" : "lvl-low"}>{k.pass ? "✓" : "✗"} {k.name}</li>)}</ul></td><td className="mono small">{r.tools.join(", ") || "none"}</td><td><span className={`tag ${r.pass ? "green" : "red"}`}>{r.pass ? "pass" : "fail"}</span></td></tr>
            ))}</tbody>
          </table></div>
        </div>
      ))}
      <div className="callout small" style={{ marginTop: 16 }}>What these results do not show: how a language model behaves with these tools, how real plant data behaves, or how operators respond. Those need live evaluation with consented data, which has not been done here.</div>
    </>
  );
}
