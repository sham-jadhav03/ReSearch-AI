# DevOps for ResearchAI

DevOps is how you take a change from your editor to a running application and keep it reliable once people use it. For ResearchAI, that means building the React frontend, running the Node API, protecting MongoDB and provider credentials, checking that a research answer still streams, and having a way to recover when a release fails.

[Why NGINX](#1-why-this-project-uses-nginx) · [Docker basics](#3-docker-basics-using-the-files-you-have) · [Local Compose](#4-run-the-whole-app-locally-with-docker-compose) · [CI](#5-automate-checks-with-ci) · [Releases and CD](#6-release-images-and-move-toward-cd) · [Production](#7-put-researchai-on-a-public-host) · [Operations](#8-keep-the-app-reliable-after-deployment) · [Security](#9-treat-security-as-part-of-every-stage) · [Troubleshooting](#10-troubleshoot-by-following-the-request)

## 1. Why this project uses NGINX

During frontend development, `npm run dev --prefix frontend` starts Vite’s development server. It serves the app and updates the browser while you edit React code. For deployment, `npm run build --prefix frontend` turns the app into `frontend/dist/`, a folder of HTML, JavaScript, CSS, and other assets. A browser still needs an HTTP server to download those files. In your frontend Docker image, **NGINX is that HTTP server**. [Vite environment and build modes](https://vite.dev/guide/env-and-mode)

```text
Build time     React source → Node + Vite → dist/
Runtime        Browser → NGINX on port 8080 → HTML, JavaScript, CSS
When you chat  Browser → Express on port 4000 → MongoDB and research providers
```

Imagine you refresh `/profile`. The browser asks NGINX for `/profile`. React Router knows that route, but there is no physical file named `profile` in `dist/`. This rule tells NGINX to look for a file or directory first, then serve `index.html` so React can handle the route. [Your NGINX config](frontend/nginx.conf) · [NGINX `try_files` reference](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files)

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

| Setting in `frontend/nginx.conf` | What it does for ResearchAI |
| --- | --- |
| `listen 8080` | NGINX listens on container port 8080. Your host maps a port to it with `-p`. |
| `root /usr/share/nginx/html` | NGINX reads the files the Docker build copied from `dist/`. |
| `location = /index.html` | The browser can cache the app shell and must check whether it is still current before reuse. This lets a release point visitors to the new JavaScript files. |
| `location ^~ /assets/` | Vite’s generated filenames include a content hash. Browsers can keep those assets for a year. A missing asset returns HTTP `404`. |
| The `/api` location rule | The frontend host returns `404` for `/api` requests. The browser uses the backend URL baked into the React bundle to reach Express. |

NGINX can also act as a **reverse proxy**, which accepts a browser request and forwards it to another server. In the current design, the frontend NGINX serves files, and the browser calls the API directly. You can later use one public HTTPS entry point that routes `/api` to Express and everything else to the frontend. A static hosting service or Express itself can also serve `dist/` if you choose a different deployment layout. [Frontend Dockerfile](frontend/dockerfile) · [NGINX proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)

## 2. How the pieces fit together

```mermaid
flowchart LR
    browser[Browser] -->|HTML, CSS, JavaScript| frontend[Frontend container: NGINX]
    browser <-->|Login, chat requests, streamed answers| backend[Backend container: Express]
    backend -->|Users, messages, and citations| mongo[(MongoDB)]
    backend -->|Search, answers, titles, and email| providers[External services]
```

| DevOps activity | What it means | How it applies here |
| --- | --- | --- |
| Plan | Choose a small change and define success. | Example: users should be able to refresh `/profile` in a deployed build. |
| Code and review | Save work in Git and review it before merging. | Make a branch, commit the intended files, and open a pull request against `main`. |
| Build | Turn source into an artifact that can run elsewhere. | Vite builds the frontend. Docker packages `dist/` with NGINX and the backend source with Node. |
| Test | Check behavior automatically before shipping. | Backend tests cover evidence and pricing. Playwright checks browser flows with fixture API responses. |
| Release | Give a tested version an identity and make it available for deployment. | Publish both images with the Git commit ID as a tag and record their digests. |
| Deploy | Start the selected release in an environment. | Run the two images with the correct URLs, network access, and backend secrets. |
| Operate and learn | Watch how the release behaves and recover from failures. | Check the UI and API health, alert on failed chat streams, and use incidents to improve the next release. |

The repository already has both Dockerfiles, build and test scripts, and health checks. The Compose and GitHub Actions files below are examples you can add as exercises. A registry, staging environment, and publicly hosted production deployment are separate setup steps.

## 3. Docker basics using the files you have

| Term | Meaning in this project |
| --- | --- |
| Dockerfile | The recipe for building an image. The repo uses `frontend/dockerfile` and `backend/dockerfile`. Use `-f` to pass their exact filenames. |
| Image | The packaged version you can distribute. The frontend image holds NGINX and `dist/`. The backend image holds Node, production dependencies, and the API code. |
| Container | A running instance of an image. You can replace a container while keeping the image and MongoDB data. |
| Build context | The files Docker can access during a build. In `docker build -f frontend/dockerfile ... frontend`, the final `frontend` is the context. |
| `.dockerignore` | Controls what is sent to the builder. The current frontend and backend contexts exclude `.env` files and local `node_modules`. |
| Base image | The starting filesystem and tools. The frontend builder uses Node 24, then copies the build into a separate unprivileged NGINX image. The backend uses Node 24 for its runtime. |
| Layer and build cache | Docker can reuse work from unchanged steps. Both Dockerfiles copy the package manifests before installing dependencies, so most source edits can reuse that install layer. |
| `npm ci` | Installs the versions recorded in `package-lock.json`. The backend uses `--omit=dev` to install production dependencies. |
| `ARG` and `ENV` | `ARG` supplies a build-time value, such as `VITE_API_BASE_URL`. Runtime environment variables supply values such as `PORT` and `MONGO_URI`. Values used by browser code are public. |
| `EXPOSE` and `-p` | `EXPOSE` documents the intended container port. `-p 8080:8080` maps host port 8080 to container port 8080. |
| Health check | A regular probe. The frontend probe fetches `index.html`. The backend probe calls `/api/health`. |
| Named volume | Storage that survives container replacement. The local Compose example uses one for MongoDB data. |

[Docker build context](https://docs.docker.com/build/concepts/context/) · [Dockerfile instructions](https://docs.docker.com/reference/dockerfile/) · [Docker multi-stage builds](https://docs.docker.com/build/building/multi-stage/) · [Docker volumes](https://docs.docker.com/engine/storage/volumes/)

### First experiment

Run these commands from the repository root. Docker Desktop should be running. Use an available host port if another local service already owns `8080`.

```powershell
docker build -f frontend/dockerfile -t research-ai-frontend:local frontend
docker run --rm -p 127.0.0.1:8080:8080 research-ai-frontend:local
```

Visit `http://localhost:8080`. The landing page and its public evidence example can load independently of the API. In a second terminal, use `curl.exe -I http://localhost:8080/profile` to see NGINX return the app shell for that route. The browser then runs React’s sign-in check. Press `Ctrl+C` in the container terminal to stop it before starting the Compose example on the same port.

## 4. Run the whole app locally with Docker Compose

**Docker Compose** describes containers that belong together in one YAML file. Here, it creates a network where Express can reach MongoDB by the service name `mongo`. Your browser runs on the host and reaches the published API at `localhost:4000`. That difference explains the two addresses in this example. [Compose services](https://docs.docker.com/reference/compose-file/services/) · [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)

Create `backend/.env.devops` for the local exercise. These placeholder values let you learn container startup and health checks. Working email, Google sign-in, and live answers require valid development credentials. Use disposable data for this exercise.

```dotenv
JWT_SECRET=local-devops-jwt-placeholder
EMAIL_SECRET=local-devops-email-placeholder
GOOGLE_CLIENT_ID=fixture
GOOGLE_CLIENT_SECRET=fixture
GOOGLE_REFRESH_TOKEN=fixture
GOOGLE_USER=devops-fixture@example.com
GEMINI_API_KEY=fixture
GROQ_API_KEY=fixture
TAVILY_API_KEY=fixture
```

Create `compose.devops.yaml` in the repository root with the example below. The database is confined to the Compose network, and the frontend and API ports are published to your local machine. The example uses one MongoDB instance with a local named volume for practice. [MongoDB official container image](https://hub.docker.com/_/mongo)

```yaml
services:
  mongo:
    image: mongo:8.0
    volumes:
      - research-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "quit(db.adminCommand({ ping: 1 }).ok ? 0 : 1)"]
      interval: 5s
      timeout: 5s
      retries: 15
      start_period: 10s

  backend:
    build:
      context: ./backend
      dockerfile: dockerfile
    env_file: ./backend/.env.devops
    environment:
      NODE_ENV: development
      PORT: "4000"
      SERVE_FRONTEND: "false"
      SERVER_URL: http://localhost:4000
      CLIENT_URL: http://localhost:8080
      MONGO_URI: mongodb://mongo:27017/research_ai_devops
    ports:
      - "127.0.0.1:4000:4000"
    depends_on:
      mongo:
        condition: service_healthy

  frontend:
    build:
      context: ./frontend
      dockerfile: dockerfile
      args:
        VITE_API_BASE_URL: http://localhost:4000
    ports:
      - "127.0.0.1:8080:8080"

volumes:
  research-data:
```

```powershell
docker compose -f compose.devops.yaml config --quiet
docker compose -f compose.devops.yaml up --build -d
docker compose -f compose.devops.yaml ps
curl.exe -i http://localhost:4000/api/health
docker compose -f compose.devops.yaml logs --tail 50 backend
docker compose -f compose.devops.yaml down
```

Run `down` after exploring `http://localhost:8080`. It stops this Compose stack and keeps its named MongoDB volume. A successful API health response contains `status: ok` in JSON once MongoDB is connected. If Express is already serving and MongoDB is disconnected, the endpoint returns `503`. If Express is still starting or has exited, you may get a connection error. Placeholder Google credentials can also produce a mail verification warning while you are practicing the container and database checks. [API health route](backend/src/routes/health.routes.js) · [Backend startup](backend/server.js)

## 5. Automate checks with CI

**Continuous integration (CI)** means routinely merging small changes and running automated checks on a clean machine. In GitHub Actions, an **event** such as opening a pull request triggers a **workflow**. The workflow contains **jobs** that run on **runners**. Each job contains **steps**, such as installing dependencies or running tests. [GitHub Actions concepts](https://docs.github.com/en/actions/get-started/understand-github-actions)

ResearchAI already has three useful levels of checking:

| Check | What it tells you |
| --- | --- |
| `npm run lint --prefix frontend` and `npm run build --prefix frontend` | Frontend source passes ESLint and Vite can produce the deployable assets. |
| `npm test --prefix backend` | Deterministic backend checks pass for behavior such as evidence resolution and pricing calculations. |
| `npm run test:e2e --prefix frontend` | Playwright exercises browser flows with fixture responses. These checks run without a live deployment or AI keys. |
| A smoke test in staging | A small set of real requests verifies actual hosting, database access, cookies, and streaming. |

An optional workflow for `.github/workflows/ci.yml` is below. The repository currently ignores `.github`. If you want to try this example, track this specific file with `git add -f .github/workflows/ci.yml`, or adjust the ignore rule intentionally. [Checkout action](https://github.com/actions/checkout) · [Node setup action](https://github.com/actions/setup-node) · [Playwright on CI](https://playwright.dev/docs/ci)

```yaml
name: ResearchAI CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: backend/package-lock.json
      - run: npm ci --prefix backend
      - run: npm test --prefix backend

  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci --prefix frontend
      - run: npm run lint --prefix frontend
      - run: npm run build --prefix frontend
      - run: npx playwright install --with-deps chromium
        working-directory: frontend
      - run: npm run test:e2e --prefix frontend
```

For your first CI exercise, open a pull request with a small change and find the backend and frontend jobs under **Checks**. Make the jobs required before merging once you are comfortable with branch protection. Keep the live-model evaluation as a separate manual or scheduled job. Its frozen search fixtures help comparison, while the answer model still needs credentials and consumes provider quota. [ResearchAI evaluation docs](backend/evals/README.md)

## 6. Release images and move toward CD

```mermaid
flowchart LR
    branch[Branch and pull request] --> ci[CI checks]
    ci --> merge[Merge to main]
    merge --> publish[Build and publish release images]
    publish --> stage[Deploy to staging]
    stage --> smoke[Smoke test]
    smoke --> approval[Approve production]
    approval --> prod[Deploy and monitor]
```

- **Registry** means a server that stores images. GitHub Container Registry (`ghcr.io`) and Amazon ECR are examples. A deployment pulls its image from the registry. [GitHub Container Registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry) · [Amazon ECS and its registry integration](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html)
- **Tag** means a label such as `sha-a1b2c3d`. Use the commit ID to connect a running version with its source and test results. A **digest** identifies the exact image content. Record digests alongside tags for releases and rollbacks.
- **Continuous delivery** keeps a tested version ready to deploy and can include manual approval. **Continuous deployment** releases automatically when the required checks pass. Start by deploying staging manually, then automate the service update once you can verify and roll back a release.
- **Staging** is a production-like environment with separate accounts, secrets, and database. **Production** serves real users. Keep production secrets in protected environment settings and give CI only the permissions it needs for its job.

When you have a registry account, authenticate with the registry’s documented flow and replace `your-owner` before adapting this release example. Run it only from a clean, tested commit. The commands build and publish two images. Updating the running services is the next step in your hosting platform.

```powershell
$revision = git rev-parse HEAD
$backendImage = "ghcr.io/your-owner/research-ai-backend:sha-$revision"
$frontendImage = "ghcr.io/your-owner/research-ai-frontend:sha-$revision"

docker build -f backend/dockerfile -t $backendImage backend
if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }
docker build -f frontend/dockerfile --build-arg VITE_API_BASE_URL=https://api.research.example.com -t $frontendImage frontend
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
docker push $backendImage
docker push $frontendImage
```

If staging and production use different API domains, build separate frontend images from the same commit and label their environment explicitly. The Vite build embeds `VITE_API_BASE_URL` in the artifact. A future single-origin design could serve `/api` through a common public entry point and let the frontend use relative API paths. That design requires explicit `/api` routing at the entry point. [Vite environment variables](https://vite.dev/guide/env-and-mode)

## 7. Put ResearchAI on a public host

For a first deployment, choose a host that can run a long-lived Node container and pass streaming HTTP responses. Run the frontend and API as two services. Use a managed MongoDB database for stored conversations. A **VM** is a rented machine that you maintain and can run Docker on. A **managed container service** can handle parts of scheduling, restart, and routing for you. A **load balancer** forwards incoming traffic to healthy instances. A **CDN** caches assets close to visitors. Start with the hosting provider’s built-in routing and health checks, then add parts when you have a need for them.

### Configure URLs, credentials, and routing

| Setting | Example or purpose |
| --- | --- |
| Frontend public URL | `https://research.example.com` loads NGINX and your React app. DNS maps the name to your hosting endpoint. TLS enables HTTPS for browsers. |
| API public URL | `https://api.research.example.com` routes to Express. Use it as backend `SERVER_URL` and the frontend’s build-time `VITE_API_BASE_URL`. |
| Backend `CLIENT_URL` | `https://research.example.com`. Express uses this origin for credentialed cross-origin requests, and auth flows use it for frontend redirects. |
| Backend `NODE_ENV`, `PORT`, `SERVE_FRONTEND` | Use `production`, the port specified by the API host, and `false` for the standalone API container. The Dockerfiles default to API port 4000 and frontend port 8080. |
| `MONGO_URI` | Runtime connection string for the backend. Give the application a dedicated database user and restrict database access to trusted network paths. |
| Backend runtime credentials | Set `JWT_SECRET`, `EMAIL_SECRET`, the Google identifiers and credentials from the local example, `GEMINI_API_KEY`, `GROQ_API_KEY`, and `TAVILY_API_KEY` through the host’s secret settings. The browser only needs public configuration such as the API URL. |
| Google OAuth callback | Register `https://api.research.example.com/api/auth/google/callback` for this example. The registered URL, including scheme and path, must agree with the app’s configuration. |
| `TRUST_PROXY_HOPS` | Configure it when the API is behind a known proxy chain that controls forwarded headers. Use the actual trusted hop count for that deployment. |

An **origin** combines the scheme, host, and port. `research.example.com` and `api.research.example.com` are different origins under the same site. **CORS** lets Express tell the browser which frontend origin may make cross-origin requests with credentials. **Cookies** carry the login session out of JavaScript’s reach when marked `HttpOnly`. Production cookies use `Secure`, so test authentication over your deployed HTTPS URLs. [Express app configuration](backend/src/app.js) · [Auth cookie configuration](backend/src/controllers/auth.controller.js) · [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) · [MDN cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)

### Verify streaming and test a real release

**Server-Sent Events (SSE)** keep an HTTP response open so ResearchAI can deliver parts of an answer while generating it. Your API sends `text/event-stream`, periodic heartbeats, and `X-Accel-Buffering: no`. If an API proxy buffers the response until the end, users lose the live text. Configure the API’s actual proxy or hosting service for streaming, check timeouts, and keep this response out of shared caches. The frontend’s NGINX configuration only serves the app files. [Chat streaming controller](backend/src/controllers/chat.controller.js) · [NGINX proxy buffering](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_buffering)

Before promoting a release from staging, use a disposable account to check the following:

1. Open the public frontend and refresh a React route directly.
2. Request the backend’s `/api/health` and check that it responds with `200` and a connected database.
3. Register, confirm email, and sign in. Test Google sign-in if you enable it.
4. Send a research question. Confirm that text appears incrementally and the response reaches its completion event.
5. Open a citation, refresh the conversation, and reopen the same passage from history.
6. Record the two image digests, deployed URLs, and outcome so a later failure can be tied to a release.

### Optional cloud example

On AWS, **ECR** can store the images, **ECS** can manage the running frontend and API services, and **Fargate** can supply the compute. An HTTPS load balancer can route `research.example.com` to the frontend and `api.research.example.com` to the API. A managed MongoDB service such as Atlas can hold the data. Check the cost of compute, routing, and the database and set a budget before provisioning resources. [AWS ECS overview](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html) · [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

**Infrastructure as code (IaC)** records network, services, and access rules in versioned configuration so an environment can be recreated. Terraform is one option. Once your first deployment makes sense to you, model the registry, container services, and DNS in separate staging and production configurations. Review `terraform plan` to see proposed changes and protect the state storage, which can contain sensitive information. [Terraform introduction](https://developer.hashicorp.com/terraform/intro) · [Terraform sensitive data](https://developer.hashicorp.com/terraform/language/manage-sensitive-data)

**Orchestration** is scheduling, replacing, and scaling workloads. Kubernetes is another way to learn it. A **Pod** runs a workload, a **Deployment** manages its copies and rollouts, a **Service** gives those copies a stable network endpoint, and **Ingress** can route traffic from outside the cluster. If you study Kubernetes later, map each ResearchAI image to a Deployment and Service and keep MongoDB data on persistent managed storage. [Kubernetes overview](https://kubernetes.io/docs/concepts/overview/) · [Kubernetes Services and Ingress](https://kubernetes.io/docs/concepts/services-networking/)

Three tools you may see in DevOps tutorials fit different parts of this project:

| Tool or practice | Where it fits |
| --- | --- |
| Jenkins | An automation server that could run the same ResearchAI build and test steps as the GitHub Actions example. [Jenkins documentation](https://www.jenkins.io/doc/) |
| Ansible | Configuration automation. On a VM you manage, an Ansible playbook could install Docker and apply your host’s configuration consistently. [Ansible getting started](https://docs.ansible.com/ansible/latest/getting_started/index.html) |
| GitOps | A versioned configuration declares what should be running, and a controller reconciles the deployment to it. With Kubernetes, Argo CD could watch the ResearchAI deployment configuration for approved image-digest changes. [Argo CD documentation](https://argo-cd.readthedocs.io/en/stable/) |

## 8. Keep the app reliable after deployment

### Logs, metrics, traces, and alerts

| Term | Meaning | Example for ResearchAI |
| --- | --- | --- |
| Log | A record of an individual event. | A request failed with `503`, or a research provider timed out. Include a request ID and release version. |
| Metric | A number tracked over time. | API error rate, container restarts, database connections, or median time until the first answer text. |
| Trace | The timeline of one request across several operations. | Measure time spent in chat history lookup, provider search, answer generation, and final save. |
| Alert | A notification when a signal needs attention. | Alert when repeated health checks fail or a rising share of chat streams end before completion. |
| SLI and SLO | A service level indicator measures reliability. A service level objective sets the target. | Measure the share of accepted chat requests that finish successfully. After collecting a baseline, choose a target over a defined time window. |

Start with the host’s container logs and an external check for the frontend and `/api/health`. Add application counters for stream completions, provider throttling, and time to first answer text. An HTTP `200` on a streaming request can be followed by an error or disconnect, so track the stream outcome itself. Keep JWTs, verification links, credentials, and private prompts out of routine telemetry. [OpenTelemetry signals](https://opentelemetry.io/docs/concepts/signals/) · [Express logging configuration](backend/src/app.js)

### Health, scale, and cost

- **Liveness** asks whether a process is running and can respond. **Readiness** asks whether it can serve traffic. Your API’s existing `/api/health` checks MongoDB connection state and fits readiness. Use a separate lightweight liveness probe if your host automatically restarts workloads on liveness failures, so a database outage does not cause every API process to restart repeatedly. A successful health probe also leaves live email and model calls to the separate smoke test. [Backend health route](backend/src/routes/health.routes.js)
- **Vertical scaling** gives one instance more CPU or memory. **Horizontal scaling** runs additional instances. Before adding API replicas, make sure every replica uses the intended database and signing secrets, and review how limits work across replicas. The current Express rate limiters configure no shared store, so processes count requests independently. Check concurrent streams and provider capacity before changing replica counts. [Current chat rate limiter](backend/src/middlewares/rateLimit.middleware.js)
- **Cost management** tracks what a release consumes. ResearchAI can incur costs from hosting, MongoDB, search requests, and model usage. Keep development keys separate, monitor provider usage and rate-limit errors, and run occasional live evaluations deliberately. The regular fixture tests can run on every pull request. [Evaluation setup](backend/evals/README.md)

### Rollbacks, backups, and incidents

- **Rollback** restores the previous known-good release. If a frontend release breaks sign-in, redeploy its prior image digest and repeat the smoke test. If a release changes the database schema, check compatibility before rolling back the application. Introduce new fields in a way the old and new versions can both read while rolling out the change.
- **Backup** is a recoverable copy of data. A named volume preserves MongoDB data when a container is replaced. For production, enable backups suitable for your database and practice restoring into a separate test database. **RPO** describes how much recent data loss you can tolerate. **RTO** describes how long you can tolerate the service being unavailable during recovery. [MongoDB Atlas backup and restore](https://www.mongodb.com/docs/atlas/backup-restore-cluster/)
- **Incident response** means detecting, investigating, and restoring service. Record which URLs failed, when the issue started, the current image digests, and which users or flows were affected. Restore the affected flow, verify it, and write down one change that would prevent the failure or detect it earlier.
- **Rolling, blue-green, and canary releases** are rollout strategies. Rolling updates replace instances in batches. Blue-green keeps two environments and switches traffic between them. A canary sends a small portion of traffic to the new version before wider release. For ResearchAI, plan how in-progress SSE connections will finish or recover when a backend instance is replaced.

## 9. Treat security as part of every stage

**DevSecOps** puts security checks inside the same build, testing, and operating process. The two Dockerfiles already run as unprivileged users and exclude local environment files from their build contexts. Build images from trusted base images and rebuild them regularly for updates. Review `npm audit` findings and add dependency and container image scans to CI as you practice. Keep release credentials separate from pull request checks and grant deployment jobs only the access they need. [Docker build contexts](https://docs.docker.com/build/concepts/context/) · [Vite environment variables](https://vite.dev/guide/env-and-mode) · [GitHub Actions security practices](https://docs.github.com/en/actions/reference/security/secure-use)

Put credentials in your host’s secret manager. Keep MongoDB network access restricted, use HTTPS for the public services, and review both authentication and authorization when adding features. Authentication answers “who is signed in?” Authorization answers “can this account read or delete this conversation?” Keep those checks in the API. Review state-changing endpoints for cross-site request forgery protections if you change the authentication or hosting setup. In GitHub Actions, **OIDC** can let a trusted release job obtain short-lived cloud credentials in place of a long-lived access key. [GitHub Actions OIDC](https://docs.github.com/en/actions/concepts/security/openid-connect) · [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

A **dependency scan** checks packages against advisory data. An **image scan** can also check software that comes from the Node or NGINX base image. A **software bill of materials (SBOM)** is an inventory of the components shipped in a particular image. An SBOM tied to a ResearchAI image digest helps you find which release contains a component when a new advisory appears. [CISA guide to SBOMs](https://www.cisa.gov/sbom)

## 10. Troubleshoot by following the request

| What you see | Where to look first |
| --- | --- |
| The home page loads, but `/profile` returns `404` on refresh | Check whether the frontend host serves the React app shell for browser routes. Compare its routing with `frontend/nginx.conf`. |
| The frontend sends `/api` to its own NGINX port | Inspect the request URL in the browser Network panel. Rebuild with the intended `VITE_API_BASE_URL` if the bundle has the wrong API origin. |
| The API is healthy, but sign-in keeps returning to login | Inspect the login response, cookies, scheme, and credentialed CORS settings. Check `CLIENT_URL`, the frontend’s API origin, and the public TLS settings. |
| `/api/health` responds with `503` | Check backend and MongoDB logs, the runtime `MONGO_URI`, and whether the database is reachable and accepting authentication. |
| The answer text appears all at once | Check the API request in the Network panel and the API gateway or proxy’s buffering and timeout settings. |
| Only chat requests fail or return `429` | Check app rate limits, provider quotas, and SSE completion logs. A working frontend and database can still coincide with a provider problem. |
| A release breaks a previously working flow | Identify the two deployed image digests, compare the staging smoke results, and redeploy the affected service’s previous known-good release. |

### Your learning order

| Milestone | You can call it complete when you can show this |
| --- | --- |
| Local Docker | Open the frontend container, explain why `/profile` reloads, and tell which server handles `/api`. |
| Local Compose | Start the frontend, API, and MongoDB together, then explain how `localhost` and `mongo` are used in different places. |
| CI | Open a pull request and see frontend and backend checks run on GitHub. |
| Staging and production | Deploy two versioned images, set secrets at runtime, and verify sign-in, streaming, and saved evidence over HTTPS. |
| Operations | Find a failed request in logs, restore a prior release, and restore a test database from a backup. |

```
                 Developer
                     |
                     v
                  GitHub
                     |
                     v
              GitHub Actions
                     |
              Automated Tests
                     |
               Docker Build
                     |
                     v
                 Docker Hub
                     |
                     v
                 AWS EC2
                     |
               Docker Compose
                     |
             Nginx Reverse Proxy
                     |
              +------+------+
              |             |
              v             v
           React          Node.js
          Frontend        Backend
                            |
                     +------+------+
                     |             |
                     v             v
                  MongoDB       GenAI API

             Monitoring:
          Prometheus + Grafana
```