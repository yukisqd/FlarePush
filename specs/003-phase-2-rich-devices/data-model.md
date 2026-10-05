# Data Model: Phase 2 Rich + Devices

**Branch**: `003-phase-2-rich-devices` | **Spec**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

&gt; **Status vocabulary (superseded):** Notification `status` is now

&gt; `queued | scheduled | sent | partial | failed | cancelled`.

&gt; There is no `completed`. See `specs/004-p3-templates-schedule-topics/`.

&gt; This file is an historical snapshot; do not “fix” the enum in place.

## Principle: no new tables

Phase 2 is a read/write enrichment of the 001 schema. `notifications.image_url`, `devices` UNIQUE(app,token), and `deliveries` diagnostics already exist in `drizzle/schema.ts` + migration `0000_icy_bedlam.sql`. Object bytes live in S3/MinIO, never in Postgres.

```mermaid
erDiagram
    notifications ||--|{ notification_targets : "targets"
    notifications ||--o{ deliveries : "generates"
    firebase_apps ||--o{ notification_targets : "targeted by"
    firebase_apps ||--o{ devices : "has"
    users ||--o{ notifications : "creates"
```

## Entity deltas (behavioral, not structural)

### `notifications` — `image_url` becomes first-class
- Write: `POST /notifications` accepts `imageUrl` = uploaded public URL or pasted HTTPS (localhost-http allowed, see research D2). Stored as-is in `image_url TEXT NULLABLE`.
- Read: history list returns `imageUrl` per row (thumbnail); detail returns full URL. No constraint change.

### `devices` — counts aggregate
- `GET /devices` response gains `counts: { total: number, android: number, ios: number, web: number }` computed by `SELECT platform, COUNT(*) ... GROUP BY platform` scoped to the same `appId` (+ platform filter still applies to `devices[]`, counts reflect the app scope).
- No column/index change: `devices_app_token_idx (firebase_app_id, token)` already covers the filtered queries.

### `deliveries` + `notification_targets` — filter support
- `GET /notifications` accepts `status | appId | from | to`; implemented as `WHERE` on `notifications` + `EXISTS`/`JOIN` on `notification_targets`. Detail joins `users` for `sender.email`.
- Optional additive migration (only if measured >200ms): `CREATE INDEX notifications_status_created_idx ON notifications(status, created_at DESC)` and `CREATE INDEX notification_targets_app_idx ON notification_targets(firebase_app_id)`. Via `drizzle-kit generate`, never hand-edited SQL.

## Validation matrix (shared zod, single source)

| Field | Rule | Source |
|---|---|---|
| upload file | MIME ∈ {png, jpeg, webp}, size ≤ 1_048_576 B | `upload.service` + `IMAGE_*` constants in `packages/shared` |
| `imageUrl` | https public, http only localhost | refined `CreateNotificationRequestSchema` |
| `data` | string:string, `TextEncoder` bytes ≤ 4096 | existing `sanitizeFcmData` + composer pre-check |
| devices query | `appId` required uuid, `platform` enum, `limit≤100` | existing schemas + list-query schema |
| history query | `status` enum, `appId` uuid, `from/to` datetime | new `ListNotificationsQuerySchema` |

## State transitions
Unchanged from 001 (`queued → completed | partial | failed`). Upload failures never create notification rows, so no new states.
