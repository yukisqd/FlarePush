# Tasks: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)

**Branch**: `001-multi-app-push-mvp` | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, monorepo structure, and shared dependencies

- [x] T001 Initialize root monorepo layout with Bun Workspaces in package.json
- [x] T002 [P] Initialize packages/shared package with TypeScript config in packages/shared/package.json
- [x] T003 [P] Configure root TypeScript configs and ESLint/Prettier configuration in tsconfig.json
- [x] T004 [P] Setup local Docker infrastructure for PostgreSQL 16 and Redis 7 in docker-compose.yml
- [x] T005 [P] Initialize Nuxt 4.5 web app with Nuxt UI and Tailwind in apps/web/package.json
- [x] T006 [P] Initialize Elysia.js API app with CORS, Swagger, and JWT plugins in apps/api/package.json

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database, queue, error handling, and authentication infrastructure

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T007 Setup Drizzle ORM configuration and database connection pool in apps/api/src/db/index.ts
- [x] T008 [P] Implement core shared Zod schemas in packages/shared/src/schemas/index.ts
- [x] T009 [P] Implement shared domain constants (FCM limits, status enums, 500 token batch size) in packages/shared/src/constants/index.ts
- [x] T010 [P] Create centralized error handler plugin returning standard error shape in apps/api/src/plugins/error-handler.ts
- [x] T011 [P] Create JWT authentication plugin and request context decorator in apps/api/src/plugins/auth.ts
- [x] T012 Setup BullMQ queue client and Redis connection factory in apps/api/src/workers/queue.ts
- [x] T013 [P] Create typed ofetch API client configured with runtimeConfig in apps/web/src/shared/api/client.ts
- [x] T014 [P] Setup database migration runner and seed script runner in drizzle/seed.ts

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Secure Administrator Authentication (Priority: P1) 🎯 MVP Shell

**Goal**: Operator authentication via email and password, secure JWT issuance, route guarding, and session logout.

**Independent Test**: Seed an admin user in the database, call `POST /api/v1/auth/login`, receive a valid JWT token, verify that accessing `GET /api/v1/auth/me` with Bearer auth returns user info, and verify unauthenticated requests are redirected or rejected with 401.

### Tests for User Story 1 ⚠️
- [x] T015 [P] [US1] Write unit tests for password hashing and verification in apps/api/src/services/auth.service.test.ts
- [x] T016 [P] [US1] Write integration tests for login, session validation, and logout in apps/api/src/routes/auth.test.ts

### Implementation for User Story 1
- [x] T017 [US1] Define Drizzle users table schema (id UUID PK, email VARCHAR(255) UNIQUE NOT NULL, password_hash TEXT NOT NULL, role VARCHAR(50) DEFAULT 'admin', timestamps) in drizzle/schema/users.ts
- [x] T018 [US1] Implement user repository for querying by email and ID in apps/api/src/repositories/user.repository.ts
- [x] T019 [US1] Implement AuthService handling login credential verification, password hashing with Bun.password, and JWT generation in apps/api/src/services/auth.service.ts
- [x] T020 [US1] Implement auth route handlers (POST /api/v1/auth/login, GET /api/v1/auth/me, POST /api/v1/auth/logout) in apps/api/src/routes/auth.ts
- [x] T021 [US1] Seed initial administrator account (admin@flarepush.internal) in drizzle/seed.ts
- [x] T022 [P] [US1] Create auth state composable/store handling JWT storage and user profile in apps/web/src/features/auth/useAuth.ts
- [x] T023 [P] [US1] Implement admin route protection middleware in apps/web/app/middleware/auth.ts
- [x] T024 [US1] Implement login page UI using Nuxt UI form and validation in apps/web/pages/login.vue
- [x] T025 [US1] Implement default dashboard layout with navigation header and logout action in apps/web/app/layouts/default.vue

**Checkpoint**: User Story 1 is functional: Admins can log in, view the dashboard layout, and log out.

---

## Phase 4: User Story 2 - Firebase App Registry & Credential Management (Priority: P1)

**Goal**: Register, list, edit, and deactivate Firebase projects with credentials encrypted at rest using AES-256-GCM.

**Independent Test**: Register 2 distinct Firebase projects using service-account JSON, verify records are encrypted in the database, verify API responses omit the private key, and toggle an app's active status.

### Tests for User Story 2 ⚠️
- [x] T026 [P] [US2] Write unit tests for AES-256-GCM encryption/decryption roundtrip in apps/api/src/services/crypto.service.test.ts
- [x] T027 [P] [US2] Write unit tests for service-account JSON structure validation in packages/shared/src/schemas/app.test.ts
- [x] T028 [P] [US2] Write integration tests for app CRUD routes in apps/api/src/routes/apps.test.ts

