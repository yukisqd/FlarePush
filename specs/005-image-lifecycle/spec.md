# 005 — Image lifecycle: library, expiry, adoption

Status: **designed, not started.**
Depends on: `002`/`003-phase-2-rich-devices` (image upload), `004-p3-templates-schedule-topics` (queue, job-id discipline).
Code rules: [`AGENTS.md`](../../AGENTS.md). Product: [`PRODUCT.md`](../../PRODUCT.md) Phase 2 images.

## Problem

`POST /api/v1/upload/image` writes an object to the bucket under
`notifications/<uuid>.<ext>` and returns its URL. **Nothing records that the
upload happened.** Consequences:

- the bucket only ever grows; ~40 pre-existing objects are invisible to the panel;
- an image uploaded for one throwaway campaign is fetched by FCM and by the iOS
  Notification Service Extension indefinitely;
- the composer can only upload a new file or paste a URL — it cannot reuse an
  image that is already in the bucket.

## Product decisions (settled)

1. **Opt-in, per image.** No standing retention policy. Every image is kept
   until an operator explicitly sets an expiry or deletes it. The "setting" is
   only the *default* the composer's "delete after…" control offers.
2. **One delayed job per image, no sweeper.** Setting an expiry enqueues exactly
   one BullMQ job that deletes the S3 object and the DB row. No repeatable job,
   no table scan, nothing that double-runs per replica.
3. **Expiry belongs to the image, not to a send.** One `expires_at` per row.
   Re-using an image keeps its existing expiry. No `image_uses` join table.
4. **Adopt what is already in the bucket.** The manager lists the bucket and
   imports objects that have no row, as unmanaged (no expiry, unpinned). A Sync
   action does this on demand; every new upload creates a row.

## Data

New table `images` (migration `0005`), in `drizzle/schema.ts`:

```ts
export const images = pgTable('images', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('key').notNull().unique(),   // notifications/<uuid>.png
  url: text('url').notNull(),
  contentType: varchar('content_type', { length: 50 }).notNull(),
  sizeBytes: integer('size_bytes'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  pinned: boolean('pinned').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
```

- Identity is `key`, not `url`. Adoption from `list()` only yields keys, so the
  URL is derived at import time. `url` is still stored so that a later change to
  `S3_PUBLIC_BASE_URL` cannot rewrite the URL that old notification rows point at.
- `notifications.image_url` and `notification_templates.image_url` stay `text`.
  The library picker writes the chosen URL into `form.imageUrl`; nothing
  references an image id. **No FK from notifications to images, and no join
  table** (decision 3).
- `drizzle/clean.ts` gains `images` to its delete list. It removes rows only —
  objects are never deleted by clean, and a later Sync re-adopts them.

## Backend

### `apps/api/src/repositories/image.repository.ts`

`create`, `findById`, `findByKey`, `findAll({limit, offset, expiring?, pinned?})`,
`count(...)`, `update`, `delete`. `limit = Math.min(options.limit || 20, 100)`,
explicit column lists, no `SELECT *`, no N+1 — `count` and `findAll` share the
same filter builder.

### `apps/api/src/services/image.service.ts`

| method | behaviour |
|---|---|
| `recordUpload({key,url,contentType,size,expiresAt?})` | insert the row; if `expiresAt`, schedule the delete job |
| `setExpiry(id, expiresAt \| null)` | `null` clears and removes the job; a new value removes the old job then re-adds |
| `setPinned(id, pinned)` | update the flag only |
| `deleteImage(id)` | remove the job, delete the S3 object, delete the row |
| `syncFromBucket()` | `client.list({})` with pagination, `insert … onConflictDoNothing` on `key` |

`syncFromBucket` never deletes rows. An object removed behind our back leaves a
stale row: the manager shows a broken thumbnail, the operator presses Delete.
Deleting rows on sync would silently drop expiry intent.

