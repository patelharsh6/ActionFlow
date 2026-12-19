# ActionFlow assessment checklist

## Original requirements

| Requirement | Result | Evidence |
| --- | --- | --- |
| Enter or paste notes | PASS | Chrome filled the title and notes, loaded sample text and edited it. The API rejected whitespace and 30,001 characters. |
| Identify actionable work | PASS | The live sample returned three tasks, one decision and no negated deployment. The fallback recovered 17 expected tasks in 18 regression examples. |
| Extract owners and dates | PASS | Tests covered relative and absolute dates, recipients, unknown names, duplicate first names and missing fields. |
| Show structured editable results | PASS | Chrome changed a title, description, date and owner, added and removed a draft and toggled selection. |
| Assign and reassign | PASS | A task assigned to Priya appeared in her account. After reassignment to Harsh it disappeared from her list. |
| To Do, In Progress and Completed | PASS | A member completed a task with the menu. An admin dragged an item into In Progress and refreshed. |
| Track completion | PASS | The member saw 1/3 complete and the admin saw 20% for one completed task out of five. |
| Persist approved work | PASS | Separate browser contexts refetched tasks after login and refresh. Concurrent approval requests returned the same record. |
| Simple workflow | PASS | Desktop and mobile Chrome walkthroughs covered the path from sample notes through review and approval. Independent usability research is still outstanding. |
| Hosted deployment | PARTIAL | Local release checks passed. No deployed URLs were configured or tested. |

## Test evidence

- **17 automated tests passed, 0 failed.** Supertest exercised the Express API with a temporary MongoDB replica set. The extraction tests injected malformed JSON, an invalid schema, unsupported quotes, fake fields, duplicate suggestions, timeout and quota errors.
- **Chrome passed.** The admin created a workspace, rotated and copied its code, analyzed notes with Gemini disabled, edited drafts, approved, created a manual task, reassigned it, commented and deleted it. The member joined, signed out, signed back in and updated an assignment. The run checked history search, copy handlers, CSV download, filters, drag-and-drop, the demo and refresh. The successful path had no console or page errors. The clipboard was isolated from the OS.
- **Failure handling passed.** Invalid login, duplicate registration, invalid invitation, whitespace notes, expired signed JWT, protected URLs, a blocked API request and retry were exercised in Chrome. API tests checked stale invites, unauthorized access, unrelated tasks, foreign owners and workspace isolation. The compiled server rejected a weak key and an unreachable database. A disconnected API returned 503.
- **Visual review.** Screenshots covered login, signup, onboarding, dashboard, new meeting, review, history, details, board, personal tasks, team and task modal. Chrome tested desktop widths up to 1440 px and mobile widths of 375 and 390 px. No horizontal document overflow was detected. These were browser viewports, not physical phones.
- **AI quality.** See [AI_EVALUATION.md](AI_EVALUATION.md) for expected fields, baseline, metrics and limitations. One live request was used in this audit. The repeated browser and backend test runs did not use provider quota.

## Fixes and release checks

- Closed work, speaker commitments, named dates and limited mixed-language parsing received regression tests. Model suggestions now have stronger sentence, action, owner and calendar checks. A request in progress is shared only within the same user and workspace.
- Review fields no longer approve the meeting on Enter. Whitespace feedback clears after correction. Mobile navigation manages focus and Escape. Disabled task details have stronger contrast. The layout handles long text and keyboard focus near the approval bar.
- Task mutations refresh task and statistics queries. Meeting lists return only needed fields. Compound indexes support workspace and assigned-task sorting.
- Verified bcrypt hashing, expiring JWTs, server-controlled roles, scoped queries, admin checks, input limits, invitation rotation, analysis rate limits and transaction-backed approval. Tracked file checks excluded real environment files and local database data. Neither inspected browser bundle contained the configured backend secrets.
- Frontend and backend TypeScript builds and ESLint passed. The compiled API started with the configured port. Local checks covered Helmet, CORS preflight, disallowed-origin behavior, health and protected requests. The SPA rule matched representative nested paths and the built index. A synthetic HTTPS API URL appeared in the production-style Vite build.

## Remaining risks

| Priority | Scope | Action |
| --- | --- | --- |
| P0 | Atlas-backed startup using the current local environment | Replace the short JWT secret with a private, random value of at least 32 characters. The local demo command uses a separate generated key. |
| P1 | Hosting | Configure Atlas network access, Render secrets, exact CLIENT_URL and Vercel VITE_API_URL. Verify on the deployed domains after authorization. |
| P1 | Extraction coverage | The 18 examples are development fixtures. Collect unseen multilingual and compound examples. Review every draft before approval. |
| P2 | Scale and UX | Add pagination, edit conflict handling, resumable drafts and testing in more browsers. |

No release was published. The tests did not write to the existing Atlas database.
