# Backend Audit and Fixes

**Date:** 2026-10-18  
**Scope:** Backend server, configuration, routes, middleware, validators, controllers, services, AI integration, and Mongoose models.  
**Change scope:** Fixed the reported backend findings within existing code paths. No feature modules or unrelated functionality were added.

## Summary

All ten findings from the audit have been addressed. The changes correct security-sensitive environment handling, bearer authentication, validation output, bcrypt password limits, email normalization, delivery reporting, unbounded list responses, multi-document deletion consistency, and mixed AI model streaming.

## Findings and resolutions

| ID | Original severity | Area | Resolution |
|---|---|---|---|
| B-01 | **High (configuration-dependent)** | [backend/src/config/config.js](./backend/src/config/config.js#L48), [backend/src/controllers/auth.controller.js](./backend/src/controllers/auth.controller.js#L90), [backend/src/app.js](./backend/src/app.js#L57) | **Fixed.** Startup requires `NODE_ENV` and rejects unsupported values. Cookie settings, verification-link exposure, error details, and health reporting use the validated `config.NODE_ENV`. |
| B-02 | **Medium** | [backend/src/middlewares/auth.middleware.js](./backend/src/middlewares/auth.middleware.js#L6) | **Fixed.** Authorization header credentials are parsed case-insensitively. The middleware accepts the cookie or header token and returns the missing-token error only when neither is available. |
| B-03 | **Medium** | [backend/src/validators/auth.validator.js](./backend/src/validators/auth.validator.js#L4) | **Fixed.** Authentication validation responses include field location and message but omit submitted values, preventing password reflection. |
| B-04 | **Medium** | [backend/src/validators/auth.validator.js](./backend/src/validators/auth.validator.js#L33), [backend/src/models/user.model.js](./backend/src/models/user.model.js#L19) | **Fixed.** Registration and login reject passwords over bcrypt's 72-byte limit, and the user schema enforces the byte limit before hashing. |
| B-05 | **Medium** | [backend/src/validators/auth.validator.js](./backend/src/validators/auth.validator.js#L27), [backend/src/controllers/auth.controller.js](./backend/src/controllers/auth.controller.js#L360) | **Fixed.** Registration and login lowercase trimmed email input; resend-verification normalizes its lookup input as well. |
| B-06 | **Medium** | [backend/src/services/mail.service.js](./backend/src/services/mail.service.js#L4), [backend/src/controllers/auth.controller.js](./backend/src/controllers/auth.controller.js#L60) | **Fixed.** Removed the in-memory stream-transport fallback that could masquerade as delivery. Registration reports whether the verification email was sent and clearly says when it was not. Resend-verification returns an error if delivery fails. |
| B-07 | **Medium** | [backend/src/controllers/chat.controller.js](./backend/src/controllers/chat.controller.js#L169) | **Fixed.** Chat and message list endpoints default to a 50-item page while preserving the existing maximum page size and pagination metadata. |
| B-08 | **Medium** | [backend/src/controllers/chat.controller.js](./backend/src/controllers/chat.controller.js#L273) | **Fixed.** Chat and message soft-deletion run in one MongoDB transaction, so the paired updates commit or roll back together. |
| B-09 | **Medium** | [backend/src/services/ai.service.js](./backend/src/services/ai.service.js#L49) | **Fixed.** The next model is tried only if the previous attempt fails before emitting any stream events. Once output is emitted, the error is surfaced rather than mixing responses from different models. |
| B-10 | **Low** | [backend/src/routes/health.routes.js](./backend/src/routes/health.routes.js#L18) | **Fixed.** Health reporting uses the validated environment value from configuration. |

## Verification

- JavaScript syntax checks passed for all **23** files under `backend/src`.
- Focused validation smoke checks passed for email lowercasing, passwords at the 72-byte limit, rejection of passwords over the byte limit, and omission of submitted password values from validation responses.
- The backend `test` script remains a placeholder that exits with an error; no backend automated test suite is configured. Syntax and focused smoke checks do not replace integration tests.
- The existing local `backend/.env` is ignored by Git; its contents were not read.
- The worktree already contained a `.gitignore` change before these fixes. It was left untouched; its current rules ignore `audit.md`, so the report exists locally but is not shown by ordinary `git status`.

## Operational notes

- `npm run dev` defaults to `development` only when `NODE_ENV` is unset. Other startup modes still require `NODE_ENV` to be explicitly set to `production`, `development`, or `test`; unsupported values fail startup.
- Transactional chat deletion requires MongoDB transactions, which are available on replica-set or sharded-cluster deployments. A standalone MongoDB deployment must be configured for transactions before using this deletion path.
- If an AI model fails after it has emitted streaming output, the request now reports the error instead of retrying with a second model and mixing responses.

## Runtime log follow-up

- `Email transporter verification failed. invalid_grant: Bad Request` means Google rejected the OAuth refresh grant used by Nodemailer. This is an external credential/Google OAuth configuration issue, not a server route failure. Re-authorize the configured Gmail account and replace the OAuth refresh token with a newly issued token for the matching OAuth client; ensure the account's OAuth consent and refresh-token access remain valid. Do not paste tokens or client secrets into logs or chat. The `.env` file was not inspected or changed.
- The listed auth, chat, message-fetch, and delete requests returned successful HTTP status codes. The POST message also returned HTTP 200; the warning indicates a tool result could not be associated with the streamed tool-call part, which could leave tool output or citations missing.
- **Fixed:** AI tool-call correlation now retains a stable identifier by streamed call index and aliases provider call IDs to it. This handles provider streams that supply the ID and index on different chunks, avoiding the reported unmatched-result case without changing the client event shape.
- **Follow-up fix:** The stream handler now also registers complete `tool_calls` events (not only incremental `tool_call_chunks`). If a result still arrives without a matching start event, it records the actual returned tool result as a completed part using the result's own ID and name instead of dropping it. This preserves the tool output and search citations in the saved response.

## Dev startup follow-up

The reported `npm run dev` crash occurred because `NODE_ENV` was required but absent from the local environment. The configuration now defaults to `development` only when the `dev` npm lifecycle command is running and `NODE_ENV` is unset. Production and other startup modes still require an explicit supported value, so a missing production setting cannot silently enable development behavior.

Verified that the dev lifecycle selects `development` with an unset `NODE_ENV`, an explicit `production` value is preserved, and a non-dev startup still rejects a missing value. The local `.env` was not read or changed.

## Google OAuth 2.0

Google sign-in is wired through Passport with OAuth state validation, the existing JWT cookie, and the existing frontend login flow. Only Google profiles with a verified email are accepted. A verified email matching an existing account links the Google identity to that same user record; a new verified email creates a verified Google-only account. The password login route and email-verification flow remain in place.

Register the callback URI `http://localhost:4000/api/auth/google/callback` in Google Cloud for local development. In deployed environments, register the callback built from `SERVER_URL`, or set `GOOGLE_CALLBACK_URL` to the exact authorized URI. Google OAuth was smoke-tested through its redirect and account-linking logic; completing a real Google callback requires credentials authorized for that redirect URI.

## Deployment readiness (2026-10-19)

**Status: Not yet ready for a dependable public production deployment.** The code builds and starts locally, but these deployment checks remain:

1. **Production dependency advisories — RESOLVED (2026-10-20):** Compatible updates have been applied to the backend and frontend lockfiles. Nodemailer was upgraded to `^10.1.7` to clear its remaining high-severity advisory; this version requires Node 20+, now declared in `backend/package.json`. Both `npm audit --omit=dev` and full `npm audit` report zero vulnerabilities for each app. Frontend lint/build and backend syntax checks also pass after the updates.
2. **Email verification delivery:** a runtime log reported Gmail `invalid_grant`. Until the Google OAuth refresh grant is renewed and a real verification email is successfully delivered, email registration/verification is not operationally confirmed. Do not deploy while assuming that email delivery works.
3. **Production environment and OAuth registration:** configure `NODE_ENV=production`, the deployment-provided `PORT`, `MONGO_URI`, `JWT_SECRET`, `EMAIL_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_USER`, `GEMINI_API_KEY`, `GROQ_API_KEY`, and `TAVILY_API_KEY` as backend service variables. Set `CLIENT_URL` to the exact frontend origin, `SERVER_URL` to the public backend origin, and `GOOGLE_CALLBACK_URL` to the exact HTTPS callback registered under the Google OAuth client's authorized redirect URIs. Set `VITE_API_BASE_URL` to the public backend origin at frontend build time. Do not commit or share secret values.
4. **Infrastructure:** use HTTPS for both public origins so production cookies work; use a MongoDB replica set or sharded cluster because chat deletion uses transactions. Configure the frontend host to serve the Vite production build with SPA fallback to `index.html`.
5. **Release validation:** the production frontend build passes, frontend lint passes, and backend syntax checks pass for 25 JavaScript files. There is no configured backend automated test suite (`npm test` is a placeholder), no deployment manifest was found, and a real Google callback/email delivery/database transaction has not been verified against production services.

After these items are addressed and smoke-tested on the selected hosting providers, the project can be deployed. The existing `.env` was not opened or modified for this assessment.

## Production-readiness plan

Production readiness is not a single code change. Treat the following as release gates and complete them in order. Do not deploy publicly until every **Must pass** item has evidence.

### Gate 1 — Secure and reproducible release

1. **Resolve dependency advisories — COMPLETE (2026-10-20).** Full `npm audit` and `npm audit --omit=dev` now report zero vulnerabilities in both apps. The backend lockfile updates resolved Axios, `ip-address`, Morgan, `proxy-addr`, and `qs` advisories; Nodemailer was intentionally upgraded to `10.1.7`, and the backend declares Node `>=20`. The frontend lockfile was updated for its dependency advisories. Frontend lint/build and backend syntax checks passed after updating. Re-run these audits in CI and before release so newly disclosed advisories are caught.
2. **Add backend verification.** `backend/package.json` currently has a placeholder `test` command. Replace it with focused automated tests for registration/login/email verification, verified and unverified Google callbacks, linking a Google identity to an existing user without changing `_id`, unauthorized requests, chat ownership, pagination defaults, transactional deletion, and AI tool-result streaming. Run them in CI on every change. **Must pass:** tests pass on a clean install and no test uses real production credentials.
3. **Use a deterministic production command.** Configure the backend host to install from `backend/package-lock.json` and start with `node server.js` (or add/use a production `start` script). Configure the frontend host to install from its lockfile, set `VITE_API_BASE_URL` at build time, run `npm run build`, and publish `frontend/dist`. **Must pass:** both services build from a clean checkout without relying on local `node_modules` or `.env`.

### Gate 2 — Production services and secrets

1. **Provision MongoDB.** Use a managed MongoDB replica set or sharded cluster; deletion relies on transactions. Restrict network access to the backend service, create a least-privilege application database user, and enable automated backups with a documented restore procedure. Verify the Google identity unique sparse index exists in the production database before OAuth rollout. **Must pass:** a restore has been exercised, and a real chat deletion transaction succeeds in a production-like database.
2. **Set service variables in the host's secret manager — NOT YET CONFIGURED.** Railway and Vercel dashboards are not connected to this workspace, so this step must be completed by signing in to those services. The exact names and placement are listed under “Railway/Vercel variable setup” below. **Must pass:** the service starts with production settings and no secrets appear in source control, build assets, or logs.
3. **Finish Google setup.** In the Google OAuth client, add the exact deployed callback URI, for example `https://api.example.com/api/auth/google/callback`. Ensure the OAuth consent screen is published/configured for the intended users and the client is authorized for the deployed frontend. Test a real callback with an account whose Google email is verified, including first sign-in and linking to an existing account. **Must pass:** no `redirect_uri_mismatch`; both cases preserve the existing account identity/data and produce a working app session.
4. **Restore and verify mail.** The observed `invalid_grant` means verification email delivery is currently unconfirmed. Re-authorize Gmail using the same OAuth client configured for Nodemailer, issue a valid refresh token with the required mail scope, and store it as a backend secret. Send a real registration/verification message, verify receipt and link completion, then test resend and the failure response. **Must pass:** mail delivery works after a service restart and invalid credentials produce a clear failure, never a false “sent” response.

### Gate 3 — Public web and session behavior

1. **Use HTTPS and exact origins.** Serve both frontend and API over HTTPS. Configure CORS to allow only the deployed frontend origin with credentials, and ensure the frontend HTTP client sends credentials. Google callback, `SERVER_URL`, `CLIENT_URL`, CORS origin, and the frontend API base URL must all refer to the intended deployed hosts. **Must pass:** browser login, Google callback, logout, and authenticated API requests work in the production browser without CORS or cookie warnings.
2. **Review cookie and CSRF behavior.** The production auth cookie is `SameSite=None; Secure` to support cross-site frontend/API hosting. Keep `HttpOnly`, and add/test CSRF protection or deploy the frontend and API same-site so a stricter `SameSite` policy can be used. CORS alone is not CSRF protection. **Must pass:** legitimate cross-origin sessions work and unauthorized cross-site state-changing requests are rejected.
3. **Configure frontend routing.** The frontend host must serve `index.html` for application routes such as `/login` and `/profile`, while serving built assets normally. **Must pass:** direct navigation and refresh on a nested route do not return a host-level 404.

### Gate 4 — Runtime, limits, and operations

1. **Configure production observability.** Use production-appropriate request logging (not development-style logs), keep OAuth callback query strings and verification tokens out of logs, capture sanitized application errors, and alert on failed health checks, database disconnects, mail failures, and repeated AI provider failures. **Must pass:** operators can diagnose failures without logging tokens, passwords, OAuth codes, or secret values.
2. **Plan provider limits and abuse controls.** Set AI/search provider quotas and spend alerts. Review the chat/auth rate limits for expected production traffic; if the backend will have multiple instances, move rate-limit state to a shared store. **Must pass:** one instance cannot bypass limits by using another instance, and provider spend has alerts/caps.
3. **Exercise deployment operations.** Verify the host injects its assigned port, health checks `/api/health`, graceful shutdown completes, and a failed deploy can be rolled back. Document who owns secret rotation and database restore. **Must pass:** deploy, health check, rollback, and recovery have each been tested once.

### Final go/no-go checklist

- [ ] Dependency audit is currently clear. **Superseded by the 2026-11-01 review below:** current lockfiles report high-severity production dependency advisories.
- [ ] Backend automated tests exist and pass; frontend lint and production build pass from clean installs.
- [ ] Railway/Vercel production environment variables are configured in their dashboards; no local `.env` is deployed or committed. (Instructions prepared below; dashboard configuration still outstanding.)
- [ ] MongoDB transactions, unique Google identity index, backups, and restore have been tested.
- [ ] Real Google sign-in, existing-account linking, email verification, and resend have been tested using production callback and OAuth credentials.
- [ ] HTTPS, CORS, cookies, CSRF protection, and frontend route fallback have been tested in a real browser.
- [ ] Health monitoring, sanitized logs, rate-limit behavior, provider spend alerts, and rollback procedure are operational.

Once all boxes have evidence, deploy first to a private/staging environment, run the same smoke tests there, and then promote to production. The findings above are a readiness plan; they do not claim the external hosting, Google, mail, or database checks have already been performed.

**Audit update (2026-10-20):** The dependency-audit gate is complete locally. This closes only the dependency-advisory item; it does not change the overall deployment status until the other checklist items have been completed and verified.

### Railway/Vercel variable setup

The host projects/services must exist before these variables can be entered. If they do not exist yet:

1. Create a Railway project and deploy the backend from this repository with the service root directory set to `backend`; use `node server.js` as the start command. Wait for Railway to assign the public backend domain.
2. Create a Vercel project from this repository with the root directory set to `frontend`; use `npm run build` and `dist` as the output directory. Wait for Vercel to assign the frontend domain.
3. Use those two HTTPS domains when filling in the origin/callback variables below. Enter values in the provider dashboards directly; do not paste credentials into chat, source files, or frontend variables. Redeploy each service after adding or changing variables.

**Railway backend service → Variables** (backend secrets stay here):

| Variable | Value to enter |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Use the port supplied by Railway. Do not hardcode a local port; confirm this variable exists for the service because backend startup currently requires it. |
| `MONGO_URI` | Production MongoDB connection string for a replica-set/sharded deployment with transactions enabled. |
| `JWT_SECRET` | A newly generated, high-entropy secret used only to sign app login tokens. |
| `EMAIL_SECRET` | A separate newly generated, high-entropy secret for email-verification tokens. |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID used by the backend. |
| `GOOGLE_CLIENT_SECRET` | Matching Google OAuth client secret. |
| `GOOGLE_CALLBACK_URL` | `https://<railway-backend-domain>/api/auth/google/callback`; must exactly match a URI registered in Google Cloud. |
| `GOOGLE_REFRESH_TOKEN` | Valid Gmail OAuth refresh token for the configured client with the mail-send authorization; the previously observed `invalid_grant` must first be resolved. |
| `GOOGLE_USER` | Gmail address that Nodemailer is authorized to send from. |
| `GEMINI_API_KEY` | Gemini provider key. |
| `GROQ_API_KEY` | Groq provider key. |
| `TAVILY_API_KEY` | Tavily provider key. |
| `SERVER_URL` | `https://<railway-backend-domain>` (no trailing path). |
| `CLIENT_URL` | `https://<vercel-frontend-domain>` (no trailing path). |

Railway often injects `PORT` automatically; confirm it is present in the deployed service environment. If Railway does not provide it for the selected service type, set the port according to that service's assigned port configuration. Never put these backend secrets in Vercel.

**Vercel frontend project → Settings → Environment Variables:**

| Variable | Value to enter |
|---|---|
| `VITE_API_BASE_URL` | `https://<railway-backend-domain>` (no trailing path). Select Production; also set Preview only if preview deployments are intentionally configured to use a safe backend. |

`VITE_API_BASE_URL` is embedded in the frontend build and is a public API origin, not a secret. Never set backend secrets as `VITE_*` variables.

**After adding variables:**

1. In Google Cloud, add the exact Railway callback URL to the OAuth client's authorized redirect URIs. Ensure the OAuth consent/audience configuration permits the account used for testing.
2. Redeploy Railway and Vercel so the backend reads its runtime variables and Vite rebuilds with its API URL.
3. Open the deployed frontend and test password login, Google login/callback, authenticated `/api/auth/get-me`, logout, email verification/resend, and `/api/health`. Confirm browser requests use the intended HTTPS origins and cookies are sent.
4. Do not mark the checklist item complete until both hosts are configured, their deployments are healthy, and no local `.env` is included in either deployment.

**Current status:** configuration instructions are prepared, but the Railway/Vercel dashboards have not been accessed and no environment value has been set or verified. The local `.env` was not opened or changed.

---

# Deployment Readiness Review

**Review date:** 2026-11-01  
**Scope:** Current backend and frontend source/configuration, dependency lockfiles, available docs, and local validation commands.  
**Secrets:** `backend/.env` is ignored and not tracked. It was not opened or inspected. Do not copy secret values into this report, Git, frontend variables, or chat.  
**Verdict:** **NO-GO for public production deployment today.** A private staging deployment is possible only with isolated/test data, restricted access, and controlled provider quotas. Resolve the P0 items and verify the external integrations before launch.

## Blocking items — complete before production

### P0-1. Resolve dependency advisories

The current dependency audit reports:

| App | Production dependencies | Full dependency tree |
|---|---|---|
| Backend | 3 high, 0 moderate | 3 high, 0 moderate |
| Frontend | 1 high, 0 moderate | 2 high, 6 moderate |

Affected package families include `body-parser`, `follow-redirects`, and `zod`. The reported advisories include remotely triggerable denial-of-service and credential-handling issues. The frontend’s full-tree report also includes moderate ESLint/`minimatch` findings in development tooling; distinguish these from production runtime dependencies, but update them before relying on an exposed CI/build environment.

**Required:** from each app directory, apply compatible lockfile updates (the audit reported fixes available), inspect the package and lockfile diffs, then rerun `npm audit`, `npm audit --omit=dev`, lint, and build. Do not deploy while any high-severity production advisory remains without an explicit, reviewed mitigation.

### P0-2. Add CSRF protection or change the cookie/deployment architecture

Production login cookies use `SameSite=None; Secure` to support a frontend and API on different sites. The API accepts credentialed cross-origin requests from `CLIENT_URL`, but there is no CSRF token/origin validation on state-changing authenticated operations. CORS is not a CSRF defense. Separate Vercel/Railway domains are also cross-site; some browsers/privacy settings block third-party cookies, which can break session persistence.

**Required:** prefer a same-site custom-domain setup (for example, frontend and API subdomains under one registrable domain, or a same-origin API proxy), then use the strictest compatible cookie policy. Add and test CSRF protection for state-changing requests, including chat deletion and message creation. If retaining cross-site cookies, verify current browser support and provide a CSRF defense independent of CORS.

**Must pass:** legitimate login, Google callback, reload/session restoration, logout, and authenticated requests work in major target browsers; a forged cross-site state-changing request is rejected.

### P0-3. Verify real email and Google OAuth credentials end to end

An earlier runtime log reported Gmail OAuth `invalid_grant`. The mail service only warns when startup verification fails and the API process continues, so a healthy process does not prove that verification email works. Production Google callback URIs and host settings also have not been verified from the provider dashboards.

**Required:** re-authorize Gmail with the matching OAuth client and required mail-send scope, replace the invalid refresh grant in the backend host’s secret manager, and test registration, delivery, link expiry, verification, resend, and delivery failure. Register the exact production callback URL in Google Cloud; verify OAuth consent/audience and account-linking behavior. Test successful and rejected Google login from the real HTTPS deployment.

### P0-4. Add automated coverage for critical workflows

There are no test/spec files or CI workflows in the repository. The backend `npm test` command is a placeholder that exits with failure; the frontend has lint/build scripts but no automated test script.

**Required before launch:** replace the placeholder with repeatable tests. At minimum cover registration and verification, password and Google login, cookie/session behavior, ownership/authorization, rate limits, chat CRUD and soft deletion, SSE completion/error handling, citation persistence/rendering, and production CORS/cookie configuration. Run lint, tests, and production builds from clean installs in CI on every release.

## High-priority readiness work

### Production configuration and secrets

Backend startup requires `PORT`, `MONGO_URI`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `JWT_SECRET`, `EMAIL_SECRET`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `TAVILY_API_KEY`, and `NODE_ENV`. Set `GOOGLE_USER` for Gmail sending and configure `SERVER_URL`, `CLIENT_URL`, and `GOOGLE_CALLBACK_URL` for the deployed HTTPS origins. `AI_REQUEST_TIMEOUT_MS` and `AI_MAX_OUTPUT_TOKENS` are optional.

Use the hosting provider’s secret store for backend credentials; use only the public API origin as `VITE_API_BASE_URL`. Generate separate, high-entropy JWT and email-token secrets. Verify secrets exist without printing their values. Rotate any credentials that may have been exposed. Provide a checked-in `.env.example` containing names and safe placeholders only; never deploy the local `.env`.

The current config requires `PORT` at startup even though `server.js` has a fallback. Confirm the selected host injects `PORT`; set `NODE_ENV=production` explicitly. Validate timeout/token-limit values as positive bounded numbers before relying on them.

### Database deployment and recovery

Chat deletion uses a MongoDB transaction. Use a replica set/sharded cluster (Atlas qualifies when correctly configured); a standalone Mongo deployment will fail this operation. The schemas depend on unique and TTL indexes, including the unique sparse Google identity index.

**Required:** verify production indexes are created and existing data has no conflicting duplicates; use least-privilege database credentials and network allowlists; enable automated backups; perform a restore test; confirm TTL cleanup and soft-delete retention behavior. Active conversations remain stored until deleted; document retention and deletion behavior for users.

### Proxy-aware throttling and scale

Rate-limit state is in process memory. Limits reset on restart and do not aggregate across replicas. Auth limits use `req.ip`, but Express proxy trust is not configured in the app; behind a hosting proxy, clients may all appear to have the proxy’s IP, weakening or over-applying limits.

**Required:** configure Express proxy trust only for the actual host/proxy chain and verify the observed client IP in a safe test. If running multiple backend instances, use a shared rate-limit store. Confirm limits, provider quotas, maximum usage, and spend alerts using realistic traffic.

### Privacy, browser logging, and operational observability

The frontend auth service logs the full registration response (`console.log(response)`), which includes user data, in the browser console. Remove this before release. Backend logs should use a production-appropriate format and avoid credentials, email-verification tokens, OAuth callback query data, prompts, and provider error payloads where they can expose user content or secrets. App-level skips for verification and OAuth paths do not control hosting/proxy access logs.

Define a privacy notice and retention policy covering user accounts, stored prompts/answers, MongoDB retention, and data sent to Google/Groq/Tavily and email providers. Establish alerts for health-check failures, database disconnects, mail failures, AI/search errors, and provider spending.

The current `/api/health` reports database connectivity and environment, but does not check AI or mail-provider readiness. Keep liveness distinct from readiness and ensure monitoring does not require exposing secrets or sensitive provider diagnostics.

### Hosting, routing, domains, and runtime

There is no checked-in deployment manifest or CI/CD workflow. The backend package has no `start` script; the intended command is `node server.js`. Configure the frontend host to build from `frontend` using `npm run build`, serve `dist`, and rewrite application paths (such as `/login` and `/profile`) to `index.html`. Configure the API host to build/install from `backend`, run `node server.js`, and probe `/api/health`.

Set `VITE_API_BASE_URL` before building the frontend; Vite embeds it into the deployed bundle. Set `CLIENT_URL`, `SERVER_URL`, and the exact callback URL to the real HTTPS domains. Confirm allowed origins, credentialed CORS, cookies, OAuth redirect, TLS, custom-domain/DNS, and SPA refresh behavior in the deployed browser. Pin and test a supported Node LTS release compatible with the lockfiles and Vite version.

Before public release, rehearse rollback, restart/shutdown, migration/index deployment, and database recovery. Use a restricted staging environment first and keep staging data/provider credentials separate from production.

## Documentation and UX accuracy

The root `Readme.md` does not match the current runtime configuration: it documents `MISTRAL_API_KEY`, while the backend currently requires `GROQ_API_KEY`; it also omits several required runtime/deployment variables and does not provide deploy instructions. Update it and the environment template after selecting the final hosts and architecture. Ensure no secrets or real deployment values enter frontend build variables.

## Verification completed for this review

- `npm run lint` — **passed**.
- `npm run build` — **passed**.
- Backend JavaScript syntax checks — **passed**.
- Backend `npm test` — **failed as expected** because it is a placeholder (`Error: no test specified`); no actual backend test suite exists.
- `npm audit --json` — **failed with advisories**: backend 3 high; frontend 2 high and 6 moderate across the full dependency tree.
- `npm audit --omit=dev` — **failed with production advisories**: backend 3 high; frontend 1 high.
- No production host, live secrets, Google OAuth dashboard, Gmail delivery, MongoDB backup/restore, or real production-browser flow was tested. The local `.env` was not read.

## Go/no-go checklist

- [ ] Backend and frontend production dependency audits have no unresolved high/critical advisories.
- [ ] CSRF protection and production cookie/domain strategy are implemented and browser-tested.
- [ ] Gmail delivery and Google OAuth callback/linking pass on real HTTPS staging.
- [ ] Backend and frontend automated tests pass in CI; the placeholder backend test command is removed.
- [ ] Secrets and exact production URLs are configured only in hosting secret/environment stores.
- [ ] Production MongoDB is transaction-capable, indexes are verified, and backup restore is tested.
- [ ] Proxy-aware, shared rate limiting and provider quotas/spend alerts are verified.
- [ ] Client-side PII logging is removed; privacy, retention, sanitized logs, and alerts are in place.
- [ ] SPA fallback, health check, rollback, and real deployment smoke tests pass.

**Decision:** do not launch publicly until every blocking item above is resolved and tested. A successful frontend build alone is not evidence that authentication, email, OAuth, database transactions, or production hosting are ready.
