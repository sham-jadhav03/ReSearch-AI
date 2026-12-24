# ResearchAI · Manual DevOps implementation guide

Use this workbook alongside [devops.md](devops.md). **Work through one phase at a time.** Phases 0 and 1 record the native and container checks. Phase 2 covers the automated checks and image release. Phases 3–7 remain planned. Check a box only after you have seen the expected result.

[Preparation](#phase-0-establish-a-baseline) · [Compose](#phase-1-run-the-stack-locally) · [Every endpoint](#endpoint-checklist) · [CI and images](#phase-2-test-and-publish-images) · [Cloud VM](#phase-3-deploy-manually-to-a-vm) · [HTTPS and releases](#phase-4-enable-https-and-rehearse-releases) · [Monitoring](#phase-5-monitor-and-recover) · [Terraform](#phase-6-reproduce-the-infrastructure) · [Kubernetes](#phase-7-practice-kubernetes)

**First deployment goal.** Complete Phases 0–4, including a manual rollback, and the basic alerts and backup check in Phase 5. You can keep releasing manually. Automating delivery, Terraform and Kubernetes are later exercises.

## What exists today

| Verified in this checkout | What that means for your work |
| --- | --- |
| [Backend Dockerfile](../backend/dockerfile) and [frontend Dockerfile](../frontend/dockerfile) | Both filenames are lowercase `dockerfile`. Specify the filename explicitly on Linux. Both images already have health checks and both build contexts have a `.dockerignore`. |
| [Frontend Nginx file](../frontend/nginx.conf) | The frontend image copies this file for static assets and React fallback. The [local edge proxy](../infra/nginx/local.conf) handles API and streaming routes. |
| [Local Compose stack](../docker-compose.yml) | Phase 1 uses four services. The [CI workflow](../.github/workflows/ci.yml) packages the API and web services for deployment. |
| [Express application](../backend/src/app.js) and [React routes](../frontend/src/APP/routes/AppRoutes.jsx) | There are 14 API method/path pairs and five named browser routes. Use the checklist below for each environment. Existing browser tests use simulated responses. |

### The deployment you will build

This example uses one public origin, an Ubuntu VM on AWS EC2, GitHub Container Registry (GHCR), and MongoDB Atlas. These are suggested choices. Confirm your database and hosting before paying for anything. Replace `research.example.com` with a domain you control.

**Practice first.** Staging is a rehearsal with test accounts and a separate database. For your first run of Phases 3–5, use a test VM and a hostname such as `staging.research.example.com`. Substitute that hostname in the production column, DNS, certificate and Google callback settings. Keep the real production database disconnected. After the rehearsal, promote the same two image digests to the production environment with its own settings.

```text
Release    Git commit → GitHub Actions → two images in GHCR → manual pull on VM
Request    Browser → https://research.example.com → host Nginx
              ├─ /api/chat/message → Express :4000 → streamed events back to browser
              ├─ /api/*            → Express :4000 → MongoDB, Google, mail and AI services
              └─ all other paths   → frontend Nginx :8080 → React and static assets
```

The **reverse proxy** receives browser traffic and chooses a service by URL. The **frontend Nginx** inside the image serves the built files. Locally, run the reverse proxy as a third Compose service called `edge`. On the VM, host Nginx takes over that role and handles HTTPS. Each API request crosses one trusted proxy in this design.

## Phase 0. Establish a baseline

**Goal.** Learn which checks already work before adding Docker networking.

### Baseline results · 20 December 2026

**The native sign-in and research check passed. Google sign-in and Gmail delivery are pending.** The test used a separate local MongoDB replica set and an in-memory inbox. No verification email left the machine.

| Check | Observed result |
| --- | --- |
| Starting point | Local branch `devops-phase-0` from `devops` at `44e1771`. The guide was already untracked. |
| Tools | Git 2.50.1, Node 24.24.0 in an isolated folder, npm 11.19.0, Docker Engine 29.10.2 in Linux mode, Compose 5.8.1. System Node 26 was left unchanged. |
| Clean installs | Both lockfiles installed successfully. npm flagged one moderate transitive `semver` issue in the backend. The frontend reported zero. No dependency versions were changed. |
| Automated checks | 13 backend tests and 8 Playwright tests passed. ESLint and the frontend production build passed. The Playwright suite uses simulated responses. |
| Native app | Frontend and database readiness both returned 200. A transaction committed in the test database. A locally captured verification link worked, password sign-in and session lookup returned 200, and one real question produced an answer. |
| Saved history | The chat POST returned 200 with an event stream. The browser tool could not capture the raw stream body. MongoDB stored the question and answer, and Chromium reopened the answer after a refresh. Logout returned 200 and the next session check returned 401. |
| Cleanup | The temporary database, API, Vite and browser test servers stopped. Ports 27184, 4000, 5173 and 5178 were free. |

**Before repeating the baseline**, use an isolated database. The existing native and production files referenced the same MongoDB URI when checked. The baseline used a process override. The existing files were left intact. Check your database selection before using the normal startup command.

### Baseline checklist

- [x] From the repository root, record `git status --short --branch` and `git rev-parse HEAD`. Work on a separate branch. Keep a private record of the commit, environment, checks and failures.
- [x] Install Git, Node.js 24 with npm, Docker with Linux containers, and the Compose plugin. Check `node --version`, `docker version` and `docker compose version`. Use PowerShell on Windows or a terminal on Linux. Commands below start at the repository root unless a different location is given.
- [x] Run these checks. The browser suite needs Chromium and a free port 5178. Run the install step once per new environment.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm test --prefix backend
npm run lint --prefix frontend
npm run build --prefix frontend
cd frontend
npx playwright install chromium
npm run test:e2e
cd ..
```

- [x] For the native app, follow [local setup](../Readme.md#run-locally) with an isolated database. Start `npm start --prefix backend` and `npm run dev --prefix frontend` in separate terminals. Open `http://localhost:5173` and `http://localhost:4000/api/health`. Sign in and send one question. Stop both with Ctrl+C when done.
- [x] Prepare a disposable test database and an isolated test inbox. Use sample questions only. Live mail, model and search requests can consume quota. The separate `npm run eval` uses a live model and stays out of routine CI.
- [ ] Confirm the intended Google test account and complete a real sign-in after fixing the callback below. A captured message proves the verification flow only. Check actual inbox delivery separately.

### Decide the environment values

An **origin** is the scheme, hostname and port the browser sees. Keep these values free of trailing slashes and the `/api` suffix. This guide uses a same-origin proxy for containers. The [README's separate-host example](../Readme.md#separate-docker-images) uses an explicit public API address.

| Setting | Native development | Local Compose | Production VM |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | `development` | `production` |
| `PORT` / `SERVE_FRONTEND` | `4000` / `false` | `4000` / `false` | `4000` / `false` |
| `CLIENT_URL` | `http://localhost:5173` | `http://localhost:8080` | `https://research.example.com` |
| `SERVER_URL` | `http://localhost:4000` | `http://localhost:8080` | `https://research.example.com` |
| `TRUST_PROXY_HOPS` | `0` | `1` | `1` for the direct proxy shown |
| `VITE_API_BASE_URL` | Leave unset for Vite dev | Explicit empty build argument | Same previously built image |

- [x] Prepare local settings. The [backend template](../backend/.env.example) and [frontend template](../frontend/.env.example) contain no credentials. Existing private development settings stay in `backend/.env`. This machine has ignored overrides for `backend/.env.phase0` and `backend/.env.compose`, with distinct signing keys. Supply the VM environment during Phase 3.
- [x] Check the presence of `MONGO_URI`, separate `JWT_SECRET` and `EMAIL_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_USER`, `GOOGLE_REFRESH_TOKEN`, `GEMINI_API_KEY`, `GROQ_API_KEY` and `TAVILY_API_KEY` against [the startup checks](../backend/src/config/config.js). Presence alone does not verify the provider accepts a credential.
- [ ] Google returned `redirect_uri_mismatch`. In the [Google web client's authorized redirects](https://developers.google.com/identity/protocols/oauth2/web-server), register `http://localhost:4000/api/auth/google/callback` for native development. Register `http://localhost:8080/api/auth/google/callback` before testing Compose. Check that `GOOGLE_CALLBACK_URL` matches exactly. Retry Google sign-in and verify the user returned by `/api/auth/get-me`.
- [ ] Gmail SMTP verification returned `EAUTH invalid_grant`. Reauthorize the sender under the same OAuth client and update `GOOGLE_REFRESH_TOKEN` privately in `backend/.env`. Restart the API, check transporter readiness and confirm delivery to the test inbox. See [Google's refresh token guidance](https://developers.google.com/identity/protocols/oauth2#expiration) and [Nodemailer OAuth2](https://nodemailer.com/smtp/oauth2).
- [x] Verify a [transaction-capable MongoDB deployment](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/) for the baseline. Deletion uses a transaction. For Atlas, use a database-specific user, [allow the connecting host's outbound IP](https://www.mongodb.com/docs/atlas/security/ip-access-list/) and omit the database container. If self-hosting, configure a replica set, authentication, a named volume per database member and backups. Verify that member names resolve inside Docker. A standalone database can pass health checks and still fail deletion.

### Repeat the isolated run on this Windows machine

The temporary runtime and initialized replica set live under `%TEMP%\ResearchAI-Phase0-runtime-44e1771`. The folder also holds a private `baseline.md` record. If temporary files have been cleared, prepare a fresh test replica set and update the ignored override before starting the API.

In one PowerShell terminal, start the existing test database. Keep it bound to loopback.

```powershell
$runtime = "$env:TEMP\ResearchAI-Phase0-runtime-44e1771"
mongod --dbpath "$runtime\db" --port 27184 --bind_ip 127.0.0.1 --replSet researchPhase0 --logpath "$runtime\mongo.log" --logappend --oplogSize 64 --wiredTigerCacheSizeGB 0.25
```

In a second terminal, start the API from the repository root. The override selects the isolated database and signing keys. The application reads the remaining development credentials from `backend/.env`. Check for an existing shell override before starting.

```powershell
if (Test-Path Env:MONGO_URI) { throw "Use a fresh shell without a MongoDB override." }
$env:Path = "$env:TEMP\ResearchAI-Phase0-runtime-44e1771\node_modules\node-win-x64\bin;$env:Path"
Set-Location backend
node --env-file=.env.phase0 src/server.js
```

In a third terminal, run `npm run dev --prefix frontend` from the root. Use a new disposable test account. The one-time in-memory inbox is gone. A normal registration attempts real mail delivery. In development the registration response also supplies a private `verificationUrl` for testing confirmation independently. Stop all three terminals with Ctrl+C when finished.

**Pass when** the checks succeed and a real question reaches the native backend. Record any skipped external integration as unverified.

## Phase 1. Run the stack locally

**Status on 20 December 2026.** Four services ran locally. Live research, comparisons, saved citations, deletion and recovery passed. Google sign-in and live Gmail delivery still need the account settings described below.

### 1A. Inspect the images

- [x] Built [backend/dockerfile](../backend/dockerfile) with the backend context. The API runs as `node` on 4000. Its health check requires MongoDB connectivity.
- [x] Built [frontend/dockerfile](../frontend/dockerfile) with the frontend context. The build stage installs from the lockfile. The final image serves `dist` as `nginx` on 8080, using [frontend/nginx.conf](../frontend/nginx.conf).
- [x] Reviewed [backend](../backend/.dockerignore) and [frontend](../frontend/.dockerignore) exclusions. Credentials stay outside the images. The Compose frontend build explicitly passes `VITE_API_BASE_URL: ""` for [same-origin requests](../frontend/src/APP/apiBaseUrl.js).

To practice building each image separately, run the commands below. The trailing equals sign selects relative API paths. Omitting this Docker argument uses the standalone image's localhost default. [Vite embeds browser variables](https://vite.dev/guide/env-and-mode) in the bundle, so keep private values out of build arguments.

```sh
docker build -f backend/dockerfile -t research-api:local backend
docker build -f frontend/dockerfile --build-arg VITE_API_BASE_URL= -t research-web:local frontend
```

### 1B. Prepare Compose and the database

From the repository root, use Node.js 24 and a recent Docker Compose plugin. Keep your existing `backend/.env`. On a fresh checkout, copy [the backend template](../backend/.env.example) to `backend/.env` and supply the provider and email settings listed in Phase 0. Compose supplies its own database URI and signing keys.

```sh
node infra/docker/setup-local.mjs
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
docker compose ps
docker compose exec edge nginx -t
docker compose exec frontend nginx -t
```

Open [the app](http://localhost:8080) and [API readiness](http://localhost:8080/api/health). Expect four healthy services and JSON with `database` set to `connected`. Use `docker compose logs --tail 50 backend edge` privately when diagnosing a failure. Avoid sharing the output of a fully expanded Compose configuration.

| Service | How it works |
| --- | --- |
| `mongo` | A single-member `rs0` replica set on an internal database network supports transactions. The [initialization script](../infra/docker/mongo-init.js) creates a database-scoped account on first boot. The [readiness script](../infra/docker/mongo-ready.js) initializes an unconfigured replica set and waits for a writable primary. |
| `backend` | Waits for the primary. Reads `backend/.env` followed by `backend/.env.compose`. The override points to `mongo:27017/research_compose` and sets the two browser-facing URLs to `http://localhost:8080`. Only the API joins both networks. |
| `frontend` | Builds the same-origin app. Unprivileged Nginx serves assets, returns the React entry point for client routes and rejects API paths that reach it directly. |
| `edge` | Waits for healthy app services and exposes only `127.0.0.1:8080:80`. Its health check probes both the home page and API readiness. |

- [x] [Local setup](../infra/docker/setup-local.mjs) generated independent database credentials in `infra/docker/.env.mongo` and filled the reserved URI in `backend/.env.compose`. Both files are ignored by Git. A second run preserved them. Keep them with the `mongo-data` and `mongo-config` volumes. If they go missing, recover the matching files from a private backup. Generating another password does not change a user already stored in MongoDB.
- [x] Verified [service readiness ordering](https://docs.docker.com/compose/how-tos/startup-order/), [networking](https://docs.docker.com/compose/how-tos/networking/) and `unless-stopped` restarts. The API has 20 seconds to stop and MongoDB has 30. A failing health check alone does not restart a process.
- [x] Sampled resource use with `docker stats --no-stream`. The startup sample was roughly 286 MiB for MongoDB, 84 MiB for Express and 14 MiB per Nginx container. Measure sustained traffic before choosing limits. These local figures are a baseline.

### 1C. Write the proxy rules

[Local proxy configuration](../infra/nginx/local.conf) uses Docker DNS to refresh upstream addresses after a service is replaced. The VM column remains a Phase 4 plan.

| Path | Local upstream | VM upstream | Required result |
| --- | --- | --- | --- |
| Exact `/api/chat/message` | `http://backend:4000` | `http://127.0.0.1:4000` | Stream the POST response as events arrive. |
| Exact `/api` and prefix `/api/` | `http://backend:4000` | `http://127.0.0.1:4000` | Preserve methods, cookies, query strings, redirects and error status codes. |
| Remaining `/` paths | `http://frontend:8080` | `http://127.0.0.1:8080` | Serve assets and React's history fallback. |

- [x] Preserved the full request path with [`proxy_pass`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass), set the 10 KB request limit and checked that unknown API paths return JSON. The proxy overwrites the forwarding headers. The API [trusts one hop](https://expressjs.com/en/guide/behind-proxies/) in this setup.
- [x] Used HTTP/1.1 with no upstream Connection header, disabled [response buffering](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_buffering), caching and gzip on the chat stream, and set a 180-second read timeout.
- [x] Checked access logs for test markers in query strings, referrers and request bodies. The edge and API logs record paths without query arguments. Neither test stack logged the checked sensitive values.

### 1D. Verify, restart and recover

Run the [endpoint checklist](#endpoint-checklist) before and after changes. To repeat the persistence test, save a cited answer, run the first two commands and reopen it. Then run the final command and check the same passage again. Recreating containers briefly interrupts the application.

```sh
docker compose stop
docker compose up -d --wait --wait-timeout 180
docker compose up -d --force-recreate --wait --wait-timeout 180
```

- [x] The live research answer arrived in 21 chunks with two citations. A follow-up reused the conversation. Chromium reopened the exact stored passage after reload. A live three-provider comparison produced a saved table.
- [x] The same citations and comparison survived stop/start, full recreation and API-only replacement. Nginx recovered without a manual reload. Cancelling a separate live stream preserved the accepted question without a partial answer.
- [x] A second disposable account received 404 for reading or deleting the first account's chat. The owner successfully soft-deleted the test comparison in a transaction. Sign-out ended the browser session.
- [x] Tested a fresh local clone with the pending changes overlaid and newly generated settings. A separate test project used empty volumes, synthetic provider settings and in-memory mail on port 18080. Registration, resend, confirmation, login, logout and all four rate limits passed there. The disposable project was removed afterward.
- [ ] Google rejected the local redirect with `redirect_uri_mismatch`. Register `http://localhost:8080/api/auth/google/callback` on the configured web client. The proxy preserved the correct callback and handled cancellation.
- [ ] Live Gmail verification returned `invalid_grant`. Reauthorize the sender as described in Phase 0. After editing `backend/.env`, run `docker compose up -d --force-recreate --no-deps --wait backend` to reload the credentials. Check real inbox delivery and Google login before marking the external checks complete.

**Pause or recover.** Use `docker compose stop` to pause. For normal updates run `docker compose up -d --build --wait`. If a proxy edit fails, check `docker compose exec edge nginx -t` and correct the error before `docker compose exec edge nginx -s reload`. Keep the named volumes. Removing them deletes local users and conversations. Backups and production deployment belong to later phases.

## Endpoint checklist

Run the full sequence through local Compose and again on HTTPS staging before the first public release. Use a browser with Developer Tools → Network open and **Preserve log** enabled for redirects. For raw JSON and negative tests, use a private API client with its cookie jar enabled. Log in there separately. Keep saved tokens, private URLs and headers out of screenshots and reports.

Use two disposable accounts you control, A and B, and a disposable conversation. Check each row in your own run record. The route definitions are [health](../backend/src/routes/health.routes.js), [auth](../backend/src/routes/auth.routes.js), [chat](../backend/src/routes/chat.routes.js) and [browser](../frontend/src/APP/routes/AppRoutes.jsx).

### Browser routes

| Open or refresh | Expected behavior |
| --- | --- |
| `/` | A signed-out visitor sees the landing page and can inspect the NASA example. A signed-in visitor sees the workspace. |
| `/landing` | React redirects to `/`. |
| `/register` | The form loads directly. Invalid input shows feedback. A successful registration shows the inbox and resend option. |
| `/login` | Email and Google sign-in are available. A verified login opens the workspace. |
| `/profile` | Signed-out visitors reach `/login`. Signed-in visitors see their own account, theme control and sign-out action. |
| Unknown browser path, then `/api/missing` | The browser route returns home. The unknown API route returns HTTP 404 JSON. HTML on an API request means the proxy is sending it to React. |

Repeat the workspace check on a phone-sized viewport. Open the history drawer and the comparison dialog, switch theme, refresh and check that JS, CSS, fonts and the day or night illustration load successfully.

### API routes in test order

Each numbered row represents one distinct method and path. Use the environment's browser origin for proxied checks. For the native baseline, use the backend origin for API requests.

| ID | Method and path | Action and expected result |
| --- | --- | --- |
| 01 | GET `/api/health` | Expect 200 with `status=ok` and `database=connected`. A running API with a disconnected database reports 503. Initial database failure can prevent the server from listening at all. |
| 02 | GET `/api/auth/get-me` | Start signed out and expect 401. Repeat after login and refresh for 200 with A's profile. Repeat after logout for 401. |
| 03 | POST `/api/auth/register` | Send a fresh `username`, `email` and `password`. Expect 201, `verified=false` and no login session. Check `verificationEmailSent` and actual inbox delivery separately. Invalid username should return 400. |
| 04 | POST `/api/auth/resend-verification` | Send A's `email` before confirmation. Expect 200 and a new email. After verification expect 400. |
| 05 | GET `/api/auth/verify-email?token=…` | Open the fresh email link. Expect 200 HTML with the confirmation form. Before pressing Confirm, sign-in should still fail. Invalid or expired tokens give 400. |
| 06 | POST `/api/auth/verify-email` | Submit **Confirm Email**. The form sends `token`. Expect 200 HTML with a login link. An invalid token gives 400. |
| 07 | POST `/api/auth/login` | Submit `email` and `password`. Expect 400 before verification or with a wrong password, then 200 and an HttpOnly `token` cookie after verification. Check `Secure` on production HTTPS. |
| 08 | GET `/api/chat` | While signed in, expect 200 and A's conversations. Check again after sending and deleting. Try `?page=1&limit=2` and inspect `pagination`. |
| 09 | POST `/api/chat/message` | Run both message examples below. Expect HTTP 200 and a complete event stream. Try an empty message for 400. Check the result of a follow-up in the same conversation. |
| 10 | GET `/api/chat/:chatId/messages` | Substitute the `chatId` from `start`. Expect 200 in chronological order. Refresh and reopen a citation. Try `?page=1&limit=2`. Malformed IDs give 400. |
| 11 | POST `/api/auth/logout` | Expect 200 and the session cookie cleared. Refresh the profile. Repeat rows 02 and 08 signed out and expect 401. |
| 12 | GET `/api/auth/google` | Start a Google login for B in a separate browser profile. Expect a redirect to Google. Keep the same browser through the callback. |
| 13 | GET `/api/auth/google/callback` | Complete Google consent and let Google return to this endpoint. Expect a session and redirect to `CLIENT_URL`. Check row 02 for B. Test cancellation separately and confirm no signed-in session is created. |
| 14 | DELETE `/api/chat/delete/:chatId` | With A's valid disposable ID, B must receive 404 for reading or deleting it. Return to A, sign in and delete that conversation. Expect 200, disappearance from history and 404 on a subsequent read. This marks the chat and messages as deleted. |

**Boundary checks.** All four chat routes require a session. Test signed out with a disposable ID and expect 401. Use only seeded test records for ownership and deletion checks. In isolation, check the [auth limits](../backend/src/middlewares/authRateLimit.middleware.js) of 5 registrations, 10 logins and 3 resend requests per minute per IP, and the [chat limit](../backend/src/middlewares/rateLimit.middleware.js) of 10 messages per minute per user. Expect 429 when exceeded. Use mocked services or invalid local test inputs to avoid sending repeated email or paid requests.

### Inspect a streamed answer

In the workspace ask the example question, or send this JSON as an authenticated POST with `Content-Type: application/json` in a client that displays incremental responses.

```json
{
  "message": "Search the web for NASA's explanation of Earth's orbit and cite the source.",
  "chat": null
}
```

1. Check `Content-Type: text/event-stream`. The browser uses [streaming fetch](../frontend/src/features/chat/services/chat.api.js) on a POST. Opening the URL in the browser address bar sends a GET.
2. Watch the timeline. Expect `start` with the saved user message and `chatId`. New chat title generation happens before this event. Look for optional `tool-call-start`, `tool-call-delta` and `tool-call-result` events and one or more `text-delta` events. The [controller](../backend/src/controllers/chat.controller.js) sends `: ping` comments every 15 seconds while the stream remains open.
3. Confirm that progress arrives before the connection closes. Check `done` for `aiMessage`, `parts` and `citations`. Open a numbered passage, refresh and compare the saved passage. A general question may have no citations.
4. Send a follow-up using the returned ID in `chat`. The same history should grow. In staging, interrupt a separate response by closing its tab. Reopen history before retrying. The accepted question can persist even when the response was interrupted.
5. Treat `error`, a truncated stream, or a missing `done` as a failed answer even if HTTP was 200. Pre-stream validation failures return normal HTTP errors. Avoid automatic retries of the POST, which can duplicate a question.

### Inspect a search API comparison

Select **Compare search APIs** in a new conversation. Use the values below. This uses the same message route. It has no separate comparison URL.

```json
{
  "message": "Compare search APIs",
  "chat": null,
  "comparison": {
    "providerIds": ["brave", "tavily", "exa"],
    "monthlyRequests": 2000,
    "budget": 15,
    "currency": "USD"
  }
}
```

Check for provider lookup progress, a final comparison table, evidence where available, and a saved result after refresh. “Could not confirm” can be a valid result when pricing evidence is incomplete. Repeating a provider ID should return 400 under the [comparison validator](../backend/src/validators/chat.validator.js).

## Phase 2. Test and publish images

**Goal.** Continuous integration (CI) tests each change. Continuous delivery prepares a release that you can choose to deploy. Continuous deployment would release automatically. Keep the deployment decision manual while learning.

### 2A. Pull request checks

Follow the [CI workflow](../.github/workflows/ci.yml) in [GitHub Actions](https://github.com/sham-jadhav03/ReSearch-AI/actions/workflows/ci.yml). A runner is the temporary machine GitHub assigns to a job. The workflow runs on pull requests and branch pushes. Only a push to this repository's default branch, `main`, can publish. At setup time the branch had no protection rules, so a direct push to `main` can also trigger a release. Review the checks before merging.

| Job | What happens | What stops the release |
| --- | --- | --- |
| Backend tests | Run `npm ci --prefix backend` and `npm test --prefix backend` on Node 24. | Installation or any test fails. |
| Frontend checks | In `frontend/`, run `npm ci`, `npm run lint`, `npm run build`, `npx playwright install --with-deps chromium` and `npm run test:e2e`. | Any step fails. On a browser test failure, look for `failed-browser-tests` under Artifacts. Only test names and source locations are retained for seven days. |
| Build and scan images | After both jobs pass, build both Linux AMD64 images. Pass an empty `VITE_API_BASE_URL` for same-origin API requests. Scan the saved image archives with Trivy. | A build or scan fails, or any High or Critical finding has an available fix. Review the remaining findings in the scan log on each release. |
| Publish and verify GHCR images | Only on `main`, download the scanned archives, push them, pull each by digest and compare the image IDs. | Either image fails verification. Treat only a complete pair from a successful run as a release. |

The [Git ignore rules](../.gitignore) allow workflows. The first three jobs use read-only repository access. Each test job caches npm downloads using its own lockfile. The tests use fixtures and require no application credentials. [Actions are pinned to commit SHAs](https://docs.github.com/en/actions/reference/security/secure-use). Only the [publishing job](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images) gets `packages: write` and signs in with its temporary `GITHUB_TOKEN`.

**Failure rehearsal.** The [deliberate test failure](https://github.com/sham-jadhav03/ReSearch-AI/actions/runs/51636209392) left 13 backend tests passing and one failing. The frontend passed. GitHub skipped both the image and publishing jobs. The temporary test was removed on the same branch. A successful pull request should show three passing jobs and a skipped publishing job.

**First scan review.** The fixable findings led to an Axios lockfile update in both applications, removal of npm from the API runtime after installation, and Alpine updates in the web runtime. Both containers still run as unprivileged users. The Debian API image also reported [CVE-2023-45853](https://security-tracker.debian.org/tracker/CVE-2023-45853). Debian explains that Bookworm's zlib package does not build the affected MiniZip code. No MiniZip package was installed in the inspected API image. The workflow keeps this finding visible.

### 2B. Produce a release

1. Merge a passing pull request into `main`. Open the **push** run for its exact commit. Check that all four jobs pass. The workflow publishes `ghcr.io/sham-jadhav03/research-api:sha-COMMIT` and `ghcr.io/sham-jadhav03/research-web:sha-COMMIT` with the full commit SHA. It leaves the VM untouched.
2. Download `release-COMMIT` from that run's **Artifacts** and extract `candidate.env`. The run summary also lists both references. A tag can move. The `@sha256:…` digest identifies the actual content. Save a copy of each pair outside Actions before the 90-day artifact retention period ends. Before updating a working deployment, save its pair as `previous.env`. The first release has no previous pair.
3. For private packages, [sign in to GHCR](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry) using a classic personal access token with `read:packages`. Run `docker login ghcr.io -u YOUR_GITHUB_USERNAME` and enter the token at the password prompt. Keep credentials out of the release file.
4. In PowerShell, run these checks from the folder containing the downloaded file. Compare the two entries with the run summary before pulling them.

```powershell
$pair = Get-Content -Raw .\candidate.env | ConvertFrom-StringData
foreach ($service in 'api', 'web') {
    $image = $pair["${service}_IMAGE"]
    if ($image -cnotmatch "^ghcr\.io/sham-jadhav03/research-${service}@sha256:[a-f0-9]{64}$") {
        throw "Check the $service digest in candidate.env"
    }
    docker pull $image
    if ($LASTEXITCODE -ne 0) { throw "Pull failed for $service" }
}
```

**Pass when** the failure case blocks publishing, one approved commit produces two pullable images, and you can identify the exact pair to deploy. Defer deployment automation until the manual release succeeds.

## Phase 3. Deploy manually to a VM

**Goal.** Run the published images privately on a Linux server. Complete HTTPS in Phase 4 before allowing users to sign in.

### 3A. Prepare the host

1. In AWS, choose one region, set a budget alert and launch an Ubuntu EC2 instance sized for the measurements from Phase 1. Match its CPU architecture to your images. Record the instance ID, stable public address, storage, owner and shutdown plan. Review ongoing costs for the VM, IP, disks, snapshots and database.
2. Use [security group rules](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-rules-reference.html) for public HTTPS on TCP 443 and HTTP on 80 for certificate validation and redirects. Restrict SSH on 22 to your admin IP or use a private management channel. Keep 4000, 8080, MongoDB and monitoring ports private. Apply matching host firewall rules.
3. Verify the server fingerprint through a trusted channel before the first key-based SSH login. Use a named account, protect its key and verify a second login before tightening access. Apply system updates and [install Docker Engine with the Compose plugin](https://docs.docker.com/engine/install/ubuntu/). Treat [Docker daemon access](https://docs.docker.com/engine/security/) as privileged. The VM commands assume an authorized operator.
4. Install Nginx and Certbot for the host. Check services and resources with `systemctl status docker nginx`, `df -h`, `free -h` and `ss -lnt`. Create a DNS A record pointing your domain to the stable IPv4 address. Add an AAAA record only if the IPv6 path works too. Verify DNS from outside the VM.
5. Allow the server's outbound address in the test database settings. Check outbound access to the registry, Google OAuth, Gmail, MongoDB, Gemini, Groq and Tavily. Protect production secrets separately from staging.

### 3B. Prepare the server files

On the VM use a dedicated directory, for example `/srv/research-ai`. The local Compose file builds from source and contains `edge`. Prepare a **standalone** `compose.prod.yaml` for this host that uses published images, with host Nginx as the only reverse proxy.

| Future file on VM | Contents |
| --- | --- |
| `compose.prod.yaml` | Two services named `backend` and `frontend`. Set `image` from `API_IMAGE` and `WEB_IMAGE` using Compose variable interpolation. Require both values. Keep the image health checks and restart policies. Bind [loopback ports](https://docs.docker.com/engine/network/port-publishing/) `127.0.0.1:4000:4000` and `127.0.0.1:8080:8080` respectively. Reference `./backend.env` only under the backend's `env_file`. |
| `backend.env` | Runtime values from Phase 0, with the production column. Limit read access to the service operator, for example mode 600. Keep the recoverable original in your secret store. |
| `candidate.env` | Two non-secret entries, `API_IMAGE=ghcr.io/owner/research-api@sha256:API_DIGEST` and `WEB_IMAGE=ghcr.io/owner/research-web@sha256:WEB_DIGEST`. Substitute the actual digests. Keep a dated copy per release. |
| `previous.env` | The last known good image pair, prepared before the next release. Also keep the matching Compose and Nginx revisions and references to the secret versions used. |

### 3C. Pull and start

Use [Docker registry login](https://docs.docker.com/reference/cli/docker/login/) with pull-only credentials for private images. Use a credential helper or protected standard input. Use the same authorized OS user for login and pull. Check that exported shell variables will not override the selected release file.

Run these commands **on the VM** from `/srv/research-ai`. Keep the project name `research-ai` unchanged across releases. Stop at the first error.

```sh
docker compose -p research-ai --env-file candidate.env -f compose.prod.yaml config --quiet
docker compose -p research-ai --env-file candidate.env -f compose.prod.yaml config --images
docker compose -p research-ai --env-file candidate.env -f compose.prod.yaml pull
docker compose -p research-ai --env-file candidate.env -f compose.prod.yaml up -d --wait --wait-timeout 180
docker compose -p research-ai --env-file candidate.env -f compose.prod.yaml ps
curl -fsS http://127.0.0.1:4000/api/health
curl -fsSI http://127.0.0.1:8080/
```

**Pass when** the resolved digests match your record, both containers become healthy, MongoDB is connected, and the static server returns 200. Confirm the security group and published ports still restrict access. Leave the public app closed if any check fails.

## Phase 4. Enable HTTPS and rehearse releases

### 4A. Connect the domain

- [ ] Prepare the host configuration in `infra/nginx/production.conf` for review. Install it in the VM's active Nginx site directory. Use the VM upstream column in [Phase 1C](#1c-write-the-proxy-rules). Keep the domain in `server_name`, reject unknown hostnames and keep sensitive URL parameters out of [access logs](https://nginx.org/en/docs/http/ngx_http_log_module.html).
- [ ] First configure an HTTP-only site for the domain and certificate challenge. Keep the application unavailable over plaintext. Check `sudo nginx -t`, then `sudo systemctl reload nginx`. Verify DNS and [HTTP-01 reachability](https://letsencrypt.org/docs/challenge-types/) on port 80.
- [ ] With the Certbot Nginx plugin installed, request the certificate using `sudo certbot --nginx -d research.example.com` with your real hostname. Review the generated TLS configuration and ensure the app proxy routes are in the HTTPS server. Redirect normal HTTP requests to HTTPS. Test the configuration again before reload.
- [ ] Confirm automatic renewal is scheduled and run `sudo certbot renew --dry-run`. Follow [Certbot's renewal guide](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates). Check both the domain and certificate expiry from another device.
- [ ] Recheck the public origin settings, Google callback, production cookie flags, maximum request size and forwarding headers. Complete the [endpoint checklist](#endpoint-checklist) on staging. Any proxy change requires another real streaming check.
- [ ] Keep a single backend for this first deployment. Before adding load balancing, plan shared rate-limit storage, compatible session keys across replicas and graceful handling of active streams. Current rate limits are process-local.

### 4B. Use the same release procedure every time

1. **Before changing anything**, save the active image pair as `previous.env`. Keep an immutable release record. Verify backup availability and data compatibility. Identify active streams and choose a quiet deployment window. Replacing a single instance can interrupt requests.
2. Put the approved pair in `candidate.env`. Repeat Phase 3C. Never replace the last good record while a candidate is unverified. On the first deployment, keep access restricted until you have a known good release.
3. **Check from outside the VM.** Verify an HTTP redirect to HTTPS, a valid certificate, 200 HTML at `/`, 200 JSON at `/api/health`, 401 JSON at signed-out `/api/auth/get-me` and 404 JSON at `/api/missing`. Sign in with a test account. Send one research question, see events before completion, open a citation, refresh history and sign out. Use disposable data. Keep deletion, forced disconnect and rate-limit drills on staging.
4. **Accept** only when the expected results hold and error rates remain normal. Save this pair as the active version, record the time and operator, and retain the previous version. If something fails, pause rollout, collect sanitized logs and use the recovery plan.

### 4C. Practice rollback on staging

**Rollback** means restoring the last tested release. If the candidate fails readiness, authentication, streaming or history checks, restore the compatible Compose, proxy and runtime settings first. Run the following on the VM using the verified previous pair.

```sh
docker compose -p research-ai --env-file previous.env -f compose.prod.yaml config --images
docker compose -p research-ai --env-file previous.env -f compose.prod.yaml pull
docker compose -p research-ai --env-file previous.env -f compose.prod.yaml up -d --wait --wait-timeout 180
docker compose -p research-ai --env-file previous.env -f compose.prod.yaml ps
```

Repeat the external checks and mark the previous release active again. If there is no good version yet, keep the site in maintenance mode and repair the first release privately. Image rollback leaves database writes in place. For incompatible schema changes or data loss, stop writes and follow a separately rehearsed database recovery plan. Never erase the database as part of a routine rollback.

**Pass when** you can deploy version B over A, return to A, and still reopen a saved answer with its evidence over HTTPS.

### Optional follow-up to Phase 2 · Controlled delivery

Once you have performed the steps yourself, you can automate the repeatable parts.

- [ ] Plan `.github/workflows/deploy.yml` with a manual [`workflow_dispatch` trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) on the default branch. Accept an approved release ID. Resolve it to a previously tested image pair from trusted release records. Restrict deployment refs, serialize deployment jobs and use a [protected environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) with review where available.
- [ ] For EC2, an option is [GitHub OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) for temporary AWS credentials and [Systems Manager Run Command](https://docs.aws.amazon.com/systems-manager/latest/userguide/run-command.html) on a managed instance. Scope trust to the intended repository and environment. Permit only the approved deployment procedure on the intended host. Keep runtime secrets on the server.
- [ ] Have the job repeat Phase 3C and the external checks, report the deployed digests, and fail visibly if a check fails. Require a human decision before rollback if database compatibility is uncertain. Test a blocked deployment and a recovery on staging before enabling production access.

## Phase 5. Monitor and recover

**Goal.** Detect when users cannot finish research, even if the server still responds.

1. **Start with logs.** In `/srv/research-ai`, use `docker compose -p research-ai --env-file candidate.env -f compose.prod.yaml logs --since 15m backend frontend` with the active release file. Check `journalctl -u nginx` and the configured Nginx error log. Configure [Docker log rotation](https://docs.docker.com/engine/logging/configure/) and a retention period. Redact sensitive fields before forwarding logs to central storage.
2. **Measure availability.** Begin with an external HTTPS check of `/` and `/api/health`. Check the expected body as well as the status. A cached frontend page can load during an API outage. Monitor certificate expiry separately.
3. **Add metrics when useful.** Logs describe individual events, metrics summarize changes over time, and traces connect stages of one request. Use Prometheus with a host exporter for CPU, memory, disk and network, and a [blackbox exporter](https://prometheus.io/docs/guides/multi-target-exporter/) for external probes. The app has no built-in `/metrics` endpoint. Use proxy timings and status codes first. Keep exporters and dashboards private.
4. **Build a small Grafana dashboard.** Plot availability, restarts, resource usage, API 5xx responses and latency by route pattern. Collapse chat IDs into one route label. Separate short HTTP requests from long chat requests. A 200 stream can fail after the first event. Record time to first event, time to `done`, disconnects and failures during a manual signed-in check after each release. Automated completion counts require a stream-aware check or future instrumentation.
5. **Set a first alert policy.** Suggested starting points are two consecutive failed one-minute probes, disk use above 85% for 10 minutes and certificate expiry within 14 days. Adjust after observing normal traffic. Configure a [Grafana contact point](https://grafana.com/docs/grafana/latest/alerting/configure-notifications/manage-contact-points/). On staging, stop the backend briefly, verify notification delivery, restart it and verify recovery. Keep recipients and escalation steps in the run record.
6. **Rehearse data recovery.** Choose acceptable data loss and recovery time. Set backup frequency and retention accordingly. Restore a backup to an isolated test database. Use a separate staging API to open a known test conversation and its citations. Record restore duration and the newest recovered message. Check backups again after major storage changes.

**Pass when** an outage and its recovery are visible, a failed stream can be distinguished from a healthy one, and a test restore works. This is a reasonable stopping point for a small deployment.

## Phase 6. Reproduce the infrastructure

**Later exercise.** Infrastructure as Code means reviewing the desired cloud resources in files before provisioning them. Practice on a separate sandbox with its own budget.

- [ ] Inventory the manual VM, network, firewall rules, address, DNS, storage and identity permissions. Decide which resources Terraform will manage and which existing ones it should only look up.
- [ ] Plan `infra/terraform/` with provider and version constraints, inputs, resources, data sources and outputs. Use a separate state key per environment. Define reusable modules once the first environment is reproducible.
- [ ] Protect [state and saved plans](https://developer.hashicorp.com/terraform/language/state/sensitive-data). Use restricted encrypted remote storage, versioning and locking, such as an [S3 backend with a lockfile](https://developer.hashicorp.com/terraform/language/backend/s3). Keep state, plans, private variables and `.terraform/` out of Git. Track the provider lockfile. Use temporary credentials.
- [ ] In that directory, run `terraform init`, `terraform fmt -check`, `terraform validate` and `terraform plan`. Review region, cost, network exposure and every proposed replacement. Import existing resources deliberately if adopting them. Stop if the plan would duplicate or replace a live resource unexpectedly.
- [ ] For a reviewed sandbox plan, save it with `terraform plan -out=reviewed.tfplan`, inspect it with `terraform show reviewed.tfplan` and apply only that reviewed plan using `terraform apply reviewed.tfplan`. Repeat Phases 3–5 on the new host. Review sandbox cleanup and ongoing costs after the exercise.

**Pass when** the sandbox serves the same release, passes the endpoint checklist, and a second plan shows no unintended changes.

## Phase 7. Practice Kubernetes

**Later exercise.** Keep the working Compose deployment available. Use an isolated learning cluster. The control plane schedules workloads on nodes. A Pod runs a service instance, a Deployment manages its replicas and releases, and a Service gives those Pods a stable network address.

- [ ] Plan `infra/k8s/`. Confirm the current cluster and namespace with `kubectl config current-context` and `kubectl get namespaces`. Use a dedicated namespace such as `research-lab`. Start with one frontend and one backend Deployment using the same two digests.
- [ ] Configure internal Services targeting ports 8080 and 4000. Keep public settings in a ConfigMap and restrict credentials through a [Secret or external secret manager](https://kubernetes.io/docs/concepts/configuration/secret/). Keep Atlas external. If you run a database in the cluster, plan persistent volumes, claims, replication and restore testing separately.
- [ ] Configure a supported [Ingress controller](https://kubernetes.io/docs/concepts/services-networking/ingress/) or gateway for the same hostname and route split. Check path preservation, TLS, proxy trust and controller-specific stream buffering and timeout settings. Use the lab hostname for Google callbacks.
- [ ] Use `/api/health` for backend readiness and `/` for frontend readiness. Give startup enough time to connect. Keep database outages out of backend liveness decisions to avoid needless restart loops. Review [probe behavior](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/).
- [ ] Set resource requests and limits from observations. Check Pods, Services, logs and `kubectl -n research-lab rollout status deployment/backend`. Rehearse a [rolling update and rollback](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) for both services. Check active streams during replacement. Repeat the full endpoint checklist.
- [ ] Try horizontal autoscaling after metrics and shared limits are ready. Learn Helm by packaging the working manifests with environment-specific values.

**Pass when** the lab passes the same checks before and after replacing a Pod and rolling back a release.

## If a check fails

| Symptom | First checks |
| --- | --- |
| Browser calls port 4000 on the visitor's machine | Verify the frontend image digest and explicit empty build argument. Rebuild the frontend if needed. Restarting the container cannot rewrite bundled JS. |
| API returns React HTML or a 404 for every route | Check the active proxy configuration, preserved `/api` prefix and correct upstream. Compare the VM's loopback health response with the public one. |
| 502 or degraded readiness | Inspect backend logs, service names, ports, required settings, database reachability and Atlas access list. Check whether Nginx still has an old upstream address. |
| Google returns to the wrong host or loses the session | Compare callback URI, both URL settings, forwarded HTTPS scheme, trusted hops and cookies in the same browser. |
| Registration succeeds but mail is missing | Inspect `verificationEmailSent`, sender account, refresh token and mail service logs. Check resend before repeating registration. |
| Text appears all at once or the stream stalls | Compare timings at each proxy. Check buffering, compression, idle timeouts, tool errors and the final event. Health alone cannot verify the AI providers. |
| History loads but deletion fails | Check transaction support and backend logs. A standalone MongoDB instance is a common cause. |
| Workflow is missing | Check the `.github` ignore rule, tracked workflow path, trigger, branch and repository Actions settings. |

## Release record

Copy this table into your private notes for each attempt. Record only sanitized results. Use **pass**, **fail** or **untested** for each group.

| Item | Record |
| --- | --- |
| Date, operator, environment, public origin | |
| Commit, backend digest, frontend digest | |
| Compose and proxy revisions, secret version references | |
| Previous release, backup timestamp, rollback owner | |
| Browser routes and API checks 01–14 | |
| Streaming, comparison, saved citation and restart checks | |
| HTTPS renewal, alert test and restore drill | |
| Decision, failure reason, recovery time and next task | |
