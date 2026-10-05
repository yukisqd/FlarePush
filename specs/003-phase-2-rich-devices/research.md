# Research & Architectural Decisions: Phase 2 Rich + Devices

**Branch**: `003-phase-2-rich-devices` | **Date**: 2026-10-05 | **Spec**: [spec.md](./spec.md)

All decisions build on `001-multi-app-push-mvp` (auth JWT, app registry, BullMQ fan-out, FCM payload builder, basic devices/history). Nothing below re-scaffolds those paths.

---

## Decision 1: S3 client library and upload flow

### Decision
- New dep `@aws-sdk/client-s3` (v3, ESM-native, Bun-compatible) in `apps/api`. Rejected `minio` JS client (CommonJS-leaning, extra abstraction over the same S3 API).
- New `apps/api/src/services/upload.service.ts` with constructor-injected S3 client (`new UploadService(s3Client?)`, default client built from env). Tests inject a mock recording `PutObjectCommand` inputs — zero real bucket writes.
- Key scheme: `notifications/<uuid>.<ext>` (ext from validated MIME, not client filename). `PutObject` with `ContentType`, `ACL`/bucket-policy public-read (MinIO local bucket pre-provisioned public; prod bucket policy covers it — no presigned URLs, FCM needs a stable public URL).
- Public URL: `${S3_PUBLIC_BASE_URL || S3_ENDPOINT}/${S3_BUCKET}/${key}`. New optional env `S3_PUBLIC_BASE_URL` so prod can serve `https://cdn/...` while MinIO stays `http://localhost:9000` locally.
- Route `POST /api/v1/upload/image` (admin JWT, multipart `file` field): Elysia parses multipart into a Bun `File`; handler passes it to the service, which enforces MIME allowlist (`image/png`, `image/jpeg`, `image/webp`) by sniffing `file.type` + extension cross-check, and size ≤1MB (`file.size`). Violations → 422 `{ error, issues }`; S3 outage → 5xx `{ error: { code: 'UPLOAD_FAILED' } }`, no notification row created.

### Rationale
- AWS SDK v3 is the only S3 path satisfying AGENTS.md "Bun + ESM support check" without a wrapper; MinIO speaks S3, so one client covers local + prod.
- Injectable client keeps `bun:test` hermetic per FR-014 and matches existing service-constructor DI style (`NotificationService(repo, queue)`).
- Deterministic key scheme avoids filename-injection and collision issues; ext-from-MIME prevents `.exe`-masquerading uploads.

### Alternatives Considered
- *Presigned PUT + direct browser upload*: rejected — adds two round-trips and browser-side S3 CORS policy for no Phase 2 benefit; server-side upload keeps auth simple (admin JWT on one endpoint).
- *Base64 in DB*: rejected by AGENTS.md ("No base64 in DB") and spec FR-004.

---

## Decision 2: Image URL validation (localhost exception)

### Decision
- Shared zod refinement for `imageUrl`: accept `https://*` always; accept `http://*` **only** for `localhost`/`127.0.0.1` (dev MinIO); reject bare `http://` otherwise with message "Image URL must be public HTTPS (http allowed only for localhost dev)". Applies to `CreateNotificationRequestSchema.imageUrl` and upload-response consumers.
- Send path does NOT HEAD-fetch the URL (spec edge case: stored as-is).

### Rationale
- Current schema (`z.string().url()`) accepts any scheme and would let `ftp://` or private-`http://` through to FCM, which silently drops the image. Strict-HTTPS-only would break local MinIO (`http://localhost:9000`) dev flows, so the localhost carve-out is required for quickstart verification.

---

## Decision 3: FCM payload — no shape change

### Decision
- `packages/shared/src/payload/builder.ts` already emits `notification.imageUrl` + `android.notification.imageUrl` + `apns.{fcmOptions,fcm_options,payload}` + `webpush.notification.image` (verified by reading `builder.ts:83-116`). Phase 2 makes **no payload shape change**; the worker already forwards `payload.imageUrl` (`push-worker.ts:71-77`, `notification.service.ts:72-87`).
- Work item is wiring + coverage: upload URL → composer → `POST /notifications` → BullMQ job → multicast payload, asserted by a new send-with-image integration test (mocked messaging captures payload, asserts image fields).