Extending an expiry must remove the job before re-adding it: BullMQ ignores a
duplicate `jobId`, so a re-add over a live delayed job would leave the old
deadline in force.

Constructor injection with defaults (`imageRepository`, `getPushQueue()`),
matching `NotificationService`. Test hooks: `setQueue`, `setStorage`.

### `apps/api/src/services/upload.service.ts`

Gains an `ImageService` constructor dep (default: the `imageService` singleton).
`uploadImage(file, { expiresInHours? })` writes the object, then calls
`recordUpload` with an absolute `expiresAt` computed as
`now + expiresInHours * 3600_000`. `UploadImageResponseSchema` becomes
`{ url, image: ImageSchema }`.

The multipart body carries an optional `expiresInHours` field alongside `file`.
A value outside `IMAGE_CLEANUP_PRESET_HOURS` is a 422, so the API and the
composer's `USelect` offer the same set. Omitting the field keeps the image
forever.

If the object write succeeds and the row insert fails, the service deletes the
object and throws `UploadFailedError`. An orphaned object in the bucket is worse
than a failed upload: it is invisible until someone runs Sync.

### `apps/api/src/workers/image-cleanup.ts`

`ImageCleanupProcessor.process({ imageId })` with an injectable repository and
a `StorageDeleter` interface (`deleteObject(key)`), implemented by a
`BunS3StorageDeleter` beside the existing `BunS3StorageWriter`. It re-reads the
row at fire time, mirroring how `PushWorkerProcessor` re-reads notification
status:

| condition | action |
|---|---|
| row missing | no-op |
| `pinned` | clear `expiresAt`, no-op |
| otherwise | `deleteObject(key)`, delete the row |

Pinning exempts an image from **expiry** only. An explicit
`DELETE /images/:id` deletes a pinned image — that is an operator decision, not
a policy. Clearing `expiresAt` on the pinned branch means unpinning later does
not resurrect an already-elapsed deadline.

### `apps/api/src/workers/queue.ts`

```ts
export function buildImageCleanupJobId(imageId: string): string {
  return `image_${imageId}`;
}
```

`_` separator, never `:` — same rule and same reason as `buildPushJobId`.

### `apps/api/src/workers/push-worker.ts`

One branch in the worker processor:

```ts
const processor = job.name === 'delete-image'
  ? () => imageCleanupProcessor.process(job.data as ImageCleanupPayload)
  : () => pushWorkerProcessor.processPushJob(job.data as PushJobPayload);
```

The job rides the **existing `push-send` queue** under a second job name. A
separate `image-cleanup` queue would need a second Redis connection, a second
worker boot, and a new row in the isolation contract in
`apps/api/src/config/queue-config.ts` — all to move single-object DELETE calls
that complete in milliseconds. `config/queue-config.ts` is unchanged.

### `apps/api/src/routes/images.ts`

Mounted in `index.ts` beside `uploadRoutes`, `authPlugin` on all routes.

| route | notes |
|---|---|
| `GET /images` | `limit`, `offset`, `expiring?`, `pinned?` → `{ images, total }` |
| `GET /images/:id` | 404 when unknown |
| `PATCH /images/:id` | `{ expiresAt?: string\|null, pinned?: boolean }` |
| `DELETE /images/:id` | removes job + object + row |
| `POST /images/sync` | `{ imported, total }` |

`PATCH` rejects an empty body and unknown fields with 422. The
`validationError` / `notFound` / `internalError` helpers are copied from
`routes/templates.ts` rather than extracted — two call sites do not justify a
shared module yet.

### `@flare/shared`

`ImageSchema`, `ListImagesResponseSchema`, `UpdateImageBodySchema`,
`UploadImageExpiryFieldSchema` (the optional `expiresInHours` multipart field,
`z.number().int().refine(h => IMAGE_CLEANUP_PRESET_HOURS.includes(h))`), and
`ImageCleanupPayload`, plus constants `IMAGE_CLEANUP_PRESET_HOURS = [1, 6, 24,
72, 168]` and `IMAGE_CLEANUP_DEFAULT_HOURS = 24`.

