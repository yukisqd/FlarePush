PRODUCT.md — Firebase Push Admin Panel
1. Problem
We operate multiple mobile/web apps, each with its own Firebase project. Sending a push today means logging into several Firebase consoles, copying payloads, and hoping images/tokens are correct. There is no single place to:

choose which apps receive a notification,
attach an image,
see who is subscribed,
keep a history of what was sent.
We need one internal admin panel that treats “Firebase app” as a first-class entity and can fan-out a single composed notification to 1..N projects.

2. Product Goal
Give internal operators a secure, fast admin UI to compose, target, send, and audit FCM push notifications across a variable number of Firebase apps, with image support and optional device management.

Success looks like: an operator creates/selects apps, writes title + body, optionally adds an image, picks target apps, hits Send, and can later prove what was delivered.

3. Users &amp; Roles
Role	Who	Can do
Admin	Internal operator (v1 only role)	Full CRUD apps, send, view devices, view history
Super-admin (later)	Tech lead	Manage users, encryption/rotation, deactivate apps
App / device (system)	Mobile/web clients	Register/unregister FCM token (optional public API)
v1 is admin-only. No end-user product UI.

4. Scope
In scope — MVP (must ship)
Multi-app registry
Add / edit / deactivate Firebase projects. Store name, Firebase project ID, encrypted service-account JSON. When sending, operator multi-selects which apps receive the message.

Compose &amp; send
Title, body, optional data payload (string map), optional image (upload or HTTPS URL). Immediate send to selected apps. Status: queued → sent / partial / failed.

Images
Upload PNG/JPG/WEBP (size limit) to object storage or paste public HTTPS URL. Preview in composer. Image included in FCM notification.image (plus Android/iOS-specific fields).

Device / token management (basic)
Store tokens per app. List/filter by app and platform. Unregister / delete. Counts per app. Register endpoint (admin or rate-limited public — product decision before coding).

History &amp; audit
List of notifications with targets, image, status, success/failure counts, timestamps, who sent.

Auth
Login for admins (email + password JWT). All mutating APIs authenticated.

Later (not MVP, but designed for)
Templates (reusable title/body/image/data).
Scheduling (send at datetime via Redis/BullMQ).
Topics / segments instead of “all tokens of app”.
Delivery analytics beyond FCM counts.
Roles / multiple operators / audit of who edited apps.
Drafts, A/B, localization, deep-link builder.
Out of scope
Building the mobile/web apps themselves.
Replacing Firebase Console for Analytics/Crashlytics.
Marketing automation / user journeys.
Storing plaintext credentials or exposing service accounts to the browser.
Real FCM calls in tests.
5. Core User Flows
Flow A — Onboard an app
Admin opens Apps → Add app.
Enters display name + Firebase project ID.
Uploads service-account JSON (validated: project\_id, private\_key, client\_email).
Backend encrypts JSON at rest, marks app active.
App appears in send-time multi-select.
Flow B — Send a notification
Admin opens Send.
Writes title + body; optionally fills data key/values.
Adds image (file or URL) and previews it.
Selects 1..N apps (required).
Confirms. Backend creates notification + targets, enqueues per-app jobs.
Worker batches tokens (≤500) or uses topic if configured; writes delivery log.
UI shows success / partial / failed with counts. History row appears.
Flow C — Manage devices
Admin opens Devices, filters by app / platform.
Sees token (masked), last seen, metadata.
Can delete/unsubscribe a token.
(Optional) Client apps call POST /devices/register with token + app identifier.
Flow D — Review history
Admin opens History.
Filters by date, app, status.
Opens a send: payload, image, target apps, per-app success/failure.
6. Product Requirements (acceptance)
Apps

Variable number of apps; no hardcoded Firebase project.
Credentials never returned to the client after save.
Invalid credentials → app can be marked inactive; send to that app fails clearly, others still go.
Send

Must select at least one active app.
Title + body required (FCM notification). Data optional, string:string, size-capped.
Image optional; if present must be public HTTPS after upload.
Large token lists must not block HTTP request (queue).
Partial failure is a first-class status (some apps/tokens fail, some succeed).
Devices

Unique (app\_id, token).
Pagination; no unbounded lists.
Deleting a token must stop future sends to it.
History

