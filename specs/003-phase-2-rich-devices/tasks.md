# Tasks: Phase 2 Rich + Devices

**Branch**: `003-phase-2-rich-devices` | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

**Prerequisites**: 001 MVP merged (auth, apps, BullMQ fan-out, payload builder, basic devices/history). Tests explicitly required by spec FR-014 — written first, must FAIL before implementation.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: New dependency and environment for S3-compatible uploads.

- [ ] T001 Add `@aws-sdk/client-s3` (v3, ESM) to `apps/api/package.json` and run `bun install` (Bun + ESM check per AGENTS.md)
- [ ] T002 [P] Document `S3_REGION` (default `us-east-1`) and optional `S3_PUBLIC_BASE_URL` in `.env.example`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared validation source all stories depend on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T003 Merge `contracts/shared-schemas.delta.ts` into `packages/shared/src/schemas/index.ts` (`ImageUrlSchema` localhost-HTTPS refine applied to `CreateNotificationRequestSchema.imageUrl`, `UploadImageResponseSchema`, `ListDevicesQuerySchema`, `ListNotificationsQuerySchema`) and image constants (`IMAGE_ALLOWED_MIME`, `IMAGE_MAX_BYTES`, `IMAGE_EXT_BY_MIME`) into `packages/shared/src/constants/index.ts`
- [ ] T004 [P] Unit tests for `ImageUrlSchema` (https ok / localhost-http ok / lan-http rejected / ftp rejected) and list-query schemas (limit>100 rejected) in `packages/shared/src/schemas/image.test.ts`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Upload Image and Send with Rich Push (Priority: P1)

**Goal**: Admin uploads PNG/JPG/WEBP ≤1MB via `POST /upload/image`, gets a public URL, and sends carry it into FCM `notification` + `android` + `apns` payload fields.

**Independent Test**: Upload valid PNG (mocked S3) → public URL → send to 1 app → mocked messaging payload contains image in all three field groups; history row stores URL.

### Tests for User Story 1 ⚠️ (write first, FAIL before impl)

- [ ] T005 [P] [US1] Unit tests for key scheme/URL/MIME/size validation with injected mock S3 client in `apps/api/src/services/upload.service.test.ts`
- [ ] T006 [P] [US1] Integration tests for upload route (401 no token, 422 wrong MIME/oversize, 201 mocked store) in `apps/api/src/routes/upload.test.ts`
- [ ] T007 [P] [US1] Send-with-image test asserting worker multicast payload carries image in `notification` + `android` + `apns` (mocked `getMessagingClient`) in `apps/api/src/workers/push-worker.test.ts`, plus HTTPS-rule rejection (non-https URL → 422) in `apps/api/src/routes/notifications.test.ts`

### Implementation for User Story 1

- [ ] T008 [US1] Implement `UploadService` (constructor-injected S3 client, `notifications/<uuid>.<ext>` keys, public URL via `S3_PUBLIC_BASE_URL || S3_ENDPOINT`) in `apps/api/src/services/upload.service.ts` (depends on T003)
- [ ] T009 [US1] Implement `POST /api/v1/upload/image` (admin JWT, multipart `file`, 422 `{ issues }` / 5xx `UPLOAD_FAILED`, no notification row on failure) in `apps/api/src/routes/upload.ts` and register in `apps/api/src/index.ts` (depends on T008)

**Checkpoint**: US1 functional — upload → URL → image-bearing FCM payload via existing builder/worker (no payload shape change).

---

## Phase 4: User Story 2 - Admin Device Register / List / Unsubscribe (Priority: P1)

**Goal**: Admin-JWT-only device ops with masked tokens, idempotent register, `counts{total,android,ios,web}`, paginated filtered list, hard delete excluding future sends.

**Independent Test**: Register (201 new / 200 re-register) → list filtered+paginated with counts → delete → subsequent send excludes token; all three ops 401 without token.

### Tests for User Story 2 ⚠️

- [ ] T010 [P] [US2] Auth lock-in tests (register/list/delete → 401 unauthenticated) and `counts` shape assertions in `apps/api/src/routes/devices.test.ts`

### Implementation for User Story 2

- [ ] T011 [US2] Add `GROUP BY platform` counts query scoped to `appId` in `apps/api/src/repositories/device.repository.ts`
- [ ] T012 [US2] Pass `counts` through `DeviceService.listDevices` and `GET /devices` response; remove `POST /devices` 307 redirect alias in `apps/api/src/routes/devices.ts` (depends on T011)
- [ ] T013 [P] [US2] Surface `counts` (per-platform badges + total) in `apps/web/src/widgets/DeviceTable.vue` and filter wiring in `apps/web/app/pages/devices.vue`

**Checkpoint**: US1 AND US2 complete — image sends have a verifiable, manageable audience.

---

## Phase 5: User Story 3 - Better NotificationComposer (Priority: P2)

