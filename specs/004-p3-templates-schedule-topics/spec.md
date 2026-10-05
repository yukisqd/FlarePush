# 004 — Templates, schedule, topics (Product Phase 3)

Status: **P3-A, P3-B and P3-C shipped.**
Depends on: `001` (send path), `002`/`003-phase-2-rich-devices` (images, devices, history).
Code rules: [`AGENTS.md`](../../AGENTS.md). Product: [`PRODUCT.md`](../../PRODUCT.md) Phase 3.

## Status vocabulary (canonical)

`queued | scheduled | sent | partial | failed | cancelled`

| Value     | Meaning                                                |
|-----------|--------------------------------------------------------|
| queued    | Immediate send accepted; jobs on BullMQ, not finished |
| scheduled | Future `send_at`; delayed jobs; not yet firing        |
| sent      | All targets succeeded                                  |
| partial   | Mix of success and failure                             |
| failed    | All targets failed                                     |
| cancelled | Scheduled send cancelled before fire                  |

- Worker success terminal state is **`sent`**. Not `completed`.
- BullMQ `worker.on('completed')` is a queue event, not a row status.
- UI badges and `?status=` filters use this enum only. Badge maps are typed
  `Record<NotificationStatus, StatusBadge>`, so a new status without a badge is
  a compile error rather than a silent fallback.
- Historical specs in `001`/`003-phase-2-*` that say `completed` are superseded
  by this file. Migration `0003` backfilled existing rows to `sent`.

## UTC

Composer `sendAt` is UTC. History renders UTC via `formatUtcDate()`.
Parse composer input with `parseUtcLocalInput` — never `` `${value}:00Z` ``,
which yields an Invalid Date when the browser includes seconds.

## P3-A Templates (shipped)

- Table `notification_templates` (name, title, body, image_url, data, created_by).
- CRUD `/api/v1/templates`. JWT.
- Composer "Load template" fills fields; send still `POST /notifications`.
- Templates do **not** store `topic` or `sendAt` (both are send-time only).

## P3-B Schedule (shipped)

- `notifications.send_at`, `cancelled_at`.
- Omit `sendAt` → immediate, 202 `queued` (regression path).
- Future `sendAt` → 202 `scheduled`, BullMQ delay, deterministic `jobId`.
- Past `sendAt` → 422 VALIDATION.
- `POST /notifications/:id/cancel` only while `scheduled`; else 409.
- Worker re-reads status at start; `cancelled` → no-op before touching FCM.
- Payload and app targets snapshotted at create.

## P3-C Topics (shipped)

A **target** is exactly one of:

- all stored tokens of that Firebase app (multicast, chunks ≤ 500), or
- one FCM topic on that app (`messaging.send` on a topic message).

Never both on the same target row. Topic namespace is per Firebase project, so
the same topic string on two apps means two independent sends.

### Data

`notification_targets.topic` — `text NULL`. NULL = all tokens (legacy rows);
non-NULL = FCM topic. Snapshotted at create time. No extra tables.
DB check `notification_targets_topic_charset` mirrors `TopicSchema`, so a
hand-written or migrated row cannot smuggle an invalid topic to the queue.

### Request shape

Preferred body carries `targets: [{ appId, topic? }]`. `appIds: string[]` is
deprecated but still accepted as shorthand for all-tokens targets. Sending both
is a 422, as is a duplicate `appId` and an empty target list.

`TopicSchema`: 1–64 chars, `^[A-Za-z0-9-_.~%]+$`. A pasted `/topics/` prefix is
**stripped**, not rejected. `topic` is omitted from the wire entirely for an
all-tokens target, never sent as `null`.

Unknown or inactive target apps fail the whole send with 422 listing the ids
(`INACTIVE_TARGET_APPS`) — never a silent drop.

### Worker

`job.topic` non-empty → topic path: never loads devices, calls `send()`,
records 1/0 on success and 0/1 on failure. `job.topic` null/empty → unchanged
token path. The two are mutually exclusive; neither calls the other's API.
App deactivation on failure happens only for credential errors, matching the
token path policy in `FirebaseService.getAppClient`.

`buildPushJobId(notificationId, appId, topic?)` folds the topic into a 12-char
digest so cancel still resolves every queued job from the snapshotted rows.
The separator is `_`, never `:` — BullMQ only tolerates `:` while the id splits
into exactly 3 segments, and upstream has a TODO to reject `:` outright.

See [contracts.md](./contracts.md) in this folder.

## Out of scope

Public device register, subscribe/unsubscribe to topics in this panel,
recurring cron, live-binding templates to queued jobs, timezone pickers,
rewriting 001/002 send/upload/device stacks, Phase 4 deploy.
