# Operations, security and privacy

## Deployment
Vercel, Next.js preset. `npm run build` runs the evaluation harness first (`prebuild`) and fails the build if any
check fails. No database or other service is required.

## Live AI
Off unless `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` and `LIVE_AI_ACCESS_CODE` are set. Controls:
access code (constant-time compare), per-session hourly cap, per-instance per-minute cap, 15 s timeout per call,
max 4 tool rounds and 6 tool calls per round, 700 output tokens, circuit breaker (3 failures → 60 s pause),
automatic fallback to local mode with a notice.
Limits are held in memory per serverless instance, so they are best effort. There is no shared quota store, which is
why live AI is restricted to holders of the access code rather than open to the public.

## Security
* Keys only in server environment variables (`server-only` import guards the live module).
* CSP `default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`; no third-party scripts or fonts.
* JSON-only APIs with 8 KB body limit; zod validation everywhere; generic error messages.
* No shell, SQL, filesystem or network access is reachable by the model. No equipment control exists.
* CSV export neutralises formula injection.

## Privacy
No cookies, analytics, fingerprinting or location. Questions are not logged server-side. Demo state and the audit
log stay in the visitor's browser. Nothing records whether a specific person opened the demonstration.
With live AI enabled, the question and tool outputs (synthetic data only) are sent to the configured provider.
