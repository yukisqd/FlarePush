# Research & Architectural Decisions: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)

## Overview & Scope
This document consolidates key architectural and technical decisions for Phase 0 and Phase 1 MVP of the Multi-App Firebase Push Notification Admin Panel based on `PRODUCT.md`, `AGENTS.md`, and the clarified specification `spec.md`.

---

## Decision 1: Monorepo Architecture & Workspace Boundaries

### Decision
Use a **Bun Workspaces** monorepo layout:
- `apps/api`: Backend application built on Elysia.js.
- `apps/web`: Frontend single-page/SSR admin portal built on Nuxt 4.5 and Nuxt UI.
- `packages/shared`: Shared TypeScript domain types, FCM payload builder, and Zod validation schemas.
- `drizzle/`: Database schema definitions, migration files, and database seed scripts.

### Rationale
- Shared Zod schemas provide a single source of truth for request/response validation and UI form validations without code duplication.
- Enforces strict import boundaries: `apps/web` and `apps/api` import from `packages/shared`, but never import directly from each other.
- Shared constants (FCM limits, token batch size of 500, status enums) are universally accessible across backend and frontend.

### Alternatives Considered
- *Polyrepo*: Rejected because shared types and validation schemas would require private npm packages or manual synchronization, increasing development friction.
- *Turborepo with npm/pnpm*: Rejected in favor of native Bun workspaces, matching the project runtime mandate and eliminating external orchestration overhead.

---

## Decision 2: Backend Architecture & Layering

### Decision
Enforce a strict 4-tier layered architecture in `apps/api`:
1. **Routes (`src/routes/`)**: Thin HTTP endpoints. Validate input with Zod schemas, extract authenticated context, invoke domain services, and return responses. No SQL queries or direct DB access.
2. **Services (`src/services/`)**: Core business logic and orchestration:
   - `auth.service.ts`: User verification, password hashing (`Bun.password`), JWT session token generation.
   - `crypto.service.ts`: AES-256-GCM encryption and decryption of service-account JSON credentials.
   - `firebase.service.ts`: In-memory caching and initialization of `firebase-admin` instances per app.
   - `notification.service.ts`: Composition, persistence of notifications and target mappings, enqueueing BullMQ jobs.
   - `device.service.ts`: Querying, registering, and pruning device tokens.
3. **Repositories (`src/repositories/`)**: Encapsulate all Drizzle ORM queries (`db.select()`, `db.insert()`, `db.update()`, `db.delete()`). No raw business logic.
4. **Queue Workers (`src/workers/`)**: Standalone BullMQ worker processors that execute fan-out delivery jobs asynchronously.

### Rationale
- Decouples HTTP delivery mechanisms from business rules, making domain services 100% unit-testable.
- Ensures DB interactions are strictly confined to repositories, preventing leaky abstractions and N+1 query patterns.

### Alternatives Considered
- *Active Record / inline DB calls in routes*: Rejected because it leads to bloated controllers and untestable business logic.

---

## Decision 3: Credential Storage & Encryption Architecture

### Decision
Store Firebase service account JSON credentials as AES-256-GCM encrypted strings in the PostgreSQL `firebase_apps` table.
- **Key Source**: 32-byte secret loaded from `ENCRYPTION_KEY` environment variable.
- **Payload Format**: Base64-encoded string formatted as `iv:tag:ciphertext`.
- **In-Memory Decryption**: Decrypted exclusively in-memory by `crypto.service.ts` when requested by `firebase.service.ts` to initialize an Admin SDK instance.
- **Safety**: Private keys and raw credentials are never returned in HTTP responses, never logged, and never sent to the browser.

### Rationale
- Protects Google Cloud Service Account private keys from unauthorized database access, backups, and log inspection.
- GCM mode provides authenticated encryption, guaranteeing ciphertext integrity.