The default interval is a shared constant, not a runtime setting. It is only a
UI default; the per-image choice is what actually arms a deletion. A
`NUXT_PUBLIC_*` variable becomes worthwhile when someone wants to change the
presets without a redeploy; a `settings` table is not justified by one number.

## Frontend

Follows the `template` slice, which is the existing CRUD precedent.

- `src/entities/image/{api.ts, model.ts, ui/ImageRow.vue, index.ts}` —
  read-only model + API.
- `src/features/manage-images/index.ts` — `useImageActions()`: `setExpiry`,
  `togglePin`, `remove`, `sync`, with per-row pending state.
- `src/widgets/ImageManagerTable.vue` + `app/pages/images.vue` + a `nav-images`
  entry in the default layout. A thumbnail grid, not a table of URLs: this page
  exists to answer "which image is this and is it about to disappear". Each card
  shows the expiry countdown or "never", a pin toggle, and Set-expiry / Delete.
  The expiry form is one inline `UModal` in the page.
- `src/features/upload-image/ImageLibraryPicker.vue` — `UModal` with a
  responsive thumbnail grid over `GET /images`, emits the chosen URL.
- `src/widgets/NotificationComposer.vue` — `imageMode` becomes
  `'upload' | 'url' | 'library'`, with a third toggle. An `USelect` "Delete
  image after…" (Never / 1h / 6h / 24h / 72h / 7d, from
  `IMAGE_CLEANUP_PRESET_HOURS`, defaulting to `IMAGE_CLEANUP_DEFAULT_HOURS`)
  appears for `upload` and `library`, hidden for `url` because an external URL
  is not ours to delete. Upload mode sends the selected `expiresInHours` with
  the multipart upload; library mode calls `setExpiry` on the picked row
  immediately, since there is no upload to hang it on.
- `i18n/locales/en.json` + `uk.json` — new `images` section and the `send.*`
  keys. Both locales ship together or the locale switch renders raw keys.

## Error handling

| case | outcome |
|---|---|
| object write OK, row insert fails | object deleted, 500 `UPLOAD_FAILED` |
| S3 delete fails in the worker | job retries (`attempts: 3`, exponential backoff); the row survives so the manager can show the failure |
| object already gone | S3 `delete` is idempotent; treated as deleted |
| row gone when the job fires | no-op, no error |
| `setExpiry` fails after a successful upload | warning next to the preview; the image is still usable, the expiry is simply not armed |

History rows pointing at a deleted image render the existing broken-image
fallback. Under opt-in deletion that is the operator's explicit choice.

## Testing

- `upload.service.test.ts` — a row is created on upload; `expiresAt` is
  forwarded; the object is deleted when the row insert throws (the mock writer
  records the `deleteObject` call).
- `image.service.test.ts` — set / extend / clear expiry removes and re-adds the
  correct `jobId`; pin; delete removes job + object + row; sync imports unknown
  keys and leaves known ones alone.
- `image-cleanup.test.ts` — the three-row table above, with a fake repository
  and a fake deleter.
- `routes/images.test.ts` — Elysia `inject` against test Postgres: 401 without a
  token, 422 on a malformed expiry and a non-boolean `pinned`, 404 on an unknown
  id, then create → list → patch → delete.
- `e2e/image-manager.spec.ts` — the manager loads, a pin toggles, library mode
  fills the composer preview.

`firebase-admin` and the S3 client are mocked everywhere. No test touches real
FCM or MinIO.

## Out of scope

S3 lifecycle rules or MinIO-side expiration policies (they would delete objects
the panel still tracks), multi-user ownership of images, a settings page for the
cleanup presets, image transformation or resizing, attaching an image to a
Firebase app, GC of rows whose object vanished on its own.