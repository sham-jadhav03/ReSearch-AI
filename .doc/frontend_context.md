# Frontend Context & Work Log

## Overview
**Project:** Research-AI (MERN stack)
**Frontend Framework:** React 19 + Vite 8 (rolldown), React Router 7, Redux Toolkit 2, Tailwind CSS 4
**Root:** `frontend/`
**Build/Run:** `npm run dev` (Vite), `npm run build`, `npm run preview`, `npm run lint`
**Env:** `VITE_API_BASE_URL` (default `http://localhost:4000`)

---

## ⛔ STANDING INSTRUCTION (applies to every frontend task)

> **Whenever the frontend is changed — a component edited, a hook modified, a page added,
> a style fixed, a dependency added, a bug resolved — this file MUST be updated in the same task.**
> This file is the memory of the frontend. Never leave it stale.

---

## Architecture Map

### Directory Tree (frontend/src)

```text
src/
├── main.jsx                          # Entry: mounts <App /> with Redux <Provider store={store}>
├── APP/
│   ├── App.jsx                       # Calls handleGetMe() once on mount, mounts RouterProvider
│   ├── index.css                     # Tailwind import + fadeInUp keyframe + scrollbar hide + .chat font
│   ├── routes/
│   │   └── AppRoutes.jsx             # createBrowserRouter with lazy() pages + Suspense + Protected gate
│   ├── store/
│   │   └── App.store.js              # configureStore({ auth, chat })
├── components/
│   └── ErrorBoundary.jsx             # NEW 2026-10-03 — class-based global render-error boundary w/ fallback + Try again/Reload├── features/
│   ├── auth/
│   │   ├── components/Protected.jsx  # Route guard: loading spinner → user? children : <Navigate to="/login">
│   │   ├── hooks/useAuth.js          # handleRegister / handleLogin (returns bool) / handleGetMe / handleLogout
│   │   ├── pages/Login.jsx           # Renders auth error as alert; navigates "/" only on success
│   │   ├── pages/Register.jsx        # On verified:false → "Check your inbox" screen; renders auth.error; navigates "/" only when verified
│   │   ├── services/auth.api.js      # axios instance (withCredentials) → register/login/getMe/logout
│   │   └── slice/auth.slice.js       # { user, loading, error } + setUser/setLoading/setError
│   └── chat/
│       ├── components/
│       │   ├── ChatInput.jsx         # Textarea + char count + shortcuts + suggestions (MODIFIED 2026-10-03)
│       │   ├── EmptyState.jsx        # Hero + SUGGESTIONS chips when chat is empty
│       │   ├── ErrorBanner.jsx       # Categorized errors + retry/login actions (MODIFIED 2026-10-03, BROKEN)
│       │   ├── LoadingIndicator.jsx  # NEW 2026-10-03 — generic loader (NOT imported anywhere; file has syntax bugs)
│       │   ├── MarkdownComponents.jsx# Baseline markdown renderer map + citation chip text splitting
│       │   ├── MessageList.jsx       # Memoized message list + Sources footer (hasCitations)
│       │   ├── MessageRenderer.jsx   # Parts renderer + enhanced code block (MODIFIED 2026-10-03, BROKEN)
│       │   ├── Navbar.jsx            # Landing-page navbar
│       │   ├── Reuse.jsx             # FeatureCard, Fonts (landing helpers)
│       │   ├── Sidebar.jsx           # Chat list, new chat, delete, profile, mobile drawer + logout
│       │   ├── StreamingBubble.jsx   # Streaming UI + typing effect + progress (MODIFIED 2026-10-03)
│       │   ├── StreamingProgress.jsx # NEW 2026-10-03 — standalone progress card (NOT imported anywhere)
│       │   ├── ThinkingIndicator.jsx # Thinking dots + robot pulse (MODIFIED 2026-10-03, BROKEN)
│       │   └── ui/
│       │       ├── CitationChip.jsx      # [1][2] inline chips with hover tooltip
│       │       ├── CitationToolTips.jsx  # Tooltip card (favicon + title + url)
│       │       ├── CodeBlock.jsx         # Single code/copy toolbar; lazy syntax renderer
│       │       └── CodeSyntaxBlock.jsx   # PrismLight + explicitly registered common grammars
│       ├── hooks/useChat.js          # Core: SSE parsing, streaming parts, chat CRUD glue
│       ├── pages/
│       │   ├── DashBoard.jsx         # Main chat screen (sidebar + messages + input)
│       │   ├── Landing.jsx           # Public landing (hero/features/pipeline)
│       │   └── Profile.jsx           # Avatar + back + logout
│       ├── services/chat.api.js      # fetch() for SSE POST /message; axios for the rest
│       ├── shared/
│       │   ├── global.js             # FEATURES, STATS, Pipeline, navLink, SUGGESTIONS constants
│       │   ├── renderMarkdownPre.jsx # Shared fenced-code wrapper for both Markdown renderers
│       │   ├── safeExternalUrl.js    # HTTP(S)-only citation/search source links
│       │   └── LogoIcon.jsx          # Brand logo SVG
│       ├── state/chat.slices.js      # chat slice (see State section)
│       └── styles/
│           ├── landing.css           # Landing-page bespoke styles (hero, features, pipeline)
│           └── navbar.css            # Navbar bespoke styles
```

### Routes

| Path | Component | Guard |
|---|---|---|
| `/` | RootComponent → Landing (logged out) or DashBoard (logged in, via Protected) | conditional |
| `/login` | Login (lazy) | redirects to "/" if user |
| `/register` | Register (lazy) | none |
| `/landing` | \<Navigate to="/"\> | redirect alias |
| `/profile` | Profile (lazy) | Protected |
| `*` | \<Navigate to="/"\> | catch-all |

All pages are `lazy()` + `Suspense` with a shared spinner fallback (`LoadingFallback` in AppRoutes). `handleGetMe()` runs once in `App.jsx` on mount; any 401 clears `user`.

---

## State Management (Redux Toolkit)

### `auth` slice (`features/auth/slice/auth.slice.js`)
```js
initialState = { user: null, loading: true, error: null }
```
- `setUser(payload)` — sets user AND `loading = false` (loading is coupled to user resolution)
- `setLoading(bool)`, `setError(msg)`
- `loading` starts `true`: the app shows a spinner until the first `getMe` resolves or 401s.