### Alternatives Considered
- *Plaintext JSONB storage*: Rejected due to critical security risk of credential leakage.
- *External Secret Manager (Vault/GCP Secret Manager)*: Deferred for later enterprise phases to keep MVP local setup and testing lightweight and self-contained.

---

## Decision 4: Asynchronous Push Dispatch & Queueing Architecture

### Decision
Use **BullMQ** backed by **Redis 7+** for all notification fan-out dispatching:
1. When an operator triggers `POST /api/v1/notifications`, the API writes the `notifications` and `notification_targets` rows within a transaction, assigns `status = 'queued'`, and enqueues a job per targeted `firebase_app_id` to the BullMQ queue (`push-delivery-queue`).
2. The endpoint responds immediately (`202 Accepted` or `201 Created` with summary status) within <2 seconds.
3. The queue worker picks up the job per app:
   - Fetches registered tokens for `firebase_app_id`.
   - Chunks tokens into batches of maximum 500 tokens (FCM multicast quota).
   - Retrieves the cached `firebase-admin` instance for that app.
   - Calls `messaging.sendEachForMulticast()`.
   - Detects any tokens failing with `registration-token-not-registered` or `invalid-argument` and triggers immediate pruning in the device repository.
   - Writes delivery summary to `deliveries` table (success count, failure count, error details).
   - Updates overall notification status (`completed`, `partial`, or `failed`).

### Rationale
- Sending push notifications to hundreds or thousands of devices synchronously in an HTTP handler causes gateway timeouts, UI stalls, and connection pool exhaustion.
- BullMQ provides reliable execution, job retries for transient network issues, and backpressure control.

### Alternatives Considered
- *Synchronous multicast in route handler*: Rejected because it violates non-blocking response requirements (SC-002) and times out on multi-tenant fan-out.

---

## Decision 5: Frontend Architecture (Feature-Sliced Design)

### Decision
Structure `apps/web` adhering to strict Feature-Sliced Design (FSD) conventions:
- `pages/`: Thin route entry points declaring layout, page metadata, and auth middleware (`definePageMeta({ middleware: ['auth'] })`). Routes: `/login`, `/`, `/apps`, `/notifications/send`, `/notifications`, `/devices`.
- `src/widgets/`: Composite, stateful UI blocks (`AppSelector.vue`, `NotificationComposer.vue`, `DeviceTable.vue`, `HistoryTable.vue`).
- `src/features/`: User interaction slices (`features/auth/`, `features/manage-apps/`, `features/send-notification/`, `features/manage-devices/`).
- `src/entities/`: Domain models and atomic read-only UI components (`entities/app/`, `entities/notification/`, `entities/device/`).
- `src/shared/`: Reusable primitives, typed API client (`ofetch` instance configured with base URL and JWT auth headers), Nuxt UI component wrappers.

### Rationale
- Enforces clear unidirectional dependency flow: `pages` → `widgets` → `features` → `entities` → `shared`.
- Eliminates circular dependencies and keeps components focused and reusable.

### Alternatives Considered
- *Standard Nuxt flat components directory*: Rejected because it quickly leads to tight coupling, tangled imports, and poor scalability across multiple feature modules.

---

## Decision 6: Testing Strategy & Firebase Mocking

### Decision
- **Test Runner**: Native `bun:test`.
- **Firebase Mocking**: Fully mock `firebase-admin` in unit and integration tests. Real Firebase Cloud Messaging network calls are never made in automated test suites.
- **Integration Tests**: Test Elysia endpoints using `app.handle(new Request(...))` with a test PostgreSQL instance (or transactional test runner) and mocked Firebase Admin SDK.
- **Coverage Target**: Unit and integration test suites covering >80% of service logic (crypto, firebase, notification fan-out, token registration, and validation).

### Rationale
- Complies strictly with PRODUCT.md and AGENTS.md rules prohibiting live FCM traffic during testing.
- Enables deterministic, fast test runs without requiring external cloud credentials or network connectivity in CI.
