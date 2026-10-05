# Feature Specification: Phase 2 Rich + Devices (Images, Device Management, Composer, History)

&gt; **Status vocabulary (superseded):** Notification `status` is now

&gt; `queued | scheduled | sent | partial | failed | cancelled`.

&gt; There is no `completed`. See `specs/004-p3-templates-schedule-topics/`.

&gt; This file is an historical snapshot; do not “fix” the enum in place.

**Feature Branch**: `003-phase-2-rich-devices`

**Created**: 2026-10-05

**Status**: Draft

**Input**: User description: "Product Phase 2 from PRODUCT.md only: image upload (S3/MinIO) + FCM image on send, device register/list/unsubscribe (admin JWT), better NotificationComposer (preview, validation), richer delivery history/logs. Stack unchanged. Follow AGENTS.md. Mock firebase-admin and S3 in tests. Depends on 001 MVP send. Do not redo auth/apps/queue scaffolding."

**Depends on**: `001-multi-app-push-mvp` (auth, app registry, async fan-out queue, basic notifications/devices/history). This spec does NOT re-specify auth, app CRUD, queue scaffolding, or basic send — it only extends them.

## Clarifications

### Session 2026-10-05

- Q: Device register endpoint auth scope — PRODUCT.md lists "admin or rate-limited public" as open, AGENTS.md says "ask before making public". Which applies to Phase 2? → A: Admin JWT only. `POST /devices/register`, list, and unsubscribe all require admin JWT. No public endpoint in this phase.
- Q: Image source of truth — PRODUCT.md lists "shared MinIO/S3 vs per-Firebase Storage" as open. Which for Phase 2? → A: Shared S3-compatible bucket (MinIO locally, env `S3_ENDPOINT`/`S3_BUCKET`), per AGENTS.md + PRODUCT.md "until decided" default. No per-app Firebase Storage buckets.
- Q: FCM image fields — which payload fields must carry the image? → A: `notification.imageUrl` plus `android.notification.imageUrl` plus `apns` image fields, via existing `packages/shared` payload builder. Builder already exists in 001; Phase 2 wires the uploaded URL through it and covers it with tests (no payload shape change unless a gap is found).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Upload Image and Send with Rich Push (Priority: P1)

An admin composing a notification uploads a PNG/JPG/WEBP image (≤1MB) or pastes a public HTTPS URL, sees it in the composer preview, sends to 1..N apps, and recipients receive an FCM notification whose image renders on Android/iOS/Web. The uploaded file is stored in the shared S3-compatible bucket and referenced by public HTTPS URL; no base64 is stored in the database.

**Why this priority**: Core Phase 2 product promise ("Send with image" per PRODUCT.md §9). Unblocks rich push without touching auth/apps/queue scaffolding.

**Independent Test**: Can be fully tested with mocked S3 + mocked firebase-admin: upload a valid PNG → receive public HTTPS URL → create notification with that URL → dispatch to 1 app → assert FCM multicast payload contains image in `notification`, `android`, and `apns` fields and history row stores the URL.

**Acceptance Scenarios**:

1. **Given** an authenticated admin in the composer, **When** they upload a valid PNG/JPG/WEBP ≤1MB, **Then** the file is stored in object storage and the composer receives a public HTTPS URL within seconds.
2. **Given** an uploaded image URL (or a pasted valid HTTPS URL) plus title/body and ≥1 active app, **When** the admin sends, **Then** the dispatch is accepted immediately (queued) and the delivered FCM payload includes the image in notification + Android + APNS fields.
3. **Given** an invalid upload (wrong MIME, >1MB, corrupt file), **When** submitted, **Then** the upload is rejected with a 422 validation error naming the constraint and nothing is stored.
4. **Given** a pasted image URL that is not public HTTPS, **When** the admin tries to send, **Then** the send form/API rejects it with an actionable validation message.

---

### User Story 2 - Admin Device Register / List / Unsubscribe (Priority: P1)

An authenticated admin registers device tokens per app, lists/filters them by app and platform with pagination, sees per-app counts, and unregisters/deletes stale tokens so they stop receiving future sends. All three operations require admin JWT.

**Why this priority**: Required to "inspect tokens" (PRODUCT.md Phase 2 outcome) and to give image sends a verifiable audience. Builds on 001 basic device table without redefining it.

**Independent Test**: Can be fully tested by: registering a token to app A (201 on new, 200/idempotent on re-register with refreshed `last_seen`), listing `GET /devices?appId=A&platform=android` with masked tokens + pagination, deleting the token, and verifying a subsequent send to A excludes it.

**Acceptance Scenarios**:

1. **Given** an authenticated admin, **When** they register a token with valid `appId` + `platform` (android|ios|web), **Then** the token is stored under UNIQUE(app, token) and returned masked; re-registering the same pair updates `last_seen`/metadata instead of duplicating.
2. **Given** an authenticated admin, **When** they list devices for an app (optionally filtered by platform, paginated `limit≤100`), **Then** they receive masked tokens, platform, last-seen, total count, and per-app/per-platform counts without unbounded result sets.
3. **Given** an existing token, **When** the admin unsubscribes/deletes it, **Then** it is removed and excluded from all future fan-out batches for that app.
4. **Given** an unauthenticated caller, **When** they call register, list, or delete, **Then** the API returns 401 and performs no mutation.

---

### User Story 3 - Better NotificationComposer with Preview and Validation (Priority: P2)

An admin composing a notification gets a live phone-style preview (title, body, image banner, selected-app fan-out summary), inline validation (title/body required, ≥1 active app, image HTTPS, data string:string ≤4KB), and clear error/toast feedback so invalid sends are blocked client-side before hitting the API.

**Why this priority**: Direct "better NotificationComposer (preview, validation)" request; reduces failed sends and makes image support usable. Frontend-only enhancement over the 001 composer.

**Independent Test**: Can be fully tested in the browser without sending: type title/body → preview updates live; attach image via upload or URL → banner renders (broken URL shows fallback, not a crash); clear title or deselect all apps → Send disabled with highlighted reason.

**Acceptance Scenarios**:

1. **Given** the composer, **When** the admin types title/body, selects apps, or attaches an image, **Then** the preview pane updates in real time including image banner and fan-out count.
2. **Given** missing title, missing body, or zero selected apps, **When** the admin attempts Send, **Then** submission is blocked with field-level messages (not a generic failure).
3. **Given** an oversized/invalid data payload (non-string values, >4KB serialized), **When** entered, **Then** the composer shows a validation error before dispatch.
4. **Given** an image that fails to load in preview, **When** rendered, **Then** the UI shows a graceful fallback state and still allows replacing/removing the image.

---

### User Story 4 - Richer Delivery History and Logs (Priority: P2)

An admin reviewing history sees each send with title, image thumbnail, target apps, status (queued/completed/partial/failed), per-app success/failure counts, timestamps, sender identity, and expandable per-target error diagnostics — filterable by date/app/status with pagination — so any send is auditable without opening Firebase Console.

**Why this priority**: "Richer delivery history/logs" request + PRODUCT.md "if it went out, it is in history". Read-only enrichment of 001 history; no change to send immutability.

**Independent Test**: Can be fully tested by dispatching one notification to 2 apps (one succeeding, one failing, with image) and verifying the history list row plus detail drawer show image, both targets, correct status=partial, per-app counts, and the failing target's error detail.

**Acceptance Scenarios**:

1. **Given** completed/partial sends, **When** the admin opens history, **Then** rows show title, timestamp, sender, target app names, image indicator/thumbnail, status badge, and aggregate success/failure counts in chronological order with pagination.
2. **Given** a history row, **When** opened, **Then** the detail shows full payload (title/body/image/data), target list, and per-app delivery records (success count, failure count, error diagnostics, timestamp).
3. **Given** filters (date range, app, status), **When** applied, **Then** the list narrows correctly and empty results show an explicit empty state.
4. **Given** any sent record, **When** viewed, **Then** it is immutable (no edit/delete affordance; resend is via new send, out of scope here).

---

### Edge Cases