### `chat` slice (`features/chat/state/chat.slices.js`)
```js
initialState = {
  chats: {}, currentChatId: null, isLoadingChats: false,
  loadingChatId: null, deletingChatId: null, error: null
}
```
- `chats`: object keyed by `chatId`, each `{ id, title, messages: [], messagesLoaded, lastUpdated }`
- `createNewChat({chatId, title})`, `addNewMessage({chatId, content, role, citations, hasCitations, parts})`,
  `addMessages({chatId, messages})` (bulk load and marks loaded, including empty chats), `deleteChat({chatId})`
  (removes key; clears currentChatId if it was open), `setChats(map)` (full replace from GET /api/chat),
  `setCurrentChatId`, `setChatsLoading`, `setLoadingChatId`, `setDeletingChatId`, `setError(null to clear)`
- Send/streaming status is local to the dashboard's `useChat` instance (`isSending`, `isStreaming`, `streamingChatId`) so list/delete operations cannot masquerade as AI thinking.
- Message shape in store: `{ content, role, citations, hasCitations, parts }` — note: NO `_id` stored.

---

## API Contracts the Frontend Consumes

### Auth (`features/auth/services/auth.api.js` — axios, `withCredentials: true`)
| Call | Endpoint | Reads |
|---|---|---|
| `register` | POST /api/auth/register | `data.user` |
| `login` | POST /api/auth/login | `data.user` |
| `getMe` | GET /api/auth/get-me | `data.user` (401 → setUser(null)) |
| `logout` | POST /api/auth/logout | — |
Errors read `error.response?.data?.message` (expects flat string — backend now guarantees this).

### Chat (`features/chat/services/chat.api.js`)
| Call | Transport | Endpoint | Notes |
|---|---|---|---|
| `sendMessage` | **raw `fetch`** (streams) | POST /api/chat/message | Reads `response.body.getReader()`; non-OK reads `{message}` JSON; sets error.status |
| `getChats` | axios | GET /api/chat | `data.chats` → reduced to `{id,title,messages:[],lastUpdated:updatedAt}` |
| `getMessages` | axios | GET `/api/chat/:chatId/messages` | `data.messages` → mapped to `{content, role, citations, hasCitations, parts}` |
| `deleteChat` | axios | DELETE /api/chat/delete/:chatId | — |

**Two HTTP clients on purpose:** `fetch` for the SSE endpoint, `axios` for everything else. Don't unify without a plan — the fetch path sets `error.status`, axios errors don't have `.status`.

### SSE event wire format (what `useChat.js` parses)
| `type` | Fields | Frontend behavior |
|---|---|---|
| `start` | chatId, title? | creates chat entry + optimistic user message, sets currentChatId, `setIsStreaming(true)` |
| `text-delta` | delta | appends to trailing text part (rAF-batched via `requestAnimationFrame`) |
| `tool-call-start` | toolName, **toolCallId** | pushes `dynamic-tool` part `{state:"streaming", args:""}` keyed by toolCallId |
| `tool-call-delta` | toolCallId, args | appends args to matching streaming tool part |
| `tool-call-result` | toolName, toolCallId, result | marks matching part `done` + sets output |
| `done` | aiMessage (DTO), citations, hasCitations | dispatches `addNewMessage` with streamingParts snapshot; clears streaming state |
| `error` | code, message | throws Error with `.code` (displayed via setError) |
| `: ping` comments | — | ignored (not `data:` lines) |

`useChat.js` state: `streamingParts` (state) + `streamingPartsRef` (ref mirror), `isSending`, `isStreaming`, `streamingChatId`, and `handleSendMessage/handleGetChats/handleOpenChat/handleDeleteChat`. It handles fragmented chunks, CRLF event separators, multi-line `data:` fields, decoder flush, and a final event without a trailing separator. **No auto-retry loop** — manual retry remains available only when the stream fails before the `start` event, avoiding duplicate user messages.

---

## Chat UI Composition (DashBoard.jsx)

```
<main>
  <Sidebar chats currentChatId startNewChat openChat deleteChat isMobileOpen onClose />
  <section>
    <Header> hamburger (mobile) + status dot + currentChatTitle
    {error && <ErrorBanner message={error} onDismiss={setError(null)} />}
    <ScrollContainer>  ← smart auto-scroll (sticks when near bottom while streaming)
      {isEmpty && <EmptyState handleSuggestion />}(sends user-free suggestion to new chat)
      <MessageList messages={currentMessages} />
      {isLoading && !isStreaming && <ThinkingIndicator />}
      {isStreaming && <StreamingBubble streamingParts={streamingParts} />}   ← NOTE: elapsedTime NOT passed
      <div ref={messageEndRef} />
    </ScrollContainer>
    <ChatInput chatInput setChatInput handleSubmit isLoading textAreaRef />
  </section>
  <style>@keyframes blink…</style>
</main>
```

- `isEmpty` = no messages && !isStreaming && !isLoading → shows EmptyState with SUGGESTIONS.
- MessageList renders user bubbles right-aligned; AI messages via `<MessageRenderer parts citations>` when
  `parts.length > 0`, else plain markdown of `content`; Sources footer keyed on `message.hasCitations`.
- Auto-scroll: while streaming, follows only if user is within 100px of bottom; otherwise smooth-scrolls to end.

---

## Styling System

- **Tailwind CSS v4** (via `@tailwindcss/vite`), Utility-first; no config file scanned — classes are inline.
- **Colors:** charcoal base (`#0f0f10`, `#161618`, `#1a1a1d`), accent blue (`bg-blue-500`), brand green
  (`[#10a37f]` — ChatGPT-like), landing accent cyan (`#31b8c6` used by auth pages + landing), `white/N` opacity text.
- **`index.css` globals:** `animate-fadeInUp` keyframe (used everywhere), `.messages` scrollbar hide, `.chat` font stack.
- **`landing.css`/`navbar.css`** are bespoke class-based sheets for the public pages only.
- **Icons:** remixicon (`ri-*` classes), imported once in DashBoard (`remixicon/fonts/remixicon.css`).
- **Typography:** markdown sizes defined in `MarkdownComponents.jsx` / `MessageRenderer.jsx` component maps.
- Newer Tailwind v4 canonical gradients used in some files: `bg-linear-to-r` (v4) vs `bg-gradient-to-r` (v3) — both appear.

