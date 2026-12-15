import type { Metadata } from "next";
import Link from "next/link";
import { toolSchemas } from "@/lib/tools/registry";
import { ROLES } from "@/lib/tools/policy";
import { MODE_LABEL } from "@/lib/engine/types";
import { SEED, DATA_START, DATA_END } from "@/lib/data/generate";
import { PageHead } from "@/components/ui";
import { ToolConsole } from "@/components/ToolConsole";

export const metadata: Metadata = { title: "Engineering deep dive" };

function Arch() {
  const box = (x: number, y: number, w: number, t: string, s: string, c = "var(--edge)") => (
    <g><rect x={x} y={y} width={w} height={52} rx={8} fill="var(--panel-2)" stroke={c} /><text x={x + 12} y={y + 22} style={{ font: "500 13px var(--sans)", fill: "var(--txt)" }}>{t}</text><text x={x + 12} y={y + 40} style={{ font: "11px var(--mono)", fill: "var(--muted)" }}>{s}</text></g>
  );
  const arrow = (x1: number, y1: number, x2: number, y2: number) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--edge)" strokeWidth={1.5} markerEnd="url(#ah)" />;
  return (
    <svg className="chart" viewBox="0 0 900 330" role="img" aria-label="Architecture: the browser sends questions to the ask route; input screening runs first; then either the live model or the local intent engine chooses tools; every tool call goes through the governed registry, which validates input, checks role and scope, runs a deterministic calculation over the seeded synthetic data, validates output and records a trace. Actions go through a separate route with lifecycle rules. Integrations use mock transports.">
      <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="var(--edge)" /></marker></defs>
      {box(10, 20, 170, "Browser", "UI · local state")}
      {box(230, 20, 170, "/api/ask", "size limits · sanitise")}
      {box(450, 20, 190, "Input screening", "commands · injection", "var(--amber)")}
      {box(450, 110, 190, "Live model (optional)", "OpenAI-compatible · gated", "var(--violet)")}
      {box(450, 190, 190, "Local intent engine", "deterministic · no model", "var(--teal)")}
      {box(690, 150, 200, "Governed tool registry", "zod · role · scope · trace", "var(--teal)")}
      {box(690, 250, 200, "Calculation services", `seeded data · seed ${SEED}`)}
      {box(230, 120, 170, "/api/actions", "lifecycle · approvals")}
      {box(230, 220, 170, "/api/integrations", "mock transports · retry")}
      {arrow(180, 46, 230, 46)}{arrow(400, 46, 450, 46)}{arrow(545, 72, 545, 110)}{arrow(545, 162, 545, 190)}
      {arrow(640, 136, 690, 170)}{arrow(640, 216, 690, 190)}{arrow(790, 202, 790, 250)}
      {arrow(95, 72, 230, 140)}{arrow(95, 72, 230, 240)}
      <text x={10} y={318} style={{ font: "11px var(--mono)", fill: "var(--muted)" }}>Not present: database, MCP server, real messaging, equipment control, any FluxGen or customer connection.</text>
    </svg>
  );
}

export default function Engineering() {
  const tools = toolSchemas();
  return (
    <>
      <PageHead eyebrow="Engineering deep dive" title="How the answers are kept honest" lede="A language model is good at deciding what to look up and explaining it. It is not trusted to do arithmetic, invent confidence or touch equipment. Those jobs belong to typed tools with permissions, and to people." />
      <div className="card"><Arch /></div>
      <div className="grid g3" style={{ marginTop: 16 }}>
        {(["live", "local", "guided"] as const).map((m) => <div key={m} className="card"><span className={`mode`} data-mode={m}><span className="dot" aria-hidden />{m}</span><p className="small" style={{ marginTop: 10 }}>{MODE_LABEL[m]}.</p></div>)}
      </div>
      <div className="card flush" style={{ marginTop: 16 }}>
        <div className="card-head" style={{ padding: "16px 18px 0" }}><h2>Tool registry ({tools.length} tools)</h2><span className="small muted">MCP-compatible shape. Not exposed as an MCP server.</span></div>
        <div className="table-wrap" tabIndex={0}><table>
          <thead><tr><th>Tool</th><th>Permission</th><th>Reads</th><th>Input schema</th></tr></thead>
          <tbody>{tools.map((t) => <tr key={t.function.name}><td><span className="mono small" style={{ color: "var(--txt)" }}>{t.function.name}</span><div className="small muted">{t.function.description}</div></td><td><span className={`tag ${t.meta.permission === "draft" ? "amber" : ""}`}>{t.meta.permission}</span></td><td className="small">{t.meta.datasets.join(", ")}</td><td><details><summary className="small">JSON schema</summary><pre className="code" style={{ maxHeight: 220 }}>{JSON.stringify(t.function.parameters, null, 2)}</pre></details></td></tr>)}</tbody>
        </table></div>
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card"><h2 style={{ fontSize: 19, marginBottom: 10 }}>Call a tool directly</h2><ToolConsole names={tools.map((t) => t.function.name)} /></div>
        <div className="card">
          <h2 style={{ fontSize: 19, marginBottom: 10 }}>Demo roles</h2>
          <table><tbody>{Object.entries(ROLES).map(([k, r]) => <tr key={k}><td className="small">{r.label}</td><td className="small muted">{r.scope.length === 5 ? "All 5 sites" : r.scope.join(", ")} · {r.can.join(", ")}</td></tr>)}</tbody></table>
          <p className="small muted" style={{ marginTop: 10 }}>The role switcher is a demonstration control, not authentication. The server still enforces the chosen role on every tool call and action, which is the behaviour a real identity provider would feed.</p>
        </div>
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Controls in place</h3>
          <ul className="small" style={{ paddingLeft: 18, marginTop: 8 }}>
            <li>Every tool input and output is validated with zod; failures are refused, not repaired.</li>
            <li>Role and facility scope are checked on the server for every tool call and action.</li>
            <li>Input screening refuses equipment commands, prompt-injection attempts, code and requests for real customer data before any tool runs.</li>
            <li>Live AI (when configured) needs an access code, has per-session and per-minute limits, a 15 s timeout, a 4-round tool limit, a circuit breaker, and falls back to local mode, saying so.</li>
            <li>Provider keys live only in server environment variables. CSP restricts the browser to this origin.</li>
            <li>Incident closure requires verification; work orders require approval by an authorised role.</li>
            <li>Exports neutralise spreadsheet formula injection and carry the synthetic-data disclaimer.</li>
          </ul>
        </div>
        <div className="card">
          <h3>Known limits</h3>
          <ul className="small" style={{ paddingLeft: 18, marginTop: 8 }}>
            <li>Demo state lives in each browser&apos;s localStorage. There is no database; reset clears it.</li>
            <li>Live AI rate limits are per server instance, so they are best effort. That is why live AI is gated by an access code rather than open to the public.</li>
            <li>Local analytical mode recognises a fixed set of question types. It says so when it does not understand.</li>
            <li>Hindi, Kannada and Tamil messages are prepared translations, not yet reviewed by native speakers.</li>
            <li>Data is synthetic: {DATA_START} to {DATA_END} daily, plus minute data for one night. Real plants are messier.</li>
            <li>Integrations use mock transports; field mappings are illustrative, not certified against SAP, Salesforce or Power BI schemas.</li>
          </ul>
          <p className="small"><Link href="/evaluation">Evaluation results</Link> · <Link href="/audit">Audit log</Link></p>
        </div>
      </div>
    </>
  );
}