### Implementation for User Story 2
- [x] T029 [US2] Define Drizzle firebase_apps table schema (id UUID PK, name VARCHAR(255) NOT NULL, firebase_project_id VARCHAR(255) UNIQUE NOT NULL, credentials_encrypted TEXT NOT NULL, is_active BOOLEAN DEFAULT TRUE, timestamps) in drizzle/schema/firebase-apps.ts
- [x] T030 [US2] Implement CryptoService providing AES-256-GCM encryption and decryption (iv:tag:ciphertext base64) with ENCRYPTION_KEY in apps/api/src/services/crypto.service.ts
- [x] T031 [US2] Implement AppRepository for querying, inserting, updating, and deactivating apps in apps/api/src/repositories/app.repository.ts
- [x] T032 [US2] Implement FirebaseService caching initialized firebase-admin app instances (Map<string, admin.app.App>) with decrypted credentials in apps/api/src/services/firebase.service.ts
- [x] T033 [US2] Implement app routes (GET /api/v1/apps, POST /api/v1/apps, GET /api/v1/apps/:id, PATCH /api/v1/apps/:id) in apps/api/src/routes/apps.ts
- [x] T034 [P] [US2] Implement App API client functions in apps/web/src/entities/app/api.ts
- [x] T035 [P] [US2] Implement App card/row component in apps/web/src/entities/app/ui/AppCard.vue
- [x] T036 [US2] Implement Create/Edit App modal with service account JSON file/text upload in apps/web/src/features/manage-apps/ui/AppModal.vue
- [x] T037 [US2] Implement Apps management page listing registered projects and active state toggles in apps/web/pages/apps.vue

**Checkpoint**: User Stories 1 AND 2 are complete: Admins can securely register and manage multiple Firebase projects.

---

## Phase 5: User Story 5 - Basic Device Token Management per App (Priority: P2)

**Goal**: Store, list, and delete device tokens per Firebase app with masked token display for delivery verification.

**Independent Test**: Register device tokens under an app, verify UNIQUE(firebase_app_id, token) constraint, view paginated devices with masked tokens, and delete a token.

### Tests for User Story 5 ⚠️
- [x] T038 [P] [US5] Write unit and integration tests for device token registration and pagination in apps/api/src/routes/devices.test.ts

### Implementation for User Story 5
- [x] T039 [US5] Define Drizzle devices table schema (id UUID PK, firebase_app_id UUID FK, token TEXT NOT NULL, platform VARCHAR(50) NOT NULL, last_seen TIMESTAMPTZ DEFAULT NOW(), metadata JSONB DEFAULT '{}', timestamps; UNIQUE(firebase_app_id, token)) in drizzle/schema/devices.ts
- [x] T040 [US5] Implement DeviceRepository for querying paginated tokens by app, upserting tokens, deleting tokens, and batch-pruning stale tokens in apps/api/src/repositories/device.repository.ts
- [x] T041 [US5] Implement DeviceService handling token validation, platform checks, and pruning in apps/api/src/services/device.service.ts
- [x] T042 [US5] Implement device routes (GET /api/v1/devices, POST /api/v1/devices, DELETE /api/v1/devices/:id) in apps/api/src/routes/devices.ts
- [x] T043 [P] [US5] Implement Device API client functions and token masking utility in apps/web/src/entities/device/api.ts
- [x] T044 [US5] Implement Device Table widget with app filter and pagination in apps/web/src/widgets/DeviceTable.vue
- [x] T045 [US5] Implement Devices management page in apps/web/pages/devices.vue

**Checkpoint**: Device management is functional, establishing target token audiences for subsequent push testing.

---

## Phase 6: User Story 3 - Multi-App Notification Composition & Fan-Out Dispatch (Priority: P1)

**Goal**: Compose push notifications, target 1..N apps, queue delivery via BullMQ, batch tokens in <=500 chunks, and prune invalid tokens.

**Independent Test**: Select 2 registered apps with device tokens, submit a notification with title/body/data, verify immediate non-blocking 202 response, verify BullMQ worker triggers multicast send per app with mocked Firebase, and verify delivery log is created.

### Tests for User Story 3 ⚠️
- [x] T046 [P] [US3] Write unit tests for FCM payload builder utility in packages/shared/src/payload/builder.test.ts
- [x] T047 [P] [US3] Write unit tests for BullMQ push worker chunking and stale token pruning logic in apps/api/src/workers/push-worker.test.ts
- [x] T048 [P] [US3] Write integration test for dispatching notification to multiple apps in apps/api/src/routes/notifications.test.ts

