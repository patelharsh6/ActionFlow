# ActionFlow interview guide

## 60-second explanation

A team can leave a meeting with good notes and still miss a deadline. I built ActionFlow to make the next step clear. An admin pastes notes and sets the meeting date. Gemini suggests tasks, owners and dates. Each suggestion includes the sentence it came from. The admin fixes mistakes and approves the work. Members see their assignments and update progress. The admin sees what is finished and what is overdue.

The most important design choice was keeping the person in control. If two people share a first name, the app asks for a choice. If Gemini is unavailable, it shows a clearly labeled rule-based draft. I tested the workflow in Chrome with two accounts and used a temporary MongoDB database to check permissions, persistence and duplicate submissions.

## Three-minute technical explanation

**Start with the problem.** Imagine a note saying “Priya will share the mockups with Harsh tomorrow.” It contains an action, two names and a relative deadline. I need to identify Priya as the owner, avoid assigning the work to Harsh and use the date of the meeting to calculate tomorrow. If the notes say “someone,” the system should leave the task unassigned.

**Explain the architecture.** A React client talks to an Express API over HTTP. React Router manages navigation. TanStack Query keeps server data available across pages and refreshes task data after changes. Express validates inputs using Zod and loads the user’s current workspace membership. Mongoose stores users, workspaces, memberships, meetings and tasks. I chose a single API to keep validation, permissions and provider credentials in one place.

**Walk through extraction.** The API sends the notes and meeting date to Gemini with a structured response schema. It treats the notes as data, checks the returned JSON and compares each quote with the original sentences. It checks action words against the quote, resolves supported dates and matches owners to workspace members. The API never takes a model-supplied user ID. The browser holds a draft where an admin can edit, add, remove and deselect tasks.

**Explain saving.** The browser sends a unique approval ID with the chosen tasks. The API verifies all assignees belong to this workspace. A MongoDB transaction saves the meeting and tasks together. A unique index prevents duplicate saves on a double click or network retry. Members can change the status of assigned tasks and add comments. The database query itself includes the workspace and, for members, the assignee.

**Finish with evidence and limits.** The initial fallback produced two extra tasks and missed two commitments in my 18 examples. After improving cancellation handling, dates and speaker recognition, the same examples passed. I also ran one live synthetic meeting and tested invalid responses separately with mocks. Those examples are regression checks. I would collect a larger independent sample before claiming broader accuracy.

## Architecture and design choices

- **React → Express → MongoDB.** The browser manages input and review. The API owns authorization, extraction and writes. MongoDB transactions require Atlas or a replica set.
- **Why Gemini?** It can interpret varied phrasing and return schema-guided JSON through an official JavaScript SDK. Provider access stays behind one service so the rest of the app can be tested offline.
- **Why MongoDB?** A meeting has a variable number of decisions. A task has its own lifecycle and can hold a small comment thread. Separate task documents make independent assignment and status changes simple. A relational database would also fit, particularly for complex reporting.
- **Hallucinations.** A real quote can still be interpreted incorrectly. The service checks quote boundaries, owner evidence, dates and action words. It filters some negations and closed work. The reviewer makes the final decision.
- **Roles.** The creator becomes ADMIN. Joining with a valid code creates a MEMBER. An authenticated request reloads membership. Route guards check role and database filters check workspace and ownership.

## 20 likely questions

1. **Why use the meeting date?** Someone may upload notes days later. Relative deadlines belong to the original meeting.
2. **What if two members are called Alex?** A unique full name wins. Otherwise the admin must choose.
3. **What happens to an unknown name?** The text remains visible. The assignment stays empty.
4. **Can a model create tasks directly?** No. Only the approval endpoint or manual task form can write tasks.
5. **What if the model returns broken JSON?** Parse and validate, retry once when appropriate, then return a labeled fallback.
6. **How do you protect quota?** Rate-limit analysis, share overlapping requests for the same admin and input, and skip retries for quota errors.
7. **Can a note override the prompt?** The model may be influenced. It has no tools or write authority, and the output must pass checks and review.
8. **How do you prevent duplicate approval?** A workspace-scoped approval ID has a unique index. The API returns the existing meeting on retry.
9. **What if a task insert fails?** The transaction rolls back the meeting and all associated inserts.
10. **How are passwords stored?** The API stores bcrypt hashes with a work factor of 12 and limits password input to 72 bytes.
11. **How does a member update only their work?** The query checks task ID, workspace ID and assigned user ID. A strict schema accepts only status.
12. **Why look up membership on each request?** Authorization can change before a token expires.
13. **Where does the session live?** A bearer token is held in session storage. Closing a tab or signing out clears local access. A copied token can remain valid until expiry.
14. **Is CORS authorization?** No. It controls browser access to responses. The API still verifies the token and role.
15. **Why use date strings?** Deadlines are calendar days. ISO strings compare in chronological order without midnight time-zone shifts.
16. **How do failed updates affect the board?** It waits for server confirmation and refreshes task data. The old status remains on failure.
17. **What makes the demo safe?** Each session has its own workspace, random identities, disabled invitations and expiring records.
18. **How do you measure extraction?** Precision measures correct predictions among all predictions. Recall measures recovered tasks among all expected tasks. I score dates and owners separately.
19. **What did the audit catch?** Cancelled work became tasks, named dates were missed and a recipient could be mistaken for the owner.
20. **What would you improve first?** Add independent evaluation examples, measure errors by language and give users a safe way to resume an interrupted review.

## Demo sequence

Open Try Demo, choose New Meeting, load sample notes and analyze once. Show the supporting sentence and an unassigned task. Set an owner, approve, open the board, change status and refresh. If Gemini is unavailable, explain the fallback banner. For a two-person walkthrough, use regular accounts in separate browser contexts because demo invitations are disabled.

## With more time

Add pagination and server-side workload aggregation for larger teams, session revocation, version checks for concurrent edits and an audit history for assignments. Evaluate longer transcripts and multilingual notes with human-labeled examples held out from development.
