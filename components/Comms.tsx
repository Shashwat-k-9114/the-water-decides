"use client";
import { useState } from "react";
import { useStore } from "@/lib/state/store";
import { MESSAGES, LANGS, TRANSLATION_STATUS, type Lang } from "@/lib/i18n/messages";
import { CANONICAL } from "@/lib/data/generate";

type Step = { at: string; dir: "in" | "out"; key: keyof typeof MESSAGES; who: string };
const SCRIPT: Step[] = [
  { at: "02:22", dir: "in", key: "alert", who: "Alert service" },
  { at: "02:26", dir: "out", key: "ack", who: "Ramesh P. (fictional)" },
  { at: "02:38", dir: "out", key: "correction", who: "Ramesh P. (fictional)" },
  { at: "02:38", dir: "in", key: "pending", who: "Alert service" },
  { at: "02:44", dir: "in", key: "closed", who: "Alert service" },
];

export function Comms() {
  const { role, log } = useStore();
  const [lang, setLang] = useState<Lang>("hi");
  const [n, setN] = useState(1);
  const [transport, setTransport] = useState<"mock-whatsapp" | "mock-sms">("mock-whatsapp");
  const [escalate, setEscalate] = useState(false);
  const shown = escalate ? [SCRIPT[0], { at: "02:32", dir: "in" as const, key: "escalation" as const, who: "Alert service" }] : SCRIPT.slice(0, n);
  const next = () => {
    if (n >= SCRIPT.length) return;
    const s = SCRIPT[n];
    setN(n + 1);
    log({ kind: "system", actor: "mock transport", summary: `${transport} ${s.dir === "in" ? "delivered to operator" : "reply received"} (${lang}): ${MESSAGES[s.key].en}`, outcome: "info", detail: { incident: CANONICAL.incidentId, role } });
  };
  const reply = (key: "ack" | "correction") => { const target = SCRIPT.findIndex((s) => s.key === key); if (target === n) next(); };
  return (
    <div className="grid g2">
      <div className="stack">
        <div className="card">
          <h3>Simulation controls</h3>
          <div className="row" style={{ marginTop: 10 }}>
            <label className="field">Operator language
              <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{LANGS.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.native}</option>)}</select>
            </label>
            <label className="field">Mock transport
              <select value={transport} onChange={(e) => setTransport(e.target.value as "mock-whatsapp" | "mock-sms")}><option value="mock-whatsapp">WhatsApp-style (mock)</option><option value="mock-sms">SMS-style (mock)</option></select>
            </label>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn primary" onClick={next} disabled={escalate || n >= SCRIPT.length}>Advance to next message</button>
            <button className="btn" onClick={() => { setN(1); setEscalate(false); }}>Restart</button>
            <button className="btn" onClick={() => setEscalate((e) => !e)} aria-pressed={escalate}>{escalate ? "Show acknowledged path" : "Show no-reply escalation"}</button>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Nothing is sent. The transport is a mock that writes to this browser&apos;s audit log. No phone numbers are collected.</p>
        </div>
        <div className="card">
          <h3>Why this matters</h3>
          <p className="small" style={{ marginTop: 8 }}>The alert reaches the night operator in the language they read, with the meter, the line and the likely valve. One tap acknowledges; a second reports the fix. The system closes the alert only when the meter confirms it.</p>
          <p className="small muted">{TRANSLATION_STATUS} Hindi, Kannada and Tamil versions would be reviewed by native speakers on the plant floor before real use.</p>
        </div>
      </div>
      <div className="phone" aria-label="Simulated operator phone">
        <div className="phone-head"><span className="dot" style={{ color: "var(--green)" }} aria-hidden /><div><b style={{ color: "var(--txt)" }}>Plant Alerts · Sample Dairy</b><div className="small muted">{transport === "mock-whatsapp" ? "WhatsApp-style mock" : "SMS-style mock"} · not a real channel</div></div></div>
        <div className="phone-body" aria-live="polite">
          {shown.map((s, k) => (
            <div key={k} className={`bubble ${s.dir}`} lang={lang}>
              {MESSAGES[s.key][lang]}
              {lang !== "en" && <span className="small" style={{ display: "block", color: "var(--muted)", marginTop: 4 }} lang="en">{MESSAGES[s.key].en}</span>}
              <span className="time">{s.at}</span>
            </div>
          ))}
          {!escalate && n < SCRIPT.length && SCRIPT[n].dir === "out" && (
            <div className="quick" style={{ marginTop: "auto" }}>
              {SCRIPT[n].key === "ack" && <button className="btn" onClick={() => reply("ack")} lang={lang}>{MESSAGES.btnSeen[lang]}</button>}
              {SCRIPT[n].key === "correction" && <button className="btn" onClick={() => reply("correction")} lang={lang}>{MESSAGES.btnFixed[lang]}</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