---

## Recent Work (2026-10-03 — the "Frontend UX improvement" session)

Source of intent: `Frontend_Improve.md` (repo root). User pivoted from backend → frontend UX polish toward deployment parity with GPT/Grok/Perplexity.

### Files modified (5)

1. **`StreamingBubble.jsx`** (255 lines, ~+236)
   - New `TypedText` — per-character typing effect w/ blinking cursor (`speed` prop, default 30ms/char).
   - New `ToolCallDisplay` — gradient-glass tool card: icon map (internetSearch→ri-global-line…), "🔍 called"/"✓" state, query preview (`line-clamp-2`, 100-char cap), "Processing…/Executing" pulse.
   - New local `StreamingProgress` — bottom card w/ % bar (blue→purple gradient), chars/min + elapsed s.
   - Advanced loader after 2s (`showAdvancedLoader`): "AI is thinking" + 3 staggered bounce dots.
   - Glassmorphic AI bubble (`backdrop-blur-sm`, custom shadow).

2. **`ErrorBanner.jsx`** (167 lines, ~+160)
   - Categorized error UX: NETWORK_ERROR / AUTH_ERROR / QUOTA_EXCEEDED / VALIDATION_ERROR / SERVER_ERROR / TIMEOUT_ERROR + default.
   - Detection by `errorCode` prop OR message-substring heuristics.
   - Variant styling (error=red, warning=amber, info=blue), icon per category, Retry button (warning/server/timeout) and Log In button (auth), expandable raw-JSON details, dismiss X.
   - **Note:** DashBoard does NOT yet pass `errorCode`/`onRetry`/`onLogin` — only `message`/`onDismiss`. Categories currently work via message-text heuristics only.

3. **`ChatInput.jsx`** (294 lines, ~+260)
   - New `CharacterCount` — live count + colored progress bar (blue→amber80%→red over-limit), `maxChars` prop (default 10000), `maxLength` on textarea.
   - New `SuggestionButton` + suggestion popover: shows when 2+ chars typed AND `suggestions` prop non-empty; outside-click closes; click fills input + focuses.
   - New `AITypingIndicator` — "AI is typing" dots inside the input when `isLoading && chatInput`.
   - Keyboard shortcuts: Enter = send (via textarea onKeyDown), **Ctrl/Cmd+Enter** = send (document listener), **Escape** = clear when NOT focused.
   - Focus ring states, over-limit red border, status bar with shortcut hint, attach button (visual only — no handler).
   - Auto-resize textarea (max 120px).