### Implementation for User Story 3
- [x] T049 [US3] Define Drizzle schemas for notifications (id UUID PK, title VARCHAR(255) NOT NULL, body TEXT NOT NULL, image_url TEXT NULLABLE, data JSONB DEFAULT '{}', status VARCHAR(50) DEFAULT 'queued', created_by UUID FK, timestamps) and notification_targets in drizzle/schema/notifications.ts
- [x] T050 [US3] Define Drizzle deliveries table schema (id UUID PK, notification_id UUID FK, firebase_app_id UUID FK, success_count INT DEFAULT 0, failure_count INT DEFAULT 0, error JSONB NULLABLE, timestamps) in drizzle/schema/deliveries.ts
- [x] T051 [US3] Implement NotificationRepository for creating notification records, linking target apps, and updating status in apps/api/src/repositories/notification.repository.ts
- [x] T052 [US3] Implement FCM message payload builder function in packages/shared/src/payload/builder.ts
- [x] T053 [US3] Implement NotificationService for validating targets, inserting records, and enqueueing BullMQ jobs per app in apps/api/src/services/notification.service.ts
- [x] T054 [US3] Implement BullMQ push worker processing jobs: batches tokens <= 500, calls sendEachForMulticast, auto-prunes invalid tokens, and records delivery stats in apps/api/src/workers/push-worker.ts
- [x] T055 [US3] Implement notification creation endpoint (POST /api/v1/notifications) returning 202 Accepted in apps/api/src/routes/notifications.ts
- [x] T056 [P] [US3] Implement App multi-select widget with active-state badges in apps/web/src/widgets/AppSelector.vue
- [x] T057 [US3] Implement Notification Composer widget with title, body, key-value data fields, and target selection in apps/web/src/widgets/NotificationComposer.vue
- [x] T058 [US3] Implement Send Notification page in apps/web/pages/notifications/send.vue

**Checkpoint**: Core push sending workflow complete: Single notification can fan-out to 1..N Firebase projects asynchronously.

---

## Phase 7: User Story 4 - Audit Trail & Delivery History (Priority: P2)

**Goal**: View chronological history of sent notifications, inspect targeted apps, and view per-app delivery stats (success/fail counts, errors).

**Independent Test**: Dispatch a notification, open `/notifications`, verify the send row appears with status and app targets, click to inspect per-app delivery counts and diagnostics.

### Tests for User Story 4 ⚠️
- [x] T059 [P] [US4] Write integration tests for notification history and detail routes in apps/api/src/routes/history.test.ts

### Implementation for User Story 4
- [x] T060 [US4] Implement repository query for paginated notification history with target app aggregations in apps/api/src/repositories/delivery.repository.ts
- [x] T061 [US4] Implement routes for listing history (GET /api/v1/notifications) and viewing detail (GET /api/v1/notifications/:id) in apps/api/src/routes/notifications.ts
- [x] T062 [P] [US4] Implement notification entity API client in apps/web/src/entities/notification/api.ts
- [x] T063 [US4] Implement History Table widget with status badges and detail slideover in apps/web/src/widgets/HistoryTable.vue
- [x] T064 [US4] Implement Notification History page in apps/web/pages/notifications/index.vue
- [x] T065 [US4] Implement dashboard index page showing system summary counts and recent send activity in apps/web/pages/index.vue

**Checkpoint**: All user stories complete: Admin can authenticate, register apps, add device tokens, compose and fan-out notifications, and review history.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Verification, security audits, and typechecking

- [ ] T066 Validate complete end-to-end flow per scenarios in specs/001-multi-app-push-mvp/quickstart.md
- [ ] T067 [P] Run full test suite (bun test) ensuring mock Firebase coverage across all services in apps/api
- [ ] T068 [P] Run TypeScript typecheck across all workspaces (bun run typecheck) and resolve any type lints
- [ ] T069 Review credential handling and logging to ensure zero secret exposure in apps/api/src/services/firebase.service.ts

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) - blocks all user stories
- **US1: Auth (Phase 3)**: Depends on Phase 2 - provides auth gate for admin routes
- **US2: App Registry (Phase 4)**: Depends on Phase 2 & US1 - provides app instances for targeting
- **US5: Device Tokens (Phase 5)**: Depends on Phase 4 - provides recipient tokens per app
- **US3: Compose & Send (Phase 6)**: Depends on Phase 4 & Phase 5 - dispatches messages to apps & tokens
- **US4: History & Audit (Phase 7)**: Depends on Phase 6 - renders delivery results
- **Polish (Phase 8)**: Depends on completion of all user stories

### Parallel Opportunities
- Setup tasks T002, T003, T004, T005, T006 can run concurrently.
- Foundational tasks T008, T009, T010, T011, T013, T014 can run concurrently.
- All test tasks marked `[P]` can be drafted alongside or prior to implementation.
- Frontend widgets and backend repository/service tasks can be developed concurrently across separated workspaces.

---

## Implementation Strategy (MVP First)

1. Complete **Phase 1 (Setup)** + **Phase 2 (Foundational)**.
2. Complete **Phase 3 (User Story 1 - Auth)** → verify login, JWT, and route protection.
3. Complete **Phase 4 (User Story 2 - Apps)** → verify multi-app registration and encryption.
4. Complete **Phase 5 (User Story 5 - Devices)** → verify device token association per app.
5. Complete **Phase 6 (User Story 3 - Send)** → verify asynchronous BullMQ fan-out and delivery to mocked Firebase.
6. Complete **Phase 7 (User Story 4 - History)** → verify audit trail and per-app delivery stats.
7. Run **Phase 8 (Polish)** → quickstart verification, `bun test`, `bun run typecheck`, and zero-secrets audit.