**Goal**: Upload-vs-URL image input, live phone-style preview with broken-image fallback, inline validation mirroring shared schemas, Send blocked until valid. (No web test harness in repo — verified via quickstart scenario C + typecheck/lint.)

### Implementation for User Story 3

- [ ] T014 [US3] Create `features/upload-image/api.ts` (multipart `ofetch` POST with Bearer, `runtimeConfig.apiBase`) and `useImageUpload.ts` (pre-check size/type, progress/error states) in `apps/web/src/features/upload-image/`
- [ ] T015 [US3] Upgrade `apps/web/src/widgets/NotificationComposer.vue`: file-vs-URL toggle with `UFileUpload`, preview banner with `@error` fallback + replace/remove, data-size guard (encoded ≤4KB), field-level errors, Send disabled until title+body+≥1 app valid (depends on T014)
- [ ] T016 [P] [US3] Wire composer upload state through `apps/web/app/pages/notifications/send.vue` (success/error/toast paths unchanged)

**Checkpoint**: Composer usable for image sends without API round-trips for validation.

---

## Phase 6: User Story 4 - Richer Delivery History and Logs (Priority: P2)

**Goal**: Filterable (status/app/date) paginated history with image thumbnails, sender attribution, aggregate counts; immutable detail with per-target diagnostics.

**Independent Test**: Send to 2 apps (1 fail) with image → list row shows thumbnail + `partial` + counts → filters narrow correctly → detail shows full payload + per-app errors, no edit affordance.

### Tests for User Story 4 ⚠️

- [ ] T017 [P] [US4] Filter tests (`status`/`appId`/`from`/`to`, invalid combo → empty, not dump) + `sender` + `imageUrl` assertions in `apps/api/src/routes/history.test.ts`

### Implementation for User Story 4

- [ ] T018 [US4] Extend `NotificationRepository.findAll` with filter param and `findById` with `sender{ id, email }` join in `apps/api/src/repositories/notification.repository.ts`
- [ ] T019 [US4] Parse/validate history query via `ListNotificationsQuerySchema` and expose `sender` in `apps/api/src/routes/notifications.ts` (+ `notification.service.ts` passthrough) (depends on T018)
- [ ] T020 [US4] Add filter indexes ONLY if measured >200ms (`notifications(status, created_at)`, `notification_targets(firebase_app_id)`) via `drizzle-kit generate` + migrate — never hand-edit SQL (conditional on measurement)
- [ ] T021 [P] [US4] History UI: thumbnail + filter bar (status/app/date) + pagination + empty states in `apps/web/src/widgets/HistoryTable.vue` and `apps/web/app/pages/notifications/index.vue`; thumbnail render in `apps/web/src/widgets/NotificationDetailModal.vue`

**Checkpoint**: All user stories complete — any send is auditable in ≤3 clicks.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: End-to-end verification, gates, leakage audit.

- [ ] T022 Run full `quickstart.md` scenarios A–C (upload/send, devices round-trip, history filters) against local MinIO
- [ ] T023 [P] Run `bun test` (zero real FCM/S3), `bun run typecheck`, `bun run lint` and resolve failures
- [ ] T024 Audit responses/logs for secrets: grep for `private_key`, full tokens, `credentials_encrypted` in API outputs and browser network payloads; confirm no base64 image in DB

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately (T002 parallel with T001).
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories (T004 parallel with T003).
- **US1 image (Phase 3)**: Depends on Phase 2 only.
- **US2 devices (Phase 4)**: Depends on Phase 2 only — parallelizable with US1 (different files).
- **US3 composer (Phase 5)**: Depends on Phase 2 + US1 upload endpoint contract (T014 needs `POST /upload/image` shape; UI work can start against the contract in parallel).
- **US4 history (Phase 6)**: Depends on Phase 2 only — parallelizable with US1/US2; benefits from US1 image data for thumbnail verification.
- **Polish (Phase 7)**: Depends on all stories.

### Within Each User Story

- Tests MUST be written and FAIL before implementation (backend stories).
- Shared schemas → service → repository → route; route registration last.
- Frontend: feature slice → widget → page wiring.

### Parallel Opportunities

- T001/T002, T003/T004, T005/T006/T007, T011 can start as soon as their phase deps are met.
- US1 (T005–T009), US2 (T010–T013), US4-backend (T017–T020) touch disjoint files — parallelizable across developers.
- All `[P]` frontend tasks parallel with backend once contracts are frozen.

---

## Implementation Strategy (Image-First)

1. Phase 1 + 2 → shared image/query schemas frozen.
2. US1 → upload + send-with-image proven with mocked S3/FCM.
3. US2 → device audience manageable (parallel with US1 if staffed).
4. US3 → composer makes US1 usable by operators.
5. US4 → history proves US1/US2 auditable.
6. Polish → quickstart, gates, leakage audit.
