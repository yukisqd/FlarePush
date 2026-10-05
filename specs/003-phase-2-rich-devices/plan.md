# Implementation Plan: Phase 2 Rich + Devices

**Branch**: `003-phase-2-rich-devices` | **Date**: 2026-10-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [`specs/003-phase-2-rich-devices/spec.md`](./spec.md). Depends on `001-multi-app-push-mvp` (merged baseline: auth, apps, BullMQ fan-out, payload builder, basic devices/history).

## Summary

Wire first-class image support through the existing send pipeline (upload → composer → `POST /notifications` → BullMQ → FCM multicast image fields), harden device operations behind admin JWT with counts, upgrade the composer with upload + live preview + inline validation, and enrich history with filters, thumbnails, and sender attribution. No new tables; one new dep (`@aws-sdk/client-s3`); S3 and FCM mocked in tests. Approach detailed in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.9+, Bun 1.1+
**Primary Dependencies**:
- Backend: Elysia.js 1.4, `@aws-sdk/client-s3` v3 (NEW — ESM-native, Bun-compatible), `firebase-admin` (mocked), BullMQ + `ioredis` (001, untouched)
- Frontend: Nuxt 4.5, `@nuxt/ui` (`UFileUpload`, `USelect`, `USelectMenu`, `UTable`, `UModal`), `ofetch`
- Shared: `zod` single source of truth (delta in `contracts/shared-schemas.delta.ts`)
**Storage**: PostgreSQL 16 via Drizzle (no new tables; optional additive filter indexes); S3-compatible object storage (MinIO local, `S3_ENDPOINT`/`S3_BUCKET` + new optional `S3_PUBLIC_BASE_URL`, `S3_REGION`)
**Testing**: `bun:test`, Elysia `app.handle()` integration, mocked `firebase-admin` + mocked S3 client
**Target Platform**: Linux / Docker (postgres, redis, minio)
**Project Type**: Monorepo web app (Elysia API + Nuxt), FSD frontend, `routes → service → repository → db` backend
**Performance Goals**: upload 201 <5s local; send accept 202 <2s (unchanged); history/device list <200ms; FCM batches ≤500 (unchanged)
**Constraints**: AES-256-GCM secrets handling untouched; zero plaintext credentials/full tokens in responses/logs; `limit≤100`; image ≤1MB png/jpg/webp; no base64 in DB; standard error shape `{ error: { code, message } }`, 422 + `{ issues }`
**Scale/Scope**: Phase 2 only — image upload, device ops hardening, composer upgrade, history enrichment. Out: public register, topics, scheduling, templates, E2E harness, bucket-provisioning automation.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* (Constitution file is an unfilled template; gates below derive from AGENTS.md, which governs per PRODUCT.md §12.)

| Gate | Requirement | Status | Verification |
|---|---|:---:|---|
| **I. Test-First & Mocking** | No real FCM/S3 in tests; both mocked | **PASS** | Injectable S3 client + existing `getMessagingClient` seam; new `upload.*.test`, device-401, filter, send-with-image tests (research D7) |
| **II. Backend Layering** | `routes → services → repositories → db`; no SQL outside repos | **PASS** | New `upload.service` + route; counts/filter queries live in existing repositories |
| **III. Frontend FSD** | `pages → widgets → features → entities → shared` | **PASS** | New `features/upload-image/` slice; composer/history/devices edits stay in slice (research D6) |
| **IV. Secrets Security** | Encrypted creds, masked tokens, nothing secret in UI/logs | **PASS** | Upload returns URL only; tokens stay masked; counts aggregate leak nothing |
| **V. Async Queueing** | Non-blocking send, ≤500 batches | **PASS** | Untouched 001 path; image flows through existing job payload |

Re-check after design: no violations introduced (no new tables, no new roles, no public endpoints, no sync fan-out).

## Project Structure

### Documentation (this feature)

```text
specs/003-phase-2-rich-devices/
├── plan.md              # This file
├── research.md          # S3/upload, URL rule, FCM no-change, device/history deltas, FSD, tests
├── data-model.md        # No-new-table deltas, validation matrix, optional indexes
├── quickstart.md        # MinIO prep, scenario validation, automated gates
├── contracts/           # API + shared-schema deltas
│   ├── api-delta.yaml   # POST /upload/image, devices counts, history filters
│   └── shared-schemas.delta.ts
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root)

```text
apps/
  api/
    src/
      routes/
        upload.ts                 # NEW: POST /upload/image (admin JWT, multipart)
        upload.test.ts            # NEW: 401/422/201 via app.handle, mocked S3
        devices.ts                # MOD: drop POST / redirect alias; counts passthrough
        devices.test.ts           # MOD: +401 register/delete, counts assertions
        notifications.ts          # MOD: history query filters (status/appId/from/to)
        history.test.ts           # MOD: +filter/sender/image assertions
        notifications.test.ts     # MOD: +https-rule rejection, send-with-image 202
      services/
        upload.service.ts         # NEW: MIME/size/key/URL logic, injected S3 client
        upload.service.test.ts    # NEW: unit tests with mock S3 client
        device.service.ts         # MOD: counts aggregation passthrough
      repositories/
        device.repository.ts      # MOD: GROUP BY platform counts
        notification.repository.ts# MOD: findAll filters + sender join
      workers/
        push-worker.test.ts       # MOD: +image-fields-in-payload assertion
      index.ts                    # MOD: register uploadRoutes
packages/
  shared/src/
    schemas/index.ts              # MOD: ImageUrlSchema refine, list-query schemas
    constants/index.ts            # MOD: IMAGE_ALLOWED_MIME, IMAGE_MAX_BYTES
    payload/                      # UNCHANGED (verified); tests assert image wiring
apps/web/
  src/
    features/upload-image/        # NEW: api.ts, useImageUpload.ts
    widgets/
      NotificationComposer.vue    # MOD: upload tab, preview fallback, inline validation
      HistoryTable.vue            # MOD: thumbnail, filters, pagination, empty states
      NotificationDetailModal.vue # MOD: image thumbnail render
      DeviceTable.vue             # MOD: counts display
  app/pages/
    notifications/index.vue       # MOD: filter bar wiring
    notifications/send.vue        # MOD: upload integration (via composer)
    devices.vue                   # MOD: counts + filters
drizzle/
  schema.ts                       # UNCHANGED (or additive indexes only, via generate)
.env.example                      # MOD: S3_REGION, S3_PUBLIC_BASE_URL
```

**Structure Decision**: Monorepo Bun workspaces (001 layout). Backend deltas confined to one new route/service pair plus repository query extensions; frontend deltas confined to one new feature slice plus widget upgrades. Shared schemas remain the single validation source.

## Complexity Tracking

No constitution violations. Only added dependency (`@aws-sdk/client-s3` v3) justified: sole S3-compatible client meeting the AGENTS.md Bun+ESM check without a wrapper; `minio` client rejected (CommonJS-leaning). No new tables, roles, or queue topology.
