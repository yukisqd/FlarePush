Project Plan: Multi-App Firebase Push Notification Admin Panel

This is a full-stack admin panel for managing and sending FCM push notifications across a variable number of Firebase projects/apps. It supports selecting target apps per send, rich notifications (including images), optional device/token management, history, and extensibility for scheduling/templates/analytics.

We are in the planning phase. The plan follows Feature-Sliced Design (FSD) on the frontend, clean layered architecture + domain services on the backend, TypeScript everywhere, Drizzle for type-safe DB access, comprehensive testing, and production best practices (security, validation, observability, encryption of secrets).

1. Goals &amp; Scope
Core (MVP):

Multi-tenant Firebase projects: CRUD for apps/projects (name, Firebase project ID, encrypted service-account JSON, optional default image/settings).
Send notifications: compose title/body/data payload + image (URL or uploaded), select one or more apps, send immediately (or queued).
Image support: upload (to object storage) or paste URL; include in FCM notification.image.
Device management (optional but planned): store/register FCM tokens per app, list/filter/unsubscribe, basic stats.
Auth for admins, notification history/logs, basic targeting (all tokens of selected apps, or topics later).
Additional/Extensible:

Templates, scheduling (via Redis/queue), topics/segments, delivery stats (where FCM provides them), audit logs, roles.
Out of scope for v1: End-user mobile/web SDKs (tokens can be registered via a simple public API later), complex analytics, A/B testing.

Non-functional: Type-safe, validated, tested, secure (credentials never in plaintext), scalable sending (queue for large token lists), FSD + best practices.

2. High-Level Architecture
Frontend: Nuxt 4.5 (SPA or hybrid) + Nuxt UI + Tailwind. FSD layers. Calls backend API.
Backend: Bun + Elysia.js (REST or tRPC-style, typed). Domain services, Drizzle, Redis (optional queue/cache).
DB: PostgreSQL (Drizzle schema + migrations).
Firebase: Multiple Admin SDK instances (one per stored project). Credentials decrypted at runtime only.
Storage: Object storage (S3-compatible or Firebase Storage per-project; start with a shared bucket + signed URLs) for notification images.
Queue (recommended): Redis + BullMQ (or similar) for async/batched sends, retries, rate limits.
Auth: JWT (or session) with refresh; later Better Auth / Lucia if needed. Admin-only.
Monorepo (recommended): apps/web (Nuxt), apps/api (Elysia), packages/shared (types, Zod schemas, utils). Bun workspaces or Turborepo.
Sending flow: Admin selects apps → backend loads/decrypts credentials → initializes Firebase apps (cached) → builds FCM message (with image) → enqueues jobs (per-app or batched tokens) → workers send via Admin SDK (multicast or topics) → log results.
3. Database Schema (Drizzle, high-level)
Use UUIDs, timestamps, soft deletes where useful. Encrypt credentials (AES-256-GCM or similar, key from env).

users: id, email, password_hash (or oauth), role, created_at.
firebase_apps: id, name, firebase_project_id, credentials (encrypted jsonb/text), is_active, created_at, updated_at.
devices: id, firebase_app_id (FK), token (unique per app), platform (android/ios/web), user_id (optional), last_seen, metadata jsonb, created_at.
notifications: id, title, body, image_url, data jsonb, created_by, status (draft/sent/failed), created_at.
notification_targets: notification_id, firebase_app_id (many-to-many).
notification_logs / deliveries: per-app or per-token results, error, fcm_message_id, timestamp.
Optional: topics, templates, scheduled_jobs.
Indexes on tokens, app_id, status, created_at. Use Drizzle relations + Zod for validation.

Redis: job queues, rate limiting, optional cache of Firebase app instances or device counts.

4. Backend Structure &amp; API (Elysia + Bun)
Layered: routes → controllers/handlers → services (Firebase, Notification, Device, Auth) → repositories (Drizzle) → utils.

Key services:

FirebaseService: load/decrypt credentials, init/cache Admin apps, send (multicast, topic, or token list), handle errors.
NotificationService: compose payload (FCM v1 format, image, data), validate, enqueue, log.
DeviceService: register/unregister, list with pagination/filters, stats.
Image upload: signed URL or direct (validate type/size).
Encryption helper for credentials.
Example endpoints (prefix /api/v1, JWT protected except health/register-token if public):

Auth: POST /auth/login, /refresh, /logout.
Apps: CRUD /apps, GET /apps/:id/stats.
Notifications: POST /notifications (create + send or draft), GET /notifications (history, filters), GET /:id.
Devices: GET /devices?appId=&amp;platform=, POST /devices/register (token), DELETE /devices/:token.
Upload: POST /upload/image → URL.
Health, metrics.
Elysia plugins: CORS, JWT, rate-limit, swagger, error handler, request logging. Validation with TypeBox/Zod. Use Bun's native fetch/crypto where possible.

