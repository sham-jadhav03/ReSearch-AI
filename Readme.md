# ResearchAI

**Ask a question. Check the evidence.** ResearchAI is a web research assistant that streams answers and lets you open a numbered citation to read the exact passage behind a claim. Saved conversations keep the answer and its sources together.

[Docker Compose](#local-docker-compose) · [Run locally](#run-locally) · [How it works](#how-it-works) · [API](#api) · [Tests](#tests) · [Deployment](#deployment) · [Troubleshooting](#troubleshooting)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/public/observatory-night.webp">
  <img alt="ResearchAI’s observatory overlooking the mountains" src="frontend/public/observatory.webp" width="100%">
</picture>

## Try it

- **Inspect a source.** On the landing page, select **Inspect an example** to read the NASA passage about Earth’s orbit. You can try this before signing in.
- **Research a question.** Sign in, choose a prompt suggestion, edit it, and press **Enter** to send. Use **Shift + Enter** for a new line. Follow up in the same conversation or find it later by title.
- **Compare search APIs.** In a new conversation, select **Compare search APIs**. Try Brave Search, Tavily, and Exa with **2,000 basic searches per month** and a **$15 monthly budget**. The table shows estimated costs, usage limits, and the passages behind them. Missing or conflicting terms are flagged. [View a worked example with fictional plans](backend/evals/demo.md).
- **Read on any screen.** Open history from the menu on mobile. Switch between light and dark themes in the workspace or profile. The app starts in light mode and remembers your choice in the browser.

## Local Docker Compose

To run the whole stack at [localhost:8080](http://localhost:8080), use Node.js 24 and Docker with Linux containers and a recent Compose plugin. From the repository root, create `backend/.env` from [the template](backend/.env.example) if missing. Fill in the Google, Gmail, Gemini, Groq and Tavily settings from [backend setup](#2-configure-the-backend). Add `http://localhost:8080/api/auth/google/callback` to the Google web client's allowed redirects.

```sh
node infra/docker/setup-local.mjs
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
docker compose ps
```

Check [API readiness](http://localhost:8080/api/health). Only the loopback proxy publishes a port. It routes `/api` to Express, streams chat events and serves the React app through the frontend container. The API uses an isolated MongoDB replica set with its own volume.

The setup command creates private credentials in `backend/.env.compose` and `infra/docker/.env.mongo`. Keep both files with your local database. Re-running setup preserves the credentials. Use `docker compose stop` to pause the stack and `docker compose up -d --wait` to resume. Removing volumes erases this database. See the [Phase 1 workbook](.doc/implementation.md#phase-1-run-the-stack-locally) for verification and recovery steps.

## Run locally

Use **Node.js 24** and npm to match the Docker builds. For the full app, use a MongoDB deployment that supports transactions, such as a replica set. Chat deletion updates a conversation and its messages in one transaction.

### 1. Install dependencies

```sh
git clone https://github.com/sham-jadhav03/Research-AI.git
cd Research-AI
npm ci --prefix backend
npm ci --prefix frontend
```

Run the remaining commands from the repository root unless a step says otherwise.

**Just want a preview?** Run `npm run dev --prefix frontend` and open [localhost:5173](http://localhost:5173). The landing page and example citation work without provider keys. Sign-in and live research require the backend.

### 2. Configure the backend

Create `backend/.env` and replace the placeholders. Use two different random values for the signing secrets. Keep credentials in the backend environment.

```dotenv
NODE_ENV=development
PORT=4000
SERVER_URL=http://localhost:4000
CLIENT_URL=http://localhost:5173
MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_session_signing_secret
EMAIL_SECRET=your_email_verification_secret

GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_USER=sender@example.com
GOOGLE_REFRESH_TOKEN=your_gmail_oauth_refresh_token

GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
```

Register `http://localhost:4000/api/auth/google/callback` as the redirect URI for the Google OAuth client. For verification emails, use the Gmail sender account and its OAuth refresh token. The [backend configuration](backend/src/config/config.js) checks the client credentials, refresh token, and all three provider keys at startup.

The frontend defaults to `http://localhost:4000` in development. If the API runs elsewhere, set `VITE_API_BASE_URL` in `frontend/.env.local` to its origin, without `/api`, and restart Vite. Match `SERVER_URL` and the Google callback to the API address.

### 3. Start both services

Start the API in one terminal.

```sh
npm start --prefix backend
```

Open [the health endpoint](http://localhost:4000/api/health). A connected database returns HTTP 200 with `"database": "connected"`.

Start Vite in a second terminal.

```sh
npm run dev --prefix frontend
```

Open [localhost:5173](http://localhost:5173). Sign in with Google or register with a password, open the verification email, select **Confirm Email**, and sign in. If Vite uses a different port, update `CLIENT_URL` and restart the API.

## How it works

| Layer | Implementation |
| --- | --- |
| [Browser](frontend/src/APP/routes/AppRoutes.jsx) | React 19, Vite, Redux Toolkit, React Router, and Tailwind CSS. The home route shows the landing page or the workspace based on the current session. |
| [API](backend/src/app.js) | Express 5, Passport, and an HttpOnly session cookie. MongoDB and Mongoose store users, conversations, messages, and citations. |
| [Research](backend/src/ai/agent/search.agent.js) | A LangChain agent uses Gemini for answers and Tavily for web search and page extraction. Groq generates titles for new conversations. |
| [Plan comparisons](backend/src/services/comparison.service.js) | The service searches selected providers’ official documentation, extracts quoted pricing terms, and uses [JavaScript calculations](backend/src/ai/comparison-pricing.js) to estimate monthly costs. |

### From question to citation

1. The [chat controller](backend/src/controllers/chat.controller.js) creates a conversation or checks ownership of an existing one. It saves the question and uses up to 10 recent messages for an ordinary research turn.
2. The agent can call `internetSearch` for web results. If the excerpts leave a gap, `readSource` can open up to two distinct pages found during that turn.
3. The [frontend](frontend/src/features/chat/hooks/useChat.js) reads the streamed response and displays search progress, Markdown, tables, and code as the answer arrives.
4. The [evidence resolver](backend/src/ai/evidence.js) matches citation IDs against passages retrieved for this answer. It groups passages by URL and replaces unmatched references with “Evidence unavailable”. The API saves the completed answer and its citations before sending the final event.

General answers can have no citations. A citation identifies the retrieved passage. Open it to check whether it supports the claim.

## API

The browser sends the session cookie with authenticated requests. All chat routes and `GET /api/auth/get-me` require a signed-in user.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check database readiness. Returns 200 when connected and 503 when degraded. |
| POST | `/api/auth/register` | Create an account with `username`, `email`, and `password`. |
| GET | `/api/auth/verify-email?token=…` | Display the confirmation form. |
| POST | `/api/auth/verify-email` | Confirm the email using the submitted `token`. |
| POST | `/api/auth/resend-verification` | Request another verification email using `email`. |
| POST | `/api/auth/login` | Sign in with `email` and `password`. |
| GET | `/api/auth/google` | Begin Google sign-in. |
| GET | `/api/auth/google/callback` | Complete Google sign-in and redirect to the frontend. |
| GET | `/api/auth/get-me` | Restore the current user’s profile. |
| POST | `/api/auth/logout` | Clear the session cookie. |
| GET | `/api/chat` | List conversations by most recent activity. |
| GET | `/api/chat/:chatId/messages` | Load messages in chronological order with saved citations. |
| POST | `/api/chat/message` | Submit a question or plan comparison and stream the response. |
| DELETE | `/api/chat/delete/:chatId` | Soft-delete the conversation and its messages by setting `deletedAt`. |

Both list routes accept `page` and `limit`. Defaults are page 1 and 50 items, with a maximum of 100 per page.

### Streaming requests

Send JSON to `POST /api/chat/message`. Set `chat` to `null` for a new conversation or use the chat ID from a previous `start` event. Messages can contain up to 4,000 characters. The API limits each user to 10 message requests per minute.

```json
{
  "message": "What rate limits does Tavily publish for its search API?",
  "chat": null
}
```

For the comparison workflow, include the structured inputs alongside a nonempty message.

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

The response uses Server-Sent Events (SSE). Each `data:` record contains JSON. The stream begins with `start`, can include `tool-call-start`, `tool-call-delta`, `tool-call-result`, and `text-delta`, and ends with `done` or `error`. The `done` event includes the saved AI message, display parts, and citations.

## Tests

After installing dependencies, run the backend tests and frontend checks from the repository root.

```sh
npm test --prefix backend
npm run lint --prefix frontend
npm run build --prefix frontend
```

For [browser tests](frontend/tests/research.spec.js), run these commands from the `frontend` directory. Install Chromium once. Playwright starts Vite on port 5178 and uses simulated API responses for authentication, streaming, citations, mobile navigation, and accessibility checks.

```sh
npx playwright install chromium
npm run test:e2e
```

The separate [answer evaluation](backend/evals/README.md) uses fixed search results and a live model. Running it requires backend credentials and consumes provider quota.

## Continuous integration

[GitHub Actions](.github/workflows/ci.yml) runs backend tests and frontend lint, build, and Chromium tests on branch pushes and pull requests. Both checks must pass before Docker builds the two Linux AMD64 images. Trivy reports High and Critical vulnerabilities. A scan error or a finding at either severity with an available fix stops the release.

After a successful push to `main`, the workflow publishes the scanned images to GHCR as `research-api:sha-<full-commit>` and `research-web:sha-<full-commit>`. The web build uses an empty `VITE_API_BASE_URL` so the reverse proxy can route `/api` on the same origin.

For a manual deployment, open the successful [workflow run](https://github.com/sham-jadhav03/ReSearch-AI/actions/workflows/ci.yml) and download the `release-<full-commit>` artifact. Its `candidate.env` contains the two verified image digests. Save the previous working pair for rollback. Follow the [deployment guide](.doc/implementation.md#phase-3-deploy-manually-to-a-vm) when you're ready to use them.

## Deployment

### Separate Docker images

The [backend image](backend/dockerfile) runs Express on port 4000. The [frontend image](frontend/dockerfile) builds the React app and uses Nginx on port 8080 to serve static files, cache versioned assets, and handle page refreshes on routes such as `/profile`. The browser connects directly to the API.

Build both images from the repository root. Replace the example API origin with the public address that browsers will use.

```sh
docker build -f backend/dockerfile -t research-ai-backend backend
docker build -f frontend/dockerfile --build-arg VITE_API_BASE_URL=https://api.research.example.com -t research-ai-frontend frontend
```

**The frontend API URL is set at build time.** Rebuild the frontend image whenever this URL changes. The Docker build defaults to `http://localhost:4000` if the argument is omitted.

Set the backend credentials from [local setup](#run-locally) in your host’s runtime environment. Use production values for these settings.

| Variable | Example | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables the production cookie settings. |
| `SERVER_URL` | `https://api.research.example.com` | Public API origin used for verification links and the default OAuth callback. |
| `CLIENT_URL` | `https://research.example.com` | Browser origin allowed by CORS and the destination after Google sign-in. |
| `SERVE_FRONTEND` | `false` | Nginx serves the frontend in this setup. |
| `TRUST_PROXY_HOPS` | `0` | Default for a direct connection. Set the known number of trusted reverse proxies for your host. |

To run the containers behind an HTTPS proxy on your own host, put the backend runtime values in `backend/.env.production`. These commands assume the API listens on port 4000 and the database is reachable from the container.

```sh
docker run -d --name research-api --env-file backend/.env.production -p 127.0.0.1:4000:4000 research-ai-backend
docker run -d --name research-web -p 127.0.0.1:8080:8080 research-ai-frontend
```

Route the public API and frontend origins to their respective ports. Register the production Google redirect URI, such as `https://api.research.example.com/api/auth/google/callback`. Configure the proxy to forward streaming responses immediately for `/api/chat/message`.

### One Node.js service

On a Node.js host with both project directories, leave `VITE_API_BASE_URL` unset during the frontend build. Install the frontend build tools even if the host defaults to production mode. At runtime, set `NODE_ENV=production`, `SERVE_FRONTEND=true`, and both `CLIENT_URL` and `SERVER_URL` to the same HTTPS origin. Express serves `frontend/dist` alongside the API.

```sh
npm ci --include=dev --prefix frontend
npm run build --prefix frontend
npm ci --omit=dev --prefix backend
npm start --prefix backend
```

For either deployment, check `/api/health`, test email verification and Google sign-in, then send a question and reopen a citation after refreshing the conversation.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Sign-in fails or the session disappears | Match `CLIENT_URL` to the exact browser origin, including the port. Use HTTPS for both production origins and check the registered Google callback. |
| Verification email never arrives | Check the sender and Gmail refresh token, then request a new email. In development, the registration response also includes a `verificationUrl`. |
| The deployed browser calls localhost | Rebuild the frontend with the public `VITE_API_BASE_URL` and deploy the rebuilt image. |
| The whole answer appears at once | Check whether the API host or reverse proxy buffers SSE responses. |
| Reading chats works but deletion fails | Check that the MongoDB deployment supports transactions. |

## Contributing

Open a pull request with a short description of the change, the checks you ran, and screenshots for interface changes.

**Maintainer** · [Ghansham Jadhav](mailto:ghanshamjadhav204@gmail.com) · [GitHub repository](https://github.com/sham-jadhav03/Research-AI)

## License

The project is listed as MIT. The [backend package](backend/package.json) declares ISC, and the repository has no top-level `LICENSE` file.
