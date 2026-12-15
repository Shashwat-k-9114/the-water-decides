"use client";
import { useState } from "react";
import { useStore } from "@/lib/state/store";
import { ROLES, type Role } from "@/lib/tools/policy";

export function SettingsPanel() {
  const { role, setRole, accessCode, setAccessCode, reset } = useStore();
  const [code, setCode] = useState(accessCode);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="grid g2">
      <div className="card stack">
        <h3>Demo role</h3>
        <p className="small muted" style={{ margin: 0 }}>Changes what you can see and do. It is a demonstration control, not a login; the server enforces whichever role is chosen.</p>
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Demo role">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      </div>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); setAccessCode(code.trim()); setDone(code.trim() ? "Access code saved for this browser tab." : "Access code cleared."); }}>
        <h3>Live AI access code</h3>
        <p className="small muted" style={{ margin: 0 }}>Live AI runs only when the deployment has a model provider configured and you enter the access code. It is kept in this tab&apos;s session storage and sent only with live questions. Without it, local analytical mode answers.</p>
        <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" aria-label="Access code" maxLength={100} />
        <div className="row"><button className="btn primary" type="submit">Save</button></div>
        {done && <p className="small" role="status">{done}</p>}
      </form>
      <div className="card stack">
        <h3>Reset the demonstration</h3>
        <p className="small muted" style={{ margin: 0 }}>Restores the seeded incidents and work orders, clears the audit log, delivered integrations and any access code in this browser.</p>
        <div><button className="btn danger" onClick={() => { reset(); setCode(""); setDone("Demo reset to its seeded state."); }}>Reset everything</button></div>
      </div>
      <div className="card stack">
        <h3>Privacy</h3>
        <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
          <li>No cookies, analytics, tracking pixels or fingerprinting.</li>
          <li>Demo state and the audit log are stored in this browser&apos;s localStorage only.</li>
          <li>Questions are processed and discarded by the server, not logged or stored. With live AI on, the question and tool outputs are sent to the configured model provider.</li>
          <li>Nothing records whether a particular person opened this demonstration.</li>
        </ul>
      </div>
    </div>
  );
}
