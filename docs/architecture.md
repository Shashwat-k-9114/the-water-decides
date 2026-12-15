# Architecture

```
Browser (React, localStorage demo state)
  ├─ /api/ask ─ size limit · sanitise · input screening
  │      ├─ Live model (optional, OpenAI-compatible, gated) ─┐
  │      └─ Local intent engine (deterministic) ─────────────┤
  │                                                          ▼
  │                                      Governed tool registry (lib/tools/registry.ts)
  │                                      zod input · role permission · facility scope
  │                                      bounded output · trace (datasets, method, timing)
  │                                                          ▼
  │                                      Calculation services (lib/domain/calc.ts)
  │                                      over seeded synthetic data (lib/data)
  ├─ /api/actions ─ incident lifecycle and approvals (lib/domain/actions.ts)
  ├─ /api/integrations ─ simulated adapters, idempotency, retry (lib/domain/integrations.ts)
  ├─ /api/tools/[name] ─ direct tool calls (engineering console)
  └─ /api/health
```

## Principles

1. **The model never does arithmetic.** Every figure comes from a tool output; the live system prompt says so and
   the local engine only formats tool outputs.
2. **Confidence comes from evidence criteria, not self-report.** `assessCanonicalEvidence()` grades claims by
   documented rules (e.g. the V-12 cause is "medium" because the valve has no position sensor).
3. **No tool can act on equipment.** The most powerful tool drafts a work order, which a person must approve.
4. **The server enforces policy.** Roles and scope are checked in the tool executor and the actions route.
   The role switcher is a demo control, not authentication.
5. **Honest modes.** Each answer carries a mode label. Local and guided answers are never called AI.

## Tools

19 tools; see `/engineering` for live JSON schemas. MCP-compatible in shape (name, description, JSON Schema
input), but no MCP server is exposed.

## State

Demo state (incidents, work orders, audit log, delivered integration keys) lives in each browser's localStorage.
The server is stateless. Reset in Settings restores the seed.
