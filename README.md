# The Water Decides · Interactive Intelligence Lab

An independent, synthetic-data demonstration of governed AI and industrial water intelligence.
Designed and engineered by [Shashwat Kashyap](https://shashwatkashyap.com). Prepared for discussion with FluxGen.

> **Disclosures.** All data is synthetic: the facilities, people and readings are invented. No FluxGen or customer
> system is connected. The app cannot operate equipment. Analytical and AI output needs human verification.
> This is an independent portfolio project, not an official FluxGen product or an authorised implementation.

## What it is

A Next.js (App Router, TypeScript) application with five fictional facilities, twenty months of seeded daily
records and minute-level telemetry for one canonical incident: on 16 Dec 2026 a CIP cycle ends on Line 3 of
"Sample Dairy" at 02:14, water keeps flowing past meter FM-07, and about 8 kL is lost before valve V-12 is closed.

| Area | Route |
| --- | --- |
| Landing (Executive tour / Explore / Engineering) | `/` |
| Executive Overview, Facilities, Water Intelligence | `/overview`, `/facilities`, `/intelligence` |
| Digital Twin with replay | `/twin` |
| AI Intelligence (governed tools, evidence drawer) | `/assistant` |
| Incidents & Alerts (lifecycle, replay, evidence) | `/incidents` |
| Operator Communications (EN/HI/KN/TA, mock transport) | `/comms` |
| Work Orders (approval by role) | `/work-orders` |
| Sustainability & Disclosures (PDF/XLSX/CSV/JSON) | `/disclosures` |
| Enterprise Integrations (simulated adapters) | `/integrations` |
| Audit & Evidence, AI Evaluation | `/audit`, `/evaluation` |
| Engineering deep dive, Demo Guide, Settings | `/engineering`, `/guide`, `/settings` |

## Execution modes

* **Local analytical mode** (default, public): deterministic intent matching plus the governed tools. No language model.
* **Live AI** (optional): any OpenAI-compatible chat-completions endpoint, used only through the tool registry.
  Gated by an access code because rate limits are per server instance (see `docs/operations.md`).
* **Guided demonstration**: the executive tour, scripted questions answered by the same tools.

Every answer states its mode. Deterministic answers are never presented as AI.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
npm run evals        # writes lib/evals/results.json (also runs before every build)
npm test             # Vitest unit tests
npm run lint && npm run typecheck
npm run build && npm start
CHROME_PATH=/path/to/chrome BASE_URL=http://localhost:3000 npm run e2e   # Playwright + axe
```

## Environment variables (all optional)

See `.env.example`. Without them the app runs fully in local analytical mode.

| Variable | Purpose |
| --- | --- |
| `AI_PROVIDER_NAME` | Display name, e.g. "Google Gemini" |
| `AI_BASE_URL` | OpenAI-compatible base URL, e.g. `https://generativelanguage.googleapis.com/v1beta/openai` |
| `AI_MODEL` | Model id |
| `AI_API_KEY` | Server-side only. Never sent to the browser or logged. |
| `LIVE_AI_ACCESS_CODE` | Required to use live AI |
| `LIVE_AI_MAX_REQUESTS_PER_SESSION` | Per-session hourly cap (default 12) |

Do not enable billable inference without deciding to pay for it. A free tier is enough for a demo.

## Documentation

* `docs/architecture.md`: components, data model, tool registry and policies
* `docs/data.md`: how the synthetic data is generated and the canonical figures
* `docs/operations.md`: deployment, live AI, limits, privacy and security
* `docs/demo-guide.md`: a ten-minute route and recommended questions