Sending: Prefer topics for scale; otherwise batch tokens (FCM multicast limit ~500). Queue large jobs. Respect FCM quotas.

5. Frontend Structure (Nuxt 4.5 + FSD)  
Adapt FSD to Nuxt (pages/ for routing, src/ or root layers):  
app/          # providers, layout, i18n, error handling, nuxt plugins  
pages/        # routes (index, apps, notifications/send, devices, history)  
widgets/      # composite UI (AppSelector, NotificationComposer, DeviceTable)  
features/     # send-notification, manage-apps, upload-image, auth  
entities/     # app, notification, device (models, api, ui pieces)  
shared/       # ui (Nuxt UI wrappers), api client, lib (firebase types, utils), config  
Nuxt UI + Tailwind for all components (forms, tables, modals, toasts, file upload).  
Pinia or Nuxt composables for state (selected apps, composer).  
Typed API client (ofetch + shared Zod schemas).  
Image preview in composer.  
App multi-select when sending.  
Tables with pagination/filters (devices, history).  
Dark mode, responsive admin layout.  
Nuxt config: modules (ui, tailwind, perhaps pinia), runtimeConfig for API URL, SSR off or hybrid as needed.

6. Testing Strategy (mandatory)
Unit: Vitest/Bun test — services, mappers, encryption, payload builders, validators. High coverage on Firebase/Notification/Device logic.
Integration: API tests (Elysia test utils or supertest-like) with test DB (Docker Postgres), mocked Firebase Admin, Redis.
E2E: Playwright — login, CRUD apps, compose+send (mocked FCM), image upload, device list.
Contract: Shared Zod schemas between FE/BE.
Coverage gates in CI. Test data factories. No real FCM in tests (mock Admin SDK).
Lint (ESLint + Prettier), typecheck, Drizzle schema tests.
7. Security, Best Practices &amp; Ops
Secrets: Credentials encrypted at rest; decrypt only in memory. Env for encryption key, JWT secret, DB, Redis, storage.
AuthZ: Admin-only. Later RBAC.
Validation everywhere (Zod/TypeBox). Sanitize payloads.
HTTPS, CORS, rate limits, helmet-like headers.
Logging (structured, Pino or similar), error tracking (Sentry).
No plaintext tokens/credentials in logs.
Image: size/type limits, virus scan later, signed URLs.
FSD + clean architecture, no god services.
Git: conventional commits, PRs, CODEOWNERS.
CI (GitHub Actions): lint, typecheck, test, build, migrate (Drizzle).
Docker Compose for local (Postgres, Redis, MinIO for storage).
Migrations: Drizzle Kit. Seed for demo apps.
Observability: health checks, basic metrics.
Firebase: document how to create projects, enable FCM, generate service accounts, add SHA/package names.
Redis usage: queues (primary), optional cache, sessions if not JWT-only.
8. Phased Delivery
Phase 0 — Setup (1 sprint): Monorepo, Bun/Elysia + Nuxt 4.5 skeleton, Drizzle + Postgres, Redis, auth stub, CI, Docker, FSD folders, lint/test harness.

Phase 1 — Core (MVP): Apps CRUD (encrypted creds), auth, basic send (title/body, select apps, no image yet), history. Firebase integration + tests.

Phase 2 — Rich + Devices: Image upload + FCM image, device register/list/unsubscribe, better composer, logs.

Phase 3 — Polish &amp; Scale: Queue for sending, templates, scheduling, topics, stats, UI polish, e2e, security review, docs.

Phase 4 — Production: Deploy (Fly/Railway/Vercel+separate API, or k8s), backups, monitoring, load testing.

Estimate: 4–8 weeks depending on team size (solo or small). Prioritize Phase 1 for a working send flow.

9. Risks &amp; Mitigations
Multiple Firebase inits: cache instances, handle invalid creds gracefully.
Token volume: queue + batching + topics (encourage apps to subscribe to topics).
Image compatibility: document FCM limits (Android rich, iOS/web more restricted).
Nuxt 4.5 specifics: confirm modules/compatibility; fallback to Nuxt 3 if needed.
Credential security: never log, rotate encryption key procedure.
FCM quotas/errors: retry with backoff in workers.
10. Immediate Next Steps
Confirm monorepo vs separate repos, exact Nuxt 4.5 status, storage choice (MinIO/S3), auth library.
Scaffold: bun create, Drizzle init, Nuxt + Nuxt UI, Elysia app, shared types, Docker Compose.
Define exact FCM payload (notification + data), image requirements, device registration API (public or admin-only).
Write first Drizzle schema + encryption util + FirebaseService skeleton (with tests).
Decide on queue vs sync for v1.