4. **`MessageRenderer.jsx`** (385 lines, ~+250)
   - New `EnhancedCodeBlock` — header row w/ language label + copy button ("Copied!" feedback 2s), wraps ui/CodeBlock (react-syntax-highlighter oneDark).
   - New full markdown map `createEnhancedMarkdownComponents` — h1-h4 sizes, blockquote styling, table wrapper, image block, inline code chip (blue).
   - Citation-aware text splitting inlined (duplicates MarkdownComponents' `processStringWithCitations` behavior) via `finalComponents` reduce for p/blockquote/li/td/th.
   - New `memoizeByCitations` keyed by `JSON.stringify(citations)` (different strategy than MarkdownComponents' reference-key cache).
   - Internet-search tool card redesigned: "Sources Found (N)" header, numbered avatar badges, title line-clamp-2, 100-char content preview, hostname link w/ favicon-row.
   - Generic done-tool card: gradient green, args/output previews capped at 200 chars.
   - Uses `rehypeHighlight` + `rehypeRaw` on text parts (markdown streaming path now syntax-highlights).

5. **`ThinkingIndicator.jsx`** (40 lines, ~+30 → but see Known Issues)
   - Ping halo around robot icon, animated tri-dot bounce, desktop-only "Searching and reasoning" rail.

### Files created (2)

6. **`LoadingIndicator.jsx`** (93 lines) — generic loader: 4 variants (spinner/dots/pulse/gradient) × 3 sizes, ARIA `role="status"`. **Not imported anywhere yet.**
7. **`StreamingProgress.jsx`** (81 lines) — standalone progress card (progress %, chars, speed chars/s grid, current-text preview line-clamp-2, 500ms appear delay). **Not imported anywhere yet** (StreamingBubble has its own local one).

### Unchanged-but-load-bearing
- `useChat.js`, `chat.slices.js`, `chat.api.js`, `MarkdownComponents.jsx`, `MessageList.jsx`, `Sidebar.jsx`, `Navbar.jsx`, `Reuse.jsx`, `EmptyState.jsx`, `DashBoard.jsx` (except it now renders the new ErrorBanner), auth files (hooks/pages/slice/services), `ui/` trio, Landing/Profile, index.css.

---

## ✅ Error Fix Round (2026-10-03, post Frontend_Improve session)

The build was RED after the 2026-10-03 UX session. All detected build + lint errors are now FIXED and verified (`npm run build` = ✓ built in ~0.5s; `npm run lint` = 0 problems).
### Build errors — FIXED:

| # | File:Line | Error | Fix Applied |
|---|---|---|---|
| 1 | `ErrorBanner.jsx:151` | Unterminated string | `text-base"` (no `=`) → merged into the ternary: `className={isExpanded ? "ri-arrow-up-line text-base" : "ri-arrow-down-line text-base"}` |
| 2 | `ThinkingIndicator.jsx:36-40` | Unexpected token | Removed orphaned trailing `</div> ); };` + duplicate `export default React.memo(ThinkingIndicator);` — file ends at the single correct export |
| 3 | `MessageRenderer.jsx:6 vs :240` | `buildMarkdownComponents` declared twice | Dropped `buildMarkdownComponents` from the `./MarkdownComponents` import (local enhanced copy at :240 is the one MessageRenderer uses); MessageList still imports the canonical one from `MarkdownComponents.jsx` |

### Latent syntax bugs in UNUSED files — FIXED:
- `LoadingIndicator.jsx:57` — extra `"` in template literal → removed
- `LoadingIndicator.jsx:70` — stray `n` in JSX (`>n <div`) → removed
- `LoadingIndicator.jsx:71` — extra `"` in template literal → removed

### Dependency gap — FIXED:
- `rehype-highlight` was imported at `MessageRenderer.jsx:5` but missing from package.json → `npm install rehype-highlight` (now in dependencies)

### Lint cleanup (13 errors + 1 warning → 0 problems):
- `MessageRenderer.jsx` — removed unused `useEffect`/`useCallback` imports; `catch (e)` → `catch {}`; citation-wrap reduce now uses `React.createElement(Component, props, …)` so the destructured `Component` shows as a real JS reference (satisfies core `no-unused-vars` without needing eslint-plugin-react); dropped the redundant `export` on the local `buildMarkdownComponents` (react-refresh rule: component files shouldn't export non-components; nothing imported it)
- `StreamingBubble.jsx` — removed dead `isVisible` state + its mount effect from `ToolCallDisplay`; removed unused `toolCallId` destructure; removed dead `typedText` state; `showAdvancedLoader` reset moved into the effect's **cleanup** instead of a synchronous `setShowAdvancedLoader(false)` in the effect body (satisfies `set-state-in-effect`); removed unused `startTime` param from `handleTextUpdate`; removed debug `console.log('Text complete')` from `TypedText onComplete`
- `useAuth.js` — `handleGetMe` wrapped in `useCallback(..., [dispatch])` and its unused `catch (error)` became bare `catch {}` (the handler intentionally swallows to `setUser(null)`)
- `App.jsx` — `useEffect(handleGetMe, [])` → `useEffect(handleGetMe, [handleGetMe])` (safe now that it's memoized)

### Behavior notes (no behavior change intended):
- `ThinkingIndicator` now renders identically — only the dead trailing block was removed.
- `StreamingBubble/TypedText` no longer logs per completion; no visual change.
- `ToolCallDisplay` no longer has the unused visibility state; the card now renders as soon as `toolName` exists (same visual outcome — the state was always true after mount anyway).

---

## ✅ C/B/A Rounds (2026-10-03, streaming + error-wiring hardening)

### C — orphaned components adopted (single implementations)
- **`StreamingProgress.jsx`**: foldable card is now the ONLY progress implementation. StreamingBubble removed its local copy and renders `<StreamingProgress className="absolute bottom-16 left-4 right-4" current={charCount} total={0} elapsedTime={elapsedTime} />`. Component rewritten: `total>0` → determinate % bar; `total≤0` → indeterminate pulsing bar (a live stream has no knowable total, so no fake %). Real `chars/s` (was mislabeled chars/min ×1000) and `elapsed ?? 0` fallbacks.
- **`LoadingIndicator.jsx`**: now wired into `AppRoutes.jsx` (`LoadingFallback`) and `Protected.jsx` instead of two hand-rolled spinners → orphan component adopted, single spinner system.

### B — streaming correctness in `StreamingBubble.jsx`
- **TypedText prefix-continuation**: effect resets ONLY when the incoming text doesn't start with the already-typed prefix (replaced content). Appended deltas keep the cursor moving from its current position; `startTimeRef` adjusts for the typed prefix so pacing stays uniform. Fixes the "re-types the whole answer on every delta" flicker.
- **Tick-batched setState**: one `setDisplayText(text.slice(0, typed))` per tick (char backlog computed from elapsed/speed) replacing per-character `prev + char` calls; `onUpdate` gains a single `(typed, total)` signature; per-char re-render storm gone.
- **Cursor is derived state**: `isTyping = displayText.length < text.length` — no separate `isTyping` state or `setState-in-effect`-cleanliness workaround.
- **elapsedTime**: DashBoard owns a 1s ticker reset via effect cleanup on `!isStreaming`, passed down as `elapsedTime` → real stats in place of "0 chars/min" defaults.

### A — ErrorBanner fully wired
- `useChat.handleSendMessage` catch now dispatches `{ message, code }` where `code` comes from sse `error` events (`parsed.code`), HTTP `error.status` (429→QUOTA_EXCEEDED, ≥500→SERVER_ERROR, else NETWORK_ERROR), or TypeError → NETWORK_ERROR fallback.
- **Safe retry**: `retryPayload = { message, chatId }` is captured ONLY when the stream never delivered `start` (so no user message was persisted on the backend) → `retryLastMessage()` re-sends it; `start`-delivered failures don't offer retry (would duplicate the user message server-side).
- `DashBoard.jsx` passes `errorCode` (from object errors), `onRetry={chat.retryPayload ? chat.retryLastMessage : undefined}`, `onLogin={() => navigate('/login')}`.
- `ErrorBanner.jsx` gates: Retry button renders only when `showRetry && onRetry` (banner no longer renders a dead Retry for pre-start-unretryable paths).

### Files touched: `StreamingBubble.jsx`, `StreamingProgress.jsx`, `LoadingIndicator.jsx` (adopted), `AppRoutes.jsx`, `Protected.jsx`, `DashBoard.jsx`, `useChat.js`, `ErrorBanner.jsx`
### Verify: `npm run lint` = 0 problems; `npm run build` = ✓ green (~0.5s) after C, B, and A.

---

## ✅ A/B/C Rounds (2026-10-03, deploy-blocking UX + production armor)

### A — Register flow mismatch fixed (was Known Issue #6)
- **`useAuth.handleRegister`** no longer calls `setUser(data.user)`. Backend register returns `verified:false` with NO cookie, so treating 201 as logged in produced: Dashboard → first authed fetch 401 → silent bounce to Landing. Now returns `{ success, verified, user }` and nothing is persisted.
- **`Register.jsx`**:
  - On `success && !verified` → new "Check your inbox" screen (mail icon, target email line, 1h-expiry note, "Go to Login" link) — no navigation, no session state.
  - On `success && verified` → `navigate("/")` (edge case).
  - On error → renders `auth.error` as an alert (previously Register never rendered the slice's error and navigated blindly).
  - Submit button shows `Creating account...` while `auth.loading`.

**Completion flow (A):**
```
1. useAuth.handleRegister: drops setUser, adds setError(null) clear, returns { success, verified, user }
2. Register.jsx: imports useSelector, reads auth.error/auth.loading, adds registered state
3. handleSubmit: branches on result.success + result.verified → setRegistered(true) OR navigate("/")
4. New registered===true render branch: "Check your inbox" card with email + expiry note + /login link
5. Form renders {error && <p role="alert">{error}</p>}; button shows Creating account... during loading
6. Verify: npm run lint (0 problems) → npm run build (✓ green)
```

### B — Global Error Boundary (production armor)
- **NEW `src/components/ErrorBoundary.jsx`** — class component with `static getDerivedStateFromError` + `componentDidCatch` (logs error + stackInfo to console).
- Fallback UI (`ErrorFallback`): brand-styled card with icon, "Something went wrong", expandable `<details>` for `error.message`, **Try again** (state reset, re-renders children — recovers from one-off render errors without reload) and **Reload page** buttons.
- **Wired in `App.jsx`**: `<ErrorBoundary><RouterProvider router={router} /></ErrorBoundary>` — any uncaught render error anywhere in the tree lands here instead of white-screening the entire app (incl. errors thrown inside lazy-loaded pages since they render under it).

**Completion flow (B):**
```
1. Create src/components/ErrorBoundary.jsx: class ErrorBoundary (state {error}) + ErrorFallback presentational
2. getDerivedStateFromError → state.error; componentDidCatch → console.error(error, errorInfo)
3. handleReset → setState({ error: null }) → children render again; Reload → window.location.reload()
4. App.jsx: import ErrorBoundary; <ErrorBoundary><RouterProvider/></ErrorBoundary> wraps everything
5. Verify: npm run lint (0 problems) → npm run build (✓ green)
```

### C — ChatInput suggestions wired
- DashBoard passes `suggestions={SUGGESTIONS}` (from `shared/global.js`) into `ChatInput`. Popover (`showSuggestions && suggestions.length > 0` + ≥2 chars typed + outside-click to dismiss) was unreachable before because `suggestions` was never passed.
- ChatInput wrapper gained `relative` so the `absolute bottom-full` popover anchors to the input card.
- `SuggestionButton` chips (sparkle icon + label) fill the input and refocus on click.

**Completion flow (C):**
```
1. DashBoard.jsx: import { SUGGESTIONS } from "../shared/global"
2. DashBoard.jsx: <ChatInput ... suggestions={SUGGESTIONS} />
3. ChatInput.jsx: outer wrapper <div className="max-w-3xl mx-auto relative"> (popover anchor)
4. Result: typing ≥2 non-space chars → popover → chip onClick → setChatInput(s) + focus at end
5. Verify: npm run lint (0 problems) → npm run build (✓ green)
```

### Files touched: `useAuth.js`, `Register.jsx`, `App.jsx`, `components/ErrorBoundary.jsx` (new), `DashBoard.jsx`, `ChatInput.jsx`
### Verify: `npm run lint` = 0 problems; `npm run build` = ✓ green after each round.

---

## ⚠️ Remaining Known Issues (VERIFIED open, non-blocking)

### Functional/UX issues (no crash):
1. ~~TypedText re-types from scratch on every delta~~ ✅ FIXED (B round) — prefix-continuation; typing continues from current position on appended deltas.
2. ~~Per-character setState~~ ✅ FIXED (B round) — tick-batched `setDisplayText(text.slice(0, typed))` once per tick.
3. ~~`StreamingBubble` receives no `elapsedTime` prop~~ ✅ FIXED (B round) — DashBoard owns a 1s ticker and passes `elapsedTime` down.
4. ~~Fake progress total~~ ✅ FIXED (B round) — total ≤ 0 renders an indeterminate pulsing bar; stats are real (chars, chars/s, elapsed).
5. ~~`rehype-highlight` imported but NOT in package.json~~ ✅ FIXED 2026-10-03 — dependency installed, build green.
6. ~~Register flow mismatch~~ ✅ FIXED (A round) — `handleRegister` returns `{success, verified, user}` without calling `setUser`; Register shows a "Check your inbox" screen for verified:false, navigates only when verified, renders auth.error, and the submit button reflects loading.
7. **Duplicate citation logic** — `MessageRenderer.jsx` has its own citation-splitting copy while `MarkdownComponents.jsx` still exports the original; two parallel implementations can drift. Consider unifying when next touching markdown.
8. ~~Two StreamingProgress implementations~~ ✅ FIXED (C round) — standalone is the single impl; StreamingBubble imports it.
9. ~~Debug `console.log('Text complete')` in StreamingBubble~~ ✅ FIXED 2026-10-03 — removed; `onComplete` no longer needs a no-op handler.
10. ~~LoadingIndicator.jsx / StreamingProgress.jsx orphaned~~ ✅ FIXED (C round) — LoadingIndicator used by AppRoutes `LoadingFallback` + Protected; StreamingProgress rendered by StreamingBubble.
11. **Escape clears input only when NOT focused** — counter-intuitive (usually you clear while focused); verify intended.

---

## Deferred / Not-Started (from Frontend_Improve.md roadmap)

- Virtual scrolling for long conversations (Phase 2)
- Dark/light theme switch
- Performance monitoring/analytics
- Advanced keyboard navigation across messages
- Voice input, gesture controls (Phase 3)
- Progressive message loading
- Customizable typing speed
- ~~Wiring `errorCode`/`onRetry`/`onLogin` props from DashBoard into ErrorBanner~~ ✅ DONE (A round)
- `useChat.js` retry mechanism — **OUTDATED**: backend Fix 4.5 intentionally removed client retry (it duplicated user messages and re-billed Gemini/Tavily). The retry that IS allowed is the pre-start `retryPayload` in useChat — do not re-add stream retries.

---

### Recent Work (2026-10-08/09 — CodeBlock [object Object] root cause and fix)

**Source of intent:** Runtime error `TypeError: code.match is not a function` appeared after removing `[object Object]` from streaming code blocks. Root cause: `rehypeHighlight` transforms code content into React-element arrays, which were passed directly to `SyntaxHighlighter` (expects a string). Two-phase fix in `CodeBlock.jsx` resolved both the `[object Object]` and `TypeError` issues.

**Files modified (1):**

1. **`CodeBlock.jsx`** (ui component, 58 lines total)

   **Phase 1 — Add safe text extraction for clipboard:**
   - Added `getPlainText()` recursive function (lines 12-21)
   - Handles string children: returns as-is
   - Handles array children: maps and joins recursively
   - Handles nested React elements: traverses `.props.children`
   - Computes `plainText = getPlainText(children)` for copy functionality

   **Phase 2 — Pass string to SyntaxHighlighter:**
   - Changed `SyntaxHighlighter` input from `{children}` → `{plainText}`
   - `SyntaxHighlighter` now receives a proper string (`.match()` works)
   - Syntax highlighting preserved (string input is correct API)
   - Copy code copies actual source text (via extracted `plainText`)

   **Before:** `const contentText = Array.isArray(children) ? children.join("") : children;`
   `SyntaxHighlighter` received `children` (React-element array)
   - `Array.join()` called `.toString()` on each element → `"[object Object]"`
   - `SyntaxHighlighter.code.match()` called on array → `TypeError: code.match is not a function`

   **After:** `const getPlainText = (ch) => { ... };` + `const plainText = getPlainText(children);`
   `SyntaxHighlighter` receives `plainText` (plain text string)
   - No `[object Object]` (no `.join()` on elements)
   - No `TypeError` (`.match()` receives a string, not an array)

**Architectural Decisions:**
- **Frontend-only fix**: Only `CodeBlock.jsx` was modified; no backend, SSE, or `useChat` changes
- **Preserves existing pipeline**: `MessageRenderer` → `ReactMarkdown` → `rehypeHighlight` → `CodeBlock` still functions identically, just with correct `children` handling
- **No artificial typing**: Typing simulation was removed in 2026-10-06; this fix operates on already-accumulated text
- **Copied text correctness**: The `getPlainText()` extractor ensures the "Copy code" button copies the actual source code, not `[object Object]` artifacts

**CodeBlock Fix Details:**

| Aspect | Before | After |
|---|---|---|
| `children` handling | `Array.isArray(children) ? children.join("") : children` | `getPlainText(children)` recursive extractor |
| `SyntaxHighlighter` input | `{children}` (React elements array) | `{plainText}` (plain text string) |
| Copy text quality | `"[object Object][object Object]..."` | Actual source code |
| `TypeError` risk | `code.match is not a function` (array input) | None (string input matches API) |
| Syntax highlighting | Broken (array input) | Preserved (correct string input) |

**Build / Lint Results:**
```
npm run build   ✓ built successfully (762ms)
npm run lint    ✓ 0 problems
```

**Known Limitations / Remaining Issues:**
- Browser verification pending (dev server could not start due to system memory constraints; re-attempt when available)
- `frontend_context.md` documentation still needs browser-verified confirmation before marking items "fixed"
- Duplicate citation logic between `MessageRenderer.jsx` and `MarkdownComponents.jsx` still noted (item 7 in Known Issues, pre-existing, not addressed by this change)
- No runtime testing in-browser yet; static analysis and build/lint confirm correctness

---

### Dark Theme Migration (In Progress)

**Source of intent:** Complete application-wide dark-theme redesign with xAI-inspired minimal aesthetic adapted for a research workspace. Dark mode is mandatory.

A dedicated working memory document, `design_context.md`, has been created to contain the detailed migration plan, design tokens, checklist, and session handoff. This document is the authoritative source for all dark-theme migration decisions and work.

- The dark-theme migration is in progress.
- `design_context.md` contains the detailed migration plan, design tokens, checklist, and session handoff.
- Existing frontend architecture and engineering constraints remain authoritative in `frontend_context.md`.
- All changes during this migration must preserve the existing SSE architecture and application behavior documented in `frontend_context.md`.

### Recent Work (2026-10-09 — Phase 2: Application Shell)

**Source of intent:** Apply the centralized design tokens from Phase 1 to the application shell — the main background, sidebar, header, and related navigation surfaces.

**Files modified (4):**

1. **`routes/AppRoutes.jsx`** — LoadingFallback `bg-app` (was `bg-[#0f0f10]`)
2. **`pages/DashBoard.jsx`** — `<main>` `bg-app`, header `bg-surface-primary`/`border-border-default`, chat title `text-text-secondary`, input container `bg-app`/`border-border-default`
3. **`components/Sidebar.jsx`** — desktop `<aside>` + mobile drawer `bg-surface-primary`/`border-border-default`, top-strip + user-profile `border-border-default`, secondary text `text-text-secondary`
4. **`pages/Profile.jsx`** — outer `bg-app`, card `bg-surface-primary`/`border-border-default`, user details `text-text-secondary`

**Semantic token decision:** The sidebar uses `bg-surface-primary` (`#141414`) rather than the `bg-sidebar` token (`#0F0F0F`). This is intentional — `bg-surface-primary` is the pragmatic extension of the primary surface family for navigation areas. Changing token names alone would not alter the visual hierarchy, so this is preserved as-is. The `bg-sidebar` token remains defined and available for future use.

**Build / Lint Results:**
```
npm run build   ✓ built in 513ms
npm run lint    ✓ 0 problems
```

**Known Limitations / Remaining Issues:**
- Browser verification not performed (dev server unavailable due to system memory constraints)
- Navbar, Landing page, auth pages, message list, and composer still use hardcoded colors
- Global `html`/`body` background not yet set (app currently relies on component-level backgrounds)

---

## Conventions & Gotchas (read before touching anything)

1. **Two HTTP clients**: `fetch` for `/api/chat/message` (SSE) and `axios` for the rest. `fetch`-path errors carry `.status`; axios ones don't. Keep them consistent when editing.
2. **Message objects in Redux never carry `_id`** — keyed lists use `key={index}` everywhere (MessageList, Sidebar). If you add `_id`, update `addMessages`/`addNewMessage` mappers too.
3. **streamingParts** must always be a fresh array for rAF-batched `setStreamingParts([...ref.current])` — mutation without new identity = frozen UI.
4. **`hasCitations` is COMPUTED** at ingestion: in `useChat.handleOpenChat` mapping (`msg.hasCitations || false`) — backend now sends it from the getMessages mapper, and the SSE `done` frame sends it directly. Never rely on the Mongoose virtual surviving `.lean()`.
5. **toolCallId is the ONLY correct key** for matching tool-call-start/delta/result across front and back — never fall back to `toolName` for parallel calls.
6. **MarkdownComponents' memoization** keys by the citations ARRAY (reference-ish), MessageRenderer's new one keys by `JSON.stringify(citations)` (content). If you unify them, keep ONE strategy.
7. **`chat.error` can be a string OR `{ message, code }`** — send failures store the object; others stay strings. ErrorBanner handles both; anything else reading `error` must handle the object shape first.
8. **Retry safety**: `retryPayload` in useChat is captured ONLY when the stream never produced `start` (nothing persisted backend-side). Never expose retry for post-start failures — that would duplicate the user message.
9. **Reminder of the standing rule:** any frontend change → update this file. Backend memory lives in `context.md` (same rule there).

---

## Recent Work (2026-10-06 — streaming simplification: removed artificial typing delay)

Source of intent: simplifying the streaming UX to feel like real GPT/Grok/Perplexity streaming.

### Files modified (1)

1. **`StreamingBubble.jsx`** (was ~255 lines, now ~160)
   - **Removed** `TypedText` component — eliminated artificial 30ms/char character-by-character typing simulation.
   - **Replaced** with direct rendering of `part.text` — text becomes visible as soon as it arrives from SSE, no delay.
   - **Kept** `StreamingProgress` component for character count and elapsed time stats.
   - **Kept** `ToolCallDisplay` component for tool execution visualization.
   - **Kept** cursor visibility logic (shown when `isStreaming` is true).
   - **Kept** `processStreamingParts` logic for splitting text/tool parts.
   - **Kept** `charCount` computation from accumulated text length (for progress indicator).
   - **Removed** `handleTextUpdate` callback and `onUpdate`/`onComplete` props from `TypedText`.
   - **Updated** `onUpdate` reference removed from JSX.
   - **Build**: `npm run build` ✓ green in 1.5s.
   - **Lint**: `npm run lint` = 0 problems.

### What Changed Operationally

| Before | After |
|--------|-------|
| `text-delta` → TypedText simulates typing → text appears at 30ms/char | `text-delta` → useChat accumulates → React renders `part.text` immediately |
| `setDisplayText(text.slice(0, typed))` per tick | Direct `{part.text}` JSX |
| Typing cursor animated from `isTyping` state | Cursor shown from `isStreaming` prop |
| `onUpdate` → `charCount` for progress indicator | `charCount` computed from text length directly |
| Artificial delay makes user wait ~3s for 100 chars | User sees text as soon as backend sends it |

### Gap Analysis: What This Fixes

- ✅ Text now appears at backend generation speed (real-time), not artificial slowdown
- ✅ No more "re-typing from scratch" when new SSE frames arrive (prefix-continuation was fragile)
- ✅ Simpler component: removed `TypedText` effect timer, `setInterval`, `posRef`, `startTimeRef`
- ✅ Same visual output: cursor, progress bar, tool rendering all preserved
- ✅ Backend unchanged — only frontend presentation modified

### Verification (2026-10-06)

```
npm run build   ✓ built in ~1.5s
npm run lint    ✓ 0 problems
```

## Recent Work (2026-10-08 — streaming improvement: using MessageRenderer for progressive Markdown rendering)

### Source of intent: Based on analysis and approval from user to improve streaming Markdown rendering to match completed messages.

### Files modified (1)

1. **`StreamingBubble.jsx`** (was ~160 lines, now ~165)
   - **Replaced** raw text rendering (`<span>{part.text}</span>`) with `MessageRenderer` for progressive Markdown rendering
   - **Pass** `parts={processed.textParts}` and `citations={[]}` to `MessageRenderer` 
   - **Preserve** `ToolCallDisplay` for tool parts (unchanged UI)
   - **Preserve** cursor, progress indicator, and elapsed time display (unchanged)
   - **Maintain** requestAnimationFrame batching via `useChat.js` (unchanged)
   - **No change** to backend, SSE protocol, `useChat` buffering, or `streamingParts` structure
   - **No change** to completed message rendering in `MessageList.jsx` (still uses `MessageRenderer`)

### What Changed Operationally

| Before | After |
|--------|-------|
| `text-delta` → useChat accumulates → React renders `{part.text}` as raw text | `text-delta` → useChat accumulates → `MessageRenderer` processes `part.text` through ReactMarkdown with full markdown syntax |
| Raw text rendering (no markdown processing) | Progressive Markdown rendering (headings, bold, italics, code blocks, tables, links, citations) |
| Same cursor, progress, tool UI | Same cursor, progress, tool UI (unchanged) |
| Text appeared immediately but without formatting | Text appears immediately with proper Markdown formatting as it streams |

### Verification (2026-10-08)

```
npm run build   ✓ built successfully
npm run lint    ✓ 0 problems
```

### Deferred / Not-Started

- Full SSE protocol redesign (Phase 2)
- Research-stage progress visualization (Phase 2-3)
- Voice input, gesture controls (Phase 3)

---

## Quick Verification Checklist (run after any change)

```bash
cd frontend
npm run build      # must be green — as of 2026-10-06: ✓ built (~1.5s)
npm run lint       # as of 2026-10-06: 0 problems
npm run dev        # smoke: landing → register → login → chat → stream → sources footer after reload
```

### Dark Theme Migration Status (2026-10-12)

The code-block and citation styling is present in the current source:

- `CodeBlock.jsx` uses the code-background token, semantic borders/text, a dark header surface, and tokenized hover/focus colors. The oneDark syntax theme and clipboard behavior are unchanged.
- `CitationChip.jsx` and `CitationToolTips.jsx` use semantic surface, border, and text colors. External source navigation, hover/focus tooltip display, and favicon behavior are unchanged.
- No component code changes were needed for this status reconciliation. Build/lint verification and browser visual review are tracked in `design_context.md`.
- The latest implementation batch tokenizes progress, loading, thinking, and error-state surfaces in `StreamingProgress.jsx`, `LoadingIndicator.jsx`, `ThinkingIndicator.jsx`, and `ErrorBanner.jsx`; route loading backgrounds in `AppRoutes.jsx` and `Protected.jsx` now use `bg-app`. Stream timing, loading variants, error categorization/actions, and state-specific color cues were preserved. Build and lint passed; the build reports the existing dashboard chunk-size advisory. Browser visual verification remains pending.
- Follow-up from the attached chat screenshot: document/body/root and dashboard content/scroll surfaces explicitly use the app background to prevent a white canvas; the empty-state copy now uses readable semantic text/surface tokens. The sidebar uses the dedicated sidebar token, and source chips/footer, composer controls, profile page, and error-boundary fallback were brought into the same minimal dark palette.
- Corrected the composer send button's `className` from a literal string containing interpolation syntax to a template string, so enabled/disabled styles apply. The enabled action uses the primary token pair and disabled action uses the elevated surface; send behavior is unchanged.
- Composer UX follow-up: gave the input a restrained surface, clear focus ring, taller writing area, and larger round primary send action. Removed the attachment button because it had no handler, added an accessible prompt label and send labels, and replaced the inaccurate shortcut hint with the actual Enter/Shift+Enter behavior. Ctrl/Cmd+Enter remains supported and now bypasses the textarea's Enter handler to avoid duplicate submits. Suggestions and character-count behavior are unchanged.
- A source audit found no current dialog/modal components. Suggestion and citation popovers are tokenized. Responsive layouts and focus/hover styling are present in audited controls, but still need browser-based visual and interaction verification.
- `design_context.md` is the authoritative dark-theme checklist and handoff. The latest build/lint and visual-validation status are recorded there.

### Reliability and Performance Hardening (Current)

- Chat-list, conversation, send, and delete states are separate. Opening a conversation gives immediate selection/loading feedback, deduplicates concurrent fetches, and caches completed empty histories. Streaming output is shown only in its owning conversation.
- SSE parsing supports fragmented chunks, CRLF, multi-line `data:` fields, a flushed decoder, and final buffered events. Event protocol and the safe pre-start-only retry behavior remain unchanged.
- Citation and search-result destinations use `shared/safeExternalUrl.js`, which accepts HTTP(S) only. Invalid source values are displayed without an active link.
- Raw HTML interpretation and the now-unused `rehype-raw`/`rehype-highlight` dependencies were removed. Code blocks own the only language/copy toolbar and lazy-load `CodeSyntaxBlock.jsx`, which registers common Prism grammars and uses plain-text rendering for unknown languages.
- `npm run build`, `npm run lint`, and `git diff --check` pass. The Dashboard route chunk is 185.94 kB raw / 52.97 kB gzip, versus the previous approximately 1.16 MB / 387 kB. The 81.95 kB / 26.85 kB gzip PrismLight chunk is fetched only when code blocks render.
- Frontend tests and a release smoke test remain deferred per the user's requested work order. See `design_context.md` for current validation and the next project phase.

### Claim evidence (2026-12-09)

- Reserved Markdown source links remain plain text while the answer streams. The completion event supplies the finalized parts and passage citations, which the dashboard renders as numbered buttons. Each button opens the search excerpt, its title, available dates, and the original link. Parts-based and plain-content messages share evidence-link handling.
- Frontend lint and build passed. A Chromium browser fixture covered separate excerpts from one source, click, tap, Enter, Escape, dates, reload, plain-content and legacy messages, and stream interruption. The fixture supplied chat history and SSE responses locally.

### Search API comparison

- The dashboard empty state opens an editable form with Brave Search, Tavily, and Exa, a monthly search count, and a USD budget. The chat client sends the structured inputs, retains them for safe pre-start retries, and uses the saved user-message text returned by the server.
- The comparison table uses the existing Markdown and evidence renderers. Chromium verified editing the form, retrying the same payload after a simulated pre-start failure, opening evidence with Enter and tap, and reloading the comparison and a legacy conversation. The [fixture demo](../backend/evals/demo.md) includes a browser capture.

### Conversation and evidence UI (2026-12-10)

- The composer matches the API’s 4,000-character limit, including emoji presentation selectors. Pasted over-limit text remains editable. Suggestions fill and focus the draft, Escape closes the active overlay, and Enter during IME composition does not send. The draft clears when the server accepts it.
- The transcript uses message IDs when merging accepted messages and saved history. The composer’s polite status follows SSE events, including an empty search. An interrupted answer offers to reopen saved history. Readers who scroll away from the latest answer keep their place while it finishes and can jump back when ready.
- The transcript and composer share a reading width. Both themes use stronger muted-text contrast. The landing page includes a public example that uses the same citation dialog as the workspace. Evidence buttons distinguish passages from the same source. The mobile history drawer uses a native dialog for focus and Escape handling. Conversation deletion names the chat, focuses Cancel, and keeps the dialog open for a retry when deletion fails.
- Run `npm run test:e2e` from `frontend/` after installing Playwright’s Chromium. Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed copy of Chrome. The suite uses fixture authentication and deterministic server events.
- Seven Chromium tests passed. They cover sign-in, editing and sending prompts, interruption recovery, evidence after reload, desktop and narrow viewport layouts, scroll position, and deletion. Axe scans passed on the landing page in both themes and on the evidence and delete dialogs exercised by the suite. Frontend lint and build and all 11 backend tests passed.

### Visual refresh and deployment

- The landing page puts account creation, sign-in, and the public evidence example up front. The workspace keeps the composer beside the starter prompts, gives search API comparison its own action, and keeps long account names inside the sidebar. Both themes share teal and indigo accents with legible reading surfaces.
- The sign-in and registration pages use larger form controls. The registration confirmation can resend the verification email. Chromium covers that flow at a 320 px viewport as well as the original research flows.
- The [production deployment instructions](../Readme.md#production-deployment) cover the single-origin Docker image, public URLs, HTTPS, and the health endpoint.
- The Linux production image built successfully. An offline container smoke test verified direct navigation, hashed asset caching, JSON API fallbacks, the database health response, and the HTTPS Google OAuth redirect. Live provider credentials and public hosting are deployment inputs.