- **Oversized/wrong-type upload**: >1MB, non-PNG/JPG/WEBP MIME, or extension/MIME mismatch → 422 with constraint named; no partial object left in bucket.
- **S3/MinIO outage at upload time**: upload returns 5xx with retryable error shape `{ error: { code, message } }`; no notification row is created from a failed upload alone.
- **Stale image URL at send time**: URL stored as-is; send does not re-fetch or validate reachability beyond HTTPS shape (no HEAD request in Phase 2).
- **Duplicate device re-register**: same (app, token) → idempotent update of `last_seen`/metadata/platform, not a 409; response distinguishes created vs updated.
- **Inactive/nonexistent app on register or send**: 404 (unknown app) or 422 (inactive app as target); other valid targets in the same send still dispatch (partial semantics from 001 preserved).
- **Zero tokens for a target app**: delivery logs zero counts for that app without failing the whole send.
- **Invalid-token pruning (001 behavior)**: auto-remove/deactivate on unregistered/invalid FCM errors continues to apply; Phase 2 history surfaces pruned-token counts where already recorded (no new pruning logic).
- **Unbounded lists**: devices and history enforce `limit≤100` pagination; missing/invalid cursor returns 422, not a full-table dump.
- **Secrets leakage**: service-account JSON and full device tokens never appear in upload/history/device responses or logs; tokens masked (`****` + last 6).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST accept image uploads of type PNG/JPG/WEBP with size ≤1MB via an authenticated `POST /upload/image` (multipart) and return a public HTTPS URL; MUST reject other types/sizes with 422.
- **FR-002**: System MUST also accept a pasted image URL in the composer/send API only when it is a valid public HTTPS URL; MUST reject non-HTTPS/empty-invalid values with 422.
- **FR-003**: System MUST persist the resolved `image_url` on the notification record and MUST include it in the FCM multicast payload (`notification.imageUrl` + `android.notification.imageUrl` + APNS image fields) for every target app batch.
- **FR-004**: System MUST NOT store image base64 in the database; object bytes live only in the S3-compatible bucket.
- **FR-005**: System MUST require admin JWT for all device operations: register (`POST /devices/register`), list (`GET /devices`), and unsubscribe/delete (`DELETE /devices/:id`); unauthenticated calls MUST return 401.
- **FR-006**: System MUST enforce UNIQUE(app, token) on register with idempotent re-registration (refresh `last_seen`/metadata, return created-vs-updated distinction).
- **FR-007**: System MUST list devices filtered by `appId` (required) and `platform` (optional android|ios|web) with pagination (`limit≤100`, offset/cursor), masked tokens, and total counts; MUST support per-app counts for the Devices view.
- **FR-008**: System MUST delete/unsubscribe a device by ID and MUST exclude deleted tokens from all subsequent sends.
- **FR-009**: Composer UI MUST provide live preview (title, body, image banner with broken-image fallback, selected-app fan-out count) and MUST block Send until title + body + ≥1 active app are valid.
- **FR-010**: Composer UI MUST validate image input (upload constraints + HTTPS URL shape) and data payload (string:string, ≤4KB) inline with field-level errors, mirroring shared zod schemas.
- **FR-011**: History list MUST show per-send title, image indicator/thumbnail, target apps, status (queued/completed/partial/failed), aggregate success/failure counts, sender, and timestamps with pagination and filters (date, app, status).
- **FR-012**: History detail MUST show full payload, target list, and per-target delivery records (success count, failure count, error diagnostics, timestamp); records MUST remain immutable.
- **FR-013**: All new/changed error responses MUST use the standard shape `{ error: { code, message } }` with 422 + `{ issues }` on validation failures, per AGENTS.md.
- **FR-014**: Tests MUST mock `firebase-admin` (no real FCM) and MUST mock S3/MinIO client (no real bucket writes); new upload, FCM-image, device, and history-filter logic MUST have unit + integration coverage.
- **FR-015**: Implementation MUST follow existing layering (`routes → service → repository → db`), FSD on web, and shared zod schemas in `packages/shared` as the single validation source; MUST NOT re-scaffold auth/apps/queue.

### Key Entities

- **Uploaded Image**: A file object in the shared S3-compatible bucket. Attributes: storage key, public HTTPS URL, MIME (png/jpg/webp), byte size (≤1MB), uploader admin, uploaded-at. Referenced by `notifications.image_url`, never inlined.
- **Device** (extended from 001): Token scoped to one Firebase App. Attributes: app reference, token (stored full, exposed masked), platform, last-seen, metadata. Constraints: UNIQUE(app, token), paginated access, admin-only mutation.
- **Notification** (extended from 001): Adds first-class `image_url` (uploaded or pasted HTTPS) carried into every FCM payload and shown in composer preview + history. Otherwise unchanged (title/body/data/targets/status/creator).
- **Delivery Log** (enriched read view, 001 table): Per-target outcome with success/failure counts plus error diagnostics, surfaced in richer history list/detail with filters. No schema change required unless plan review proves otherwise.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admin can upload a valid image and receive a public HTTPS URL in under 5 seconds (local MinIO).
- **SC-002**: 100% of sends with an image produce FCM payloads containing the image in notification + Android + APNS fields (verified by mocked-send assertions).
- **SC-003**: Device register → list (filtered, paginated, masked) → unsubscribe round-trip succeeds with 100% token-exclusion on subsequent sends to that app.
- **SC-004**: 100% of unauthenticated device/upload calls are rejected (401) and 100% of invalid uploads/sends are rejected with actionable 422 messages.
- **SC-005**: ≥95% of sends leave a complete history row (payload + image + targets + per-app counts + errors) viewable with filters in ≤3 clicks.
- **SC-006**: Zero real FCM calls and zero real S3 writes occur in automated tests; zero plaintext credentials or full tokens appear in responses/logs.

## Assumptions

- 001 MVP (auth JWT, app registry with encrypted credentials, BullMQ fan-out, basic devices/history, FCM payload builder) is merged and treated as the baseline; no rework of those paths except wiring `imageUrl` through.
- Single shared `admin` role only; named operators / super-admin are out of scope.
- Shared S3-compatible bucket via `S3_ENDPOINT`/`S3_BUCKET`/`S3_ACCESS_KEY`/`S3_SECRET_KEY` (MinIO locally); bucket is pre-provisioned with public-read for uploaded keys.
- Max upload 1MB, MIME allowlist png/jpg/webp, per AGENTS.md §7; no server-side image resizing/transcoding in Phase 2.
- No public device self-registration, topics/segments, scheduling, templates, or analytics — deferred per PRODUCT.md.
- Resend/clone, dashboard widgets, and E2E Playwright flows are plan-stage decisions, not spec commitments.