### Rationale
- Avoids a risky cross-platform payload rewrite; the gap is end-to-end coverage, not builder logic.

---

## Decision 4: Devices — harden, don't rebuild

### Decision
- Auth: already enforced globally (`plugins/auth.ts` `onBeforeHandle` → 401 for all `/api/v1` except login/health; `devices.test.ts` proves GET 401). Phase 2 adds explicit 401 integration tests for `POST /devices/register` and `DELETE /devices/:id` to lock FR-005, and removes the `POST /devices → 307 redirect` alias (dead surface, redirect leaks outside versioned semantics; clients use `/register`).
- Counts: extend `GET /devices` response with `counts: { total, android, ios, web }` via one `GROUP BY platform` query in `DeviceRepository` — no new endpoint, no schema change. (Per-app totals for the Devices view filter come from the same call per selected app.)
- Register idempotency, masking (`****`+last6), UNIQUE(app,token), pagination `limit≤100`: already implemented (`device.repository.ts`, `device.service.ts`); covered by existing tests, extended with a counts assertion.

### Alternatives Considered
- *New `GET /devices/summary` endpoint*: rejected — doubles query paths for data one aggregate query provides; YAGNI.

---

## Decision 5: History filters and sender attribution

### Decision
- Extend `GET /api/v1/notifications` query with `status` (enum), `appId` (uuid → join `notification_targets`), `from`/`to` (ISO datetime on `notifications.created_at`), keeping `limit≤100/offset`. Repository `findAll` gains a filter param; `findById`/detail gains `sender: { id, email }` via join to `users` (no new table; `created_by` FK already exists).
- Optional index migration (`notifications(status, created_at DESC)`, `notification_targets(firebase_app_id)`) via `drizzle-kit generate` — documented in data-model.md; justified only if filter queries exceed 200ms with seed volumes (measure first, add if needed; migration is additive, never hand-edited SQL).

### Rationale
- Filters are pure query extensions on existing tables — matches "enriched read view, no schema change" from the spec and keeps the immutable-send guarantee untouched.

---

## Decision 6: Frontend deltas (FSD)

### Decision
- `features/upload-image/`: new `api.ts` (multipart `ofetch` POST to `runtimeConfig.apiBase + /api/v1/upload/image` with Bearer) + `useImageUpload.ts` composable (file picker state, size/type pre-check mirroring shared constants, progress/error states). Only Nuxt UI `UFileUpload` for input, no raw file inputs.
- `widgets/NotificationComposer.vue`: add upload tab (file vs URL toggle), live preview banner with `@error` → graceful fallback block + replace/remove actions, client-side data-size guard (`new TextEncoder().encode(JSON.stringify(record)).length ≤ 4096`), Send disabled until title+body+≥1 app valid. No business logic beyond form state — validation strings come from `packages/shared`.
- `widgets/HistoryTable.vue` + `pages/notifications/index.vue`: image thumbnail cell, filter bar (status `USelect`, app `USelectMenu`, date range inputs), pagination, empty states. `NotificationDetailModal.vue`: render image thumbnail (not just link).
- `pages/devices.vue` + `DeviceTable.vue`: surface `counts` (per-platform badges + total), keep masked tokens.

### Rationale
- Follows existing FSD slices (`features/send-notification`, `entities/notification/api.ts` patterns); unidirectional `pages → widgets → features → entities → shared` preserved.

---

## Decision 7: Testing strategy (mock S3 + FCM)

### Decision
- `bun:test` throughout. New: `upload.service.test.ts` (MIME/size/key/URL unit tests with mock S3 client), `routes/upload.test.ts` (401/422/201 via `app.handle`, mocked service client), device 401 additions, history-filter integration tests, send-with-image test asserting worker payload image fields with mocked `getMessagingClient` (existing `PushWorkerProcessor` DI seam) — no real FCM, no real S3.
- Coverage gate: services >80% (AGENTS.md); `bun test && bun run typecheck && bun run lint` in CI unchanged.

### Open items (deferred, not blockers)
- Bucket CORS/public-read provisioning script for fresh MinIO (`mc mirror`/policy) → quickstart documents manual `mc` one-liner; automation deferred to Phase 4.
- E2E Playwright image-send flow → noted in quickstart as manual scenario; automated E2E deferred (no existing Playwright harness in repo).
