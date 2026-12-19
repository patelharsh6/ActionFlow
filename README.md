# ActionFlow – AI Meeting Action Tracker

**Turn meetings into action.** Meeting notes often bury commitments, owners and deadlines. ActionFlow turns notes into a reviewable draft, then tracks approved work through To Do, In Progress and Completed.

For a walkthrough, choose **Try Demo → New Meeting → Use Sample Notes → Analyze Meeting**. Review the source quotes, resolve missing owners, and approve. Open the board to move a card or change its status. Each demo has a distinct workspace, fictional data and a two-hour session. Invitations are disabled there.

[Assessment checklist](QA_REPORT.md) · [Extraction results](AI_EVALUATION.md) · [Interview guide](INTERVIEW_PREP.md)

## Run locally

Use Node.js 24 LTS or a newer compatible release with npm. From the repository root, install each application independently.

```sh
npm --prefix backend ci
npm --prefix frontend ci
```

Run these commands in **separate terminals**.

```sh
npm --prefix backend run local
```

```sh
npm --prefix frontend run dev
```

Open [ActionFlow](http://localhost:5173) and [API health](http://localhost:5000/api/health). The local command starts a real single-node MongoDB replica set on loopback port 27187. The first run downloads the MongoDB binary. Data and a generated local signing key live in ignored `backend/.data`. This command overrides the Atlas URI and JWT secret. It still reads the Gemini settings. Leave the API key empty to keep extraction offline.

For **Atlas development**, copy each app’s `.env.example` to `.env` if absent. Supply the backend values below and use `npm --prefix backend run dev` instead of the local command. Use a dedicated development database with transaction support. A standalone mongod cannot run the approval transaction.

| Backend setting | Value |
| --- | --- |
| MONGODB_URI | Atlas connection string with database name and URL-encoded credentials |
| JWT_SECRET | Unique random signing secret of at least 32 characters. Use a password manager and separate values per environment |
| JWT_EXPIRES_IN | Defaults to `1d` |
| GEMINI_API_KEY | Optional server-only key. With it enabled, Analyze sends the title, meeting date and notes to Google |
| GEMINI_MODEL | Defaults to `gemini-3.5-flash-lite` |
| PORT | Defaults to 5000. Render supplies this automatically |
| CLIENT_URL | Exact browser origin, including scheme, without a trailing slash. Defaults to `http://localhost:5173` |
| NODE_ENV | `development` locally, `production` on Render |

The frontend uses only `VITE_API_URL`, defaulting to `http://localhost:5000/api`. Vite embeds it at build time. Never put credentials in Vite variables.

## Design

React keeps draft edits local until approval. Express separates API credentials and permissions from the UI. MongoDB stores variable-length decisions and comment threads alongside indexed relationships. The official Gemini SDK supports schema-guided extraction and fits behind a single service that can be tested with mock responses.

```mermaid
flowchart LR
  Browser[React SPA on Vercel] -->|REST + bearer JWT| API[Express on Render]
  API -->|Mongoose| DB[(MongoDB Atlas)]
  API -->|Meeting data| AI[Gemini]
  AI -->|Structured JSON| Check[Zod and source checks]
  API -->|Provider unavailable| Rules[Rule-based extraction]
  Rules --> Review[Editable draft]
  Check --> Review
  Review -->|Explicit approval| API
```

- **Frontend** uses React, Vite, TypeScript, React Router, TanStack Query, React Hook Form, Zod, Tailwind, a shadcn/ui-style Button, Radix Dialog, Lucide, Sonner and dnd-kit. Filters, progress and CSV export operate on the authorized task list.
- **Backend** uses Express, TypeScript, Mongoose, bcryptjs, JWT, Helmet, CORS, rate limiting and the official Google Gen AI SDK. Route middleware verifies the token and loads current membership on every protected request. The client stores the bearer token in session storage so cross-origin deployments work without third-party cookies. Sign-out clears it. A copied token remains valid until expiry.
- **Data** links a User through one unique Membership to a Workspace. The creator is an admin. A random, rotatable invitation code grants membership. Meetings and tasks reference the workspace and creator. A task can reference a meeting and assignee, with embedded comments. Calendar dates use ISO day strings. Demo records expire through TTL indexes.
- **Approval** commits one meeting and its selected tasks in a transaction. A unique workspace and approval UUID pair prevents duplicates on concurrent submits or retries. Manual tasks can exist independently.

## Extraction and review

1. The API validates up to 30,000 characters of notes. Gemini receives untrusted text and a response schema. It has no tools or database access.
2. Zod checks the JSON. Each source sentence must match an input sentence, allowing omitted final punctuation. The service checks title words, actor evidence, negations and explicit calendar expressions. Missing or unsupported owners stay unassigned. Exact case-insensitive matches take precedence over a unique first name. Ambiguous matches require human selection.
3. Relative dates use the meeting date. “Next week” means the next Monday. Multiple possible weekdays remain unresolved. The fallback handles common English commitments, speaker labels, decisions, urgency, weekdays, ISO dates, named dates with years and limited mixed Hindi-English phrasing. It can miss indirect commitments, compound sentences or unfamiliar date formats.
4. Concurrent identical analysis requests from the same admin share one in-flight result. The service allows one retry for malformed or transient failures. Missing credentials, quota failures or exhausted retries use a labeled fallback. Review all suggestions, including quotes and dates. A model can misinterpret a commitment even with a valid source.
5. The admin edits, deselects, removes or adds tasks. Only explicit approval writes the draft. Refreshing the review page loses unsaved edits. The board also supports manual creation.

## Permissions

| Capability | Admin | Member |
| --- | --- | --- |
| Dashboard and progress | Entire workspace | Assigned work |
| Analyze, approve and read meetings | Yes | No |
| Manage invitations and see team workload | Yes | No |
| Create, assign, edit or delete tasks | Yes | No |
| Read tasks, comment, change status, export CSV | Workspace | Own assignments |

## REST API

All paths are relative to `/api`. Send JSON and `Authorization: Bearer <token>` after authentication.

| Area | Requests |
| --- | --- |
| Public | GET /health, POST /auth/signup, /auth/login, /auth/demo |
| Account | GET /me, POST /workspaces, /workspaces/join |
| Team | GET /members, POST /invite to rotate |
| Meetings | POST /meetings/analyze, POST /meetings, GET /meetings and /meetings/:id |
| Work | GET or POST /tasks, GET, PUT or DELETE /tasks/:id |
| Updates | PATCH /tasks/:id/status, POST /tasks/:id/comments |
| Metrics | GET /dashboard with optional local calendar day `?today=YYYY-MM-DD` |

## Verification

| Check | Observed result |
| --- | --- |
| Backend unit and API tests | 17 passed, 0 failed |
| Offline extraction regression | 18/18 examples, 17/17 expected tasks recovered |
| Live Gemini | One synthetic request, 3/3 tasks, 1,189 ms |
| Chrome | Admin and member workflow, error recovery, desktop and mobile passed |
| Release checks | Both builds, type checks and linters passed. Local production smoke test passed |

The live check is a single observation. The offline suite measures the rule-based fallback. No hosted deployment was tested.

```sh
npm --prefix backend run lint
npm --prefix backend run build
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix backend run evaluate
npm --prefix backend run test:browser
npm --prefix backend run test:production
```

Backend tests use Node’s test runner, injected mock Gemini responses, Supertest and temporary MongoDB. Browser tests require both installations and Chrome. They run Vite and Express on ports 5187 and 5087 against an isolated replica set, disable Gemini, and capture desktop and mobile screenshots in ignored `frontend/.data`. They cover onboarding, permissions through the UI, review, assignment, comments, deletion, filters, drag-and-drop, refresh, demo access and console errors.

The production test requires both builds. It starts the compiled API with an isolated replica set and checks startup failures, CORS, health and the SPA rewrite configuration. Copy actions in Chrome use a test clipboard.

Optional `npm --prefix backend run check:live` pings a configured Atlas SRV database without writing, checks model access and sends synthetic sample notes to Gemini. This uses provider quota. Inspect the reported fallback flag and counts.

## Deploy

1. Keep the two apps in one private Git repository. Include both lockfiles and exclude all real environment files. Select Node 24 for both services.
2. **Atlas** — create a database user with read/write access to the app database. Allow the Render service’s outbound addresses in Atlas network access. Supply its SRV URI with the app database name.
3. **Render** — create a Node web service rooted at `backend`. Use `npm ci --include=dev && npm run build`, start with `npm start`, and configure health path `/api/health`. Set production backend variables from the table. Use the intended Vercel origin for CLIENT_URL and update it once the final domain is known. Do not run the local database script in production.
4. **Vercel** — import the same repository with root `frontend`, Vite preset, install `npm ci`, build `npm run build`, output `dist`. Set VITE_API_URL to the Render HTTPS origin followed by `/api`. The included vercel.json handles SPA refreshes.
5. Confirm CLIENT_URL equals the final Vercel origin exactly. Redeploy after changing environment values. Verify health, sign-up, invitation, approval, a member status update and a deep-link refresh. Use synthetic notes until your team has approved provider data handling.

## Known limitations and next steps

The extraction checks can miss paraphrases, multiple actions in a sentence and ambiguous dates. Human review remains necessary. The browser holds unsaved review edits in memory. Full testing on hosted infrastructure still requires an authorized deployment.

One workspace per user and full-list queries keep this version straightforward for small teams. Rate limits are per API process. Add pagination, server-side aggregates, session revocation, shared rate limits for horizontal scaling and an audit trail before expanding to larger organizations. The dashboard refreshes after mutations, on window focus and on reload. It does not stream live updates.