Immutable send record (do not edit a sent payload; clone as draft later).
Enough data to answer: what was sent, to which apps, when, by whom, how many delivered.
Non-functional (product-visible)

Admin UI: Nuxt UI, responsive, dark mode OK.
Feedback: toasts, loading, validation errors in forms.
Empty states: “No apps yet”, “No devices for this app”.
Security: only logged-in admins; secrets never in UI or logs.
7. Information Architecture (screens)
Route	Screen	Purpose
/login	Login	Auth
/	Dashboard (optional v1)	Counts: apps, devices, last sends
/apps	App list + CRUD modal	Manage Firebase projects
/notifications/send	Composer	Title, body, data, image, app multi-select, Send
/notifications	History table	Past sends, filters, detail drawer
/devices	Device table	Filter by app/platform, unregister
MVP can skip a rich dashboard; Apps + Send + History + Devices is enough.

8. Domain Language
Use these words in UI and docs (do not mix):

App = a Firebase project we send through (not the Nuxt app).
Device = a stored FCM registration token + platform.
Notification = one composed message (title/body/image/data).
Target = an App selected for that notification.
Delivery = result for a target (counts / error).
Send = the action that queues delivery to selected targets.
9. Phased Delivery (product view)
Phase	Outcome	Operator can…
0 Setup	Empty running product shell	Log in to blank admin (no send yet)
1 MVP send	Apps + Send + History (no image, devices optional)	Register 2 apps, send text to both, see log
2 Rich + devices	Images + device list/register/delete	Send with image; inspect tokens
3 Scale (DONE)	Queue, templates, schedule, topics	Send to large lists / later / reuse copy
4 Production	P4-A health + e2e (DONE). P4-B deploy compose + backup runbook (DONE). Later: monitoring, extra admins	Use daily without engineering babysitting

Phase 3 outcome, for the record: an operator can reuse copy from a template,
send now or schedule for a UTC time, cancel a schedule before it fires, and
address each selected app either by all of its stored device tokens or by one
FCM topic. Status vocabulary is `queued | scheduled | sent | partial | failed |
cancelled` — `sent` is the all-success terminal state, not `completed`.

Phase 4 P4-A adds operational confidence without new send features: a public
`GET /api/v1/health` dependency probe (booleans only, `s3: false` does not
impair sending) and a Playwright suite that proves what only a browser can see
— UTC `sendAt` rendering, cancel, topic vs all-devices, and that raw device
tokens never reach the DOM.

Phase 4 P4-B makes the thing deployable without changing what it does:
production Docker images for api and web, a compose overlay that runs the whole
stack with only the web port published, and a documented `pg_dump`/restore
runbook. Nothing about the send path changed. Cloud provider, Kubernetes, TLS
termination and monitoring stay open decisions — the compose stack is a
self-contained baseline to choose from later, not a platform bet.
MVP definition of done (product):
An admin can add ≥2 real Firebase apps, send one notification to a subset of them, and see a history row with per-app result. Credentials never appear in the browser.

10. Decisions still open (product)
Resolve before or during Phase 1 — do not silently assume:

Token source: Admin-only paste, or public register API from mobile apps?
Default target: “all tokens of selected apps” vs mandatory topic name?
Image source of truth: shared MinIO/S3 vs per-Firebase Storage bucket?
Who may send: single shared admin user vs named operators from day one?
Failure UX: auto-retry vs show error and let admin resend?
Until decided: MVP = admin-only token management, send to all stored tokens of selected apps, shared S3-compatible bucket, single admin role, log failures and allow manual resend (clone).

11. Success Metrics (after MVP)
Time to send the same message to N apps: minutes in consoles → &lt; 1 minute in panel.
Zero plaintext service accounts in repo, logs, or frontend.
≥95% of sends leave a complete history row (targets + counts).
Operators do not need Firebase Console for routine pushes.
12. Principles
Multi-app is the product — every send path starts with app selection.
Secrets stay on the server — UI never sees private keys or full tokens (mask tokens).
Send is auditable — if it went out, it is in history.
Partial success is OK — do not hide failed apps behind a single green check.
MVP is send-path complete, not feature-complete — images/devices/scheduling attach onto the same notification model.
When a request conflicts with this file, PRODUCT.md wins on what we build; AGENTS.md wins on how we build it.