# 005 — Image lifecycle: library, expiry, adoption — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record every bucket upload in a new `images` table, let an operator pin an image or give it a one-shot expiry that a single delayed BullMQ job enforces, adopt the ~40 objects already in the bucket, and let the composer pick an image from that library.

**Architecture:** One new table (`images`) is the source of truth. Expiry is a `timestamp` column on the row plus exactly one delayed `delete-image` job riding the existing `push-send` queue — no sweeper, no second queue, no changes to `config/queue-config.ts`. `notifications.image_url` and `notification_templates.image_url` stay plain `text`; the picker writes a URL, nothing references an image id.

**Tech Stack:** Bun 1.4.2, Elysia, Drizzle ORM + Postgres 16, BullMQ + ioredis, Bun's built-in `S3Client` (no AWS SDK), zod v4 in `@flare/shared`, Nuxt 4.5 + Nuxt UI + vue-i18n, `bun:test`, Playwright.

**Spec:** [`spec.md`](./spec.md) — this plan implements it; read both.

## Global Constraints

- Code rules: [`AGENTS.md`](../../AGENTS.md). Every route validates input with a shared zod schema, returns `422` with `{issues}` on validation failure, and errors are always `{ error: { code, message } }`.
- Layering: routes → services → repositories → db. Repositories are the only place `db` is imported. No `any`, no `SELECT *`, no N+1, lists paginate (`limit <= 100`).
- **Job ids use `_`, never `:`** — BullMQ only tolerates `:` in exactly-3-segment ids. `buildImageCleanupJobId(id)` → `image_<uuid>`.
- `apps/api/src/config/queue-config.ts` is **not modified**. The `delete-image` job rides `PUSH_QUEUE_NAME` and is isolated by the existing per-env prefix.
- `readUploadConfig()` throwing when S3 env is absent is load-bearing for the `/health` probe — do not change its failure mode.
- `drizzle/migrations/*.sql` is generated, never hand-edited (`bun run db:generate`).
- Every new UI string ships in **both** `apps/web/i18n/locales/en.json` and `uk.json` in the same commit, or the locale switch renders raw keys.
- Frontend follows the `template` slice: entities hold read-only model+api, features hold user actions, widgets compose. No cross-imports widgets→features into entities.
- No new npm dependency.

### Two deliberate deviations from the spec text

1. `BunS3StorageDeleter` / `BunS3StorageLister` become one class `BunS3Storage implements StorageWriter, StorageDeleter, StorageLister` in `upload.service.ts`, rather than two classes each holding their own `S3Client`. One client, one `readUploadConfig()` call site.
2. `ImageCleanupPayload` lives in `apps/api/src/workers/image-cleanup.ts` beside the processor, not in `@flare/shared`. It is worker-internal, and `PushJobPayload` sets the precedent of living in `push-worker.ts`.

**Cycle safety (both services import each other):** every default that crosses the `upload.service` ↔ `image.service` boundary is a **closure**, never a value read at module-eval time, so no `const` in either module is touched while the other is still initialising.
- `upload.service.ts`: `constructor(writer?, config?, private images: () => ImageService = () => imageService)`
- `image.service.ts`: `constructor(private repo = imageRepository, private queue = getPushQueue(), private storage: () => StorageDeleter & StorageLister = () => new BunS3Storage(readUploadConfig()))`

## Review Focus

Five inputs/failures the spec implies that no task's test naturally covers. Each has a test in the task that owns the code.

1. **A multipart `expiresInHours` field that is present but empty** (`expiresInHours=`). A browser form or an operator's `curl` sends it; `Number('') === 0` would arm an immediate deletion. It must be treated as *omitted* — no expiry, no 422. → Task 7.
2. **Extending an expiry to a later time.** BullMQ silently ignores a duplicate `jobId`, so re-adding over a live delayed job leaves the old deadline in force. The remove-then-re-add is the whole point. → Task 4.
3. **A pinned image whose job fires.** The object must survive and `expiresAt` must be *cleared*, so unpinning later does not resurrect an already-elapsed deadline. → Task 5.
4. **`drizzle/clean.ts` deleting the rows while their jobs are still queued** (a developer running `bun run db:clean`). The job must no-op and must not delete an object clean deliberately left in the bucket. → Task 5.
5. **Picking a library image that already has an expiry, then sending again.** Expiry belongs to the image, so the original deadline still stands — the picker must show it so the operator is not surprised. → Task 8 (unit) and Task 11 (rendered).

---

## File Structure

| File | Responsibility |
|---|---|
| `drizzle/schema.ts` (modify) | `images` table + `imagesRelations` |
| `drizzle/migrations/0005_*.sql` + `meta/_journal.json` (generated) | `CREATE TABLE images` + unique index on `key` |
| `drizzle/clean.ts` (modify) | add `images` to the full wipe |
| `packages/shared/src/constants/index.ts` (modify) | `IMAGE_CLEANUP_PRESET_HOURS`, `IMAGE_CLEANUP_DEFAULT_HOURS` |
| `packages/shared/src/schemas/index.ts` (modify) | `ImageSchema`, `ListImagesResponseSchema`, `UpdateImageBodySchema`, `UploadImageExpiryFieldSchema`; `UploadImageResponseSchema` gains `image` |
| `apps/api/src/repositories/image.repository.ts` (create) | Drizzle-only CRUD + `createMissing` for adoption |
| `apps/api/src/services/image.service.ts` (create) | expiry/pin/delete/sync business logic + job scheduling |
| `apps/api/src/services/upload.service.ts` (modify) | `BunS3Storage`, `buildPublicUrl`, `uploadImage(file, {expiresInHours})`, record the row, roll the object back on failure |
| `apps/api/src/routes/upload.ts` (modify) | parse + validate the optional `expiresInHours` multipart field |
| `apps/api/src/routes/images.ts` (create) | `/images` CRUD + sync |
| `apps/api/src/workers/queue.ts` (modify) | `buildImageCleanupJobId` |
| `apps/api/src/workers/image-cleanup.ts` (create) | `ImageCleanupPayload` + `ImageCleanupProcessor` |
| `apps/api/src/workers/push-worker.ts` (modify) | `routeJob` branches on `job.name` |
| `apps/api/src/index.ts` (modify) | mount `imageRoutes` |
| `apps/web/src/entities/image/{api,model,index}.ts`, `ui/ImageCard.vue` (create) | read-only library api + pure model helpers |
| `apps/web/src/features/manage-images/index.ts` (create) | `useImageActions()` |
| `apps/web/src/features/upload-image/ImageLibraryPicker.vue` (create) | modal grid of library thumbnails |
| `apps/web/src/widgets/ImageManagerTable.vue` (create) | the manager grid |
| `apps/web/src/widgets/NotificationComposer.vue` (modify) | third image source + expiry select |
| `apps/web/app/pages/images.vue`, `app/layouts/default.vue` (modify) | manager page, nav entry |
| `apps/web/i18n/locales/{en,uk}.json` (modify) | `nav.images`, `images.*`, `send.*` |
| `e2e/image-manager.spec.ts` (create) | the DOM loops |

---

## Task 1: Shared contracts — cleanup presets and image schemas

**Files:**
- Modify: `packages/shared/src/constants/index.ts`
- Modify: `packages/shared/src/schemas/index.ts`
- Create: `packages/shared/src/constants/constants.test.ts` (add a describe block)
- Create: `packages/shared/src/schemas/image.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces (used by every later task):
  ```ts
  // constants/index.ts
  export const IMAGE_CLEANUP_PRESET_HOURS = [1, 6, 24, 72, 168] as const;
  export type ImageCleanupPresetHour = (typeof IMAGE_CLEANUP_PRESET_HOURS)[number];
  export const IMAGE_CLEANUP_DEFAULT_HOURS: ImageCleanupPresetHour = 24;

  // schemas/index.ts
  export const ImageSchema: z.ZodObject<…>;          // exported type: ImagePublic
  export type ImagePublic = z.infer<typeof ImageSchema>;
  export const ListImagesResponseSchema: z.ZodObject<…>;  // { images: ImagePublic[], total: number }
  export const UpdateImageBodySchema: z.ZodObject<…>;      // strict, both fields optional
  export type UpdateImageBody = z.infer<typeof UpdateImageBodySchema>;
  export const UploadImageExpiryFieldSchema: z.ZodNumber;  // int + membership in the preset list
  export const UploadImageResponseSchema: z.ZodObject<{ url, image: ImagePublic }>;
  ```

- [ ] **Step 1: Write the failing constants test**

Append to `packages/shared/src/constants/constants.test.ts`, importing `IMAGE_CLEANUP_DEFAULT_HOURS, IMAGE_CLEANUP_PRESET_HOURS` from `'./index'`:

```ts
describe('image cleanup presets', () => {
  it('offers the presets the composer renders', () => {
    const hours: readonly number[] = IMAGE_CLEANUP_PRESET_HOURS;
    expect(hours).toEqual([1, 6, 24, 72, 168]);
  });

  it('defaults to 24h and that value is itself a preset', () => {
    const hours: readonly number[] = IMAGE_CLEANUP_PRESET_HOURS;
    expect(IMAGE_CLEANUP_DEFAULT_HOURS).toBe(24);
    expect(hours).toContain(IMAGE_CLEANUP_DEFAULT_HOURS);
  });

  it('has no duplicates — a duplicate renders two identical dropdown entries', () => {
    expect(new Set(IMAGE_CLEANUP_PRESET_HOURS).size).toBe(IMAGE_CLEANUP_PRESET_HOURS.length);
  });

  it('is ascending, so the dropdown reads in order', () => {
    const hours: readonly number[] = IMAGE_CLEANUP_PRESET_HOURS;
    expect([...hours].sort((a, b) => a - b)).toEqual(hours);
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `bun test packages/shared/src/constants/constants.test.ts`
Expected: FAIL — module has no export `IMAGE_CLEANUP_PRESET_HOURS`.

- [ ] **Step 3: Add the constants**

Append to `packages/shared/src/constants/index.ts`, immediately after `IMAGE_EXT_BY_MIME`. Copy this comment block verbatim:

```ts
// ---------------------------------------------------------------------------
// Image expiry presets (005)
//
// The composer's "Delete image after…" dropdown and the upload API's
// `expiresInHours` field read this one list, so the UI can never offer a value
// the API rejects. Membership is enforced, not a suggestion: an hour count
// outside this list is a 422.
//
// IMAGE_CLEANUP_DEFAULT_HOURS is a UI DEFAULT ONLY. Nothing is deleted until an
// operator arms a deadline on a specific image, so the panel never destroys
// anything on its own.
// ---------------------------------------------------------------------------

export const IMAGE_CLEANUP_PRESET_HOURS = [1, 6, 24, 72, 168] as const;
export type ImageCleanupPresetHour = (typeof IMAGE_CLEANUP_PRESET_HOURS)[number];

export const IMAGE_CLEANUP_DEFAULT_HOURS: ImageCleanupPresetHour = 24;
```

- [ ] **Step 4: Write the failing schema test**

Create `packages/shared/src/schemas/image.test.ts`:

```ts
import { describe, expect, it } from 'bun:test';
import {
  ImageSchema,
  ListImagesResponseSchema,
  UpdateImageBodySchema,
  UploadImageExpiryFieldSchema,
  UploadImageResponseSchema,
} from '../index';

const image = {
  id: '0f3b6b2a-1c4d-4a8e-9f01-2b3c4d5e6f70',
  key: 'notifications/0f3b6b2a-1c4d-4a8e-9f01-2b3c4d5e6f70.png',
  url: 'https://cdn.example.com/flarepush/notifications/0f3b6b2a.png',
  contentType: 'image/png',
  sizeBytes: 20480,
  expiresAt: '2026-04-01T14:30:00.000Z',
  pinned: false,
  createdAt: '2026-03-31T14:30:00.000Z',
  updatedAt: '2026-03-31T14:30:00.000Z',
};

describe('ImageSchema', () => {
  it('accepts a managed row', () => {
    expect(ImageSchema.safeParse(image).success).toBe(true);
  });

  it('accepts an adopted row with no expiry and an unknown size', () => {
    const parsed = ImageSchema.safeParse({ ...image, expiresAt: null, sizeBytes: null });
    expect(parsed.success).toBe(true);
  });

  it('rejects an expiry that is not an ISO datetime', () => {
    expect(ImageSchema.safeParse({ ...image, expiresAt: 'tomorrow' }).success).toBe(false);
  });

  it('is what the list response wraps', () => {
    expect(
      ListImagesResponseSchema.safeParse({ images: [image], total: 1 }).success
    ).toBe(true);
  });
});

describe('UploadImageExpiryFieldSchema', () => {
  it('accepts every preset hour', () => {
    for (const h of [1, 6, 24, 72, 168]) {
      expect(UploadImageExpiryFieldSchema.safeParse(h).success).toBe(true);
    }
  });

  it('rejects an hour count outside the preset list', () => {
    // 0 would arm an immediate deletion; 5 is a plausible typo. Both must be a
    // loud 422 rather than a silently different deadline.
    expect(UploadImageExpiryFieldSchema.safeParse(0).success).toBe(false);
    expect(UploadImageExpiryFieldSchema.safeParse(5).success).toBe(false);
    expect(UploadImageExpiryFieldSchema.safeParse(-6).success).toBe(false);
  });

  it('rejects a fractional hour count', () => {
    expect(UploadImageExpiryFieldSchema.safeParse(6.5).success).toBe(false);
  });
});

describe('UpdateImageBodySchema', () => {
  it('accepts pinning alone and expiring alone', () => {
    expect(UpdateImageBodySchema.safeParse({ pinned: true }).success).toBe(true);
    expect(UpdateImageBodySchema.safeParse({ expiresAt: '2026-04-01T00:00:00.000Z' }).success).toBe(true);
  });

  it('accepts an explicit null to clear an expiry', () => {
    const parsed = UpdateImageBodySchema.safeParse({ expiresAt: null });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.expiresAt).toBeNull();
  });

  it('rejects an unknown field so a typo is not silently ignored', () => {
    expect(UpdateImageBodySchema.safeParse({ expiresat: '2026-04-01T00:00:00.000Z' }).success).toBe(false);
  });

  it('rejects a non-boolean pinned', () => {
    expect(UpdateImageBodySchema.safeParse({ pinned: 'yes' }).success).toBe(false);
  });

  it('rejects an empty object — the route turns that into a 422', () => {
    const parsed = UpdateImageBodySchema.safeParse({});
    expect(parsed.success).toBe(true);
    expect(Object.keys(parsed.success ? parsed.data : {})).toHaveLength(0);
  });
});

describe('UploadImageResponseSchema', () => {
  it('carries the created row alongside the url', () => {
    expect(UploadImageResponseSchema.safeParse({ url: image.url, image }).success).toBe(true);
  });
});
```

- [ ] **Step 5: Run it and watch it fail**

Run: `bun test packages/shared/src/schemas/image.test.ts`
Expected: FAIL — `ImageSchema` is not exported.

- [ ] **Step 6: Add the schemas**

In `packages/shared/src/schemas/index.ts`, add `IMAGE_CLEANUP_PRESET_HOURS` to the existing import from `../constants`, then replace the `UploadImageResponseSchema` block with the following (new schemas first, then the response that embeds `ImageSchema`):

```ts
// ---------------------------------------------------------------------------
// Image library rows (005)
//
// One row per object in the bucket. `expiresAt` is the ONLY retention rule:
// null means the image is kept until an operator deletes it, which is why the
// panel never destroys anything on its own. `key` is the identity — adoption
// from a bucket listing only yields keys — while `url` is stored frozen so a
// later change to S3_PUBLIC_BASE_URL cannot rewrite the URL that old
// notification rows point at.
// ---------------------------------------------------------------------------

export const ImageSchema = z.object({
  id: z.string().uuid(),
  key: z.string().min(1),
  url: z.string().url('Must be a valid URL'),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative().nullable(),
  expiresAt: z.string().datetime().nullable(),
  pinned: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ImagePublic = z.infer<typeof ImageSchema>;

export const ListImagesResponseSchema = z.object({
  images: z.array(ImageSchema),
  total: z.number().int().nonnegative(),
});

/**
 * `expiresAt: null` CLEARS the deadline and removes the queued delete job.
 * Unknown fields are rejected so a mis-cased `expiresat` is a loud 422 rather
 * than a PATCH that quietly does nothing. An empty object is rejected by the
 * route, not here, because "at least one field" needs both keys inspected.
 */
export const UpdateImageBodySchema = z.strictObject({
  expiresAt: z.string().datetime().nullable().optional(),
  pinned: z.boolean().optional(),
});
export type UpdateImageBody = z.infer<typeof UpdateImageBodySchema>;

/** The optional `expiresInHours` multipart field. Membership is enforced. */
export const UploadImageExpiryFieldSchema = z
  .number()
  .int('Cleanup interval must be a whole number of hours')
  .refine((hours) => (IMAGE_CLEANUP_PRESET_HOURS as readonly number[]).includes(hours), {
    message: `Cleanup interval must be one of: ${IMAGE_CLEANUP_PRESET_HOURS.join(', ')} hours`,
  });

export const UploadImageResponseSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  image: ImageSchema,
});
export type UploadImageResponse = z.infer<typeof UploadImageResponseSchema>;
```

- [ ] **Step 7: Run the shared tests**

Run: `bun test packages/shared`
Expected: PASS, all files.

- [ ] **Step 8: Commit**

```bash
git add packages/shared
git commit -m "feat(005): shared image-library schemas and cleanup presets"
```

---

## Task 2: The `images` table, migration `0005`, and the clean script

**Files:**
- Modify: `drizzle/schema.ts`
- Generate: `drizzle/migrations/0005_<tag>.sql`, `drizzle/migrations/meta/_journal.json`
- Modify: `drizzle/clean.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `export const images` and `export const imagesRelations` in `drizzle/schema.ts`, re-exported through `apps/api/src/db`. Column names as generated from the camelCase keys below. Next migration index is `5`.

- [ ] **Step 1: Add the table**

In `drizzle/schema.ts`, append after `notificationTemplatesRelations` (near the other image-adjacent declarations, before `notificationTargets` if the file reads that way — placement is free, the export is what matters):

```ts
export const images = pgTable(
  'images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: text('key').notNull().unique(),
    url: text('url').notNull(),
    contentType: varchar('content_type', { length: 50 }).notNull(),
    // Nullable: adoption learns the key from a bucket listing, which is all the
    // S3 ListObjects response guarantees.
    sizeBytes: integer('size_bytes'),
    // NULL means "kept until an operator deletes it". Never a default policy.
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    pinned: boolean('pinned').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('images_key_unique').on(t.key)]
);

export const imagesRelations = relations(images, ({ one }) => ({}));
```

Delete the `imagesRelations` line and the `relations` wrapper if `tsc` reports it unused — there are no FK columns, so there is no relation to declare. Keep `images` exported either way.

- [ ] **Step 2: Generate the migration**

Run: `bun run db:generate`
Expected: writes `drizzle/migrations/0005_<tag>.sql` and adds an `{ idx: 5, tag: "0005_<tag>" }` entry to `meta/_journal.json`.

If drizzle-kit asks a question because `strict: true` is set, answer "create table" — nothing is being renamed or dropped.

- [ ] **Step 3: Verify the generated SQL**

Run: `grep -n "images" drizzle/migrations/0005_*.sql`
Expected: a `CREATE TABLE "images"` with all nine columns, plus a unique index on `key`. If a column is missing, the schema edit was wrong — fix `drizzle/schema.ts` and re-run `db:generate`; **never hand-edit the SQL.**

- [ ] **Step 4: Apply it**

Run: `bun run db:migrate`
Expected: `✅ Migrations applied successfully`.

Then confirm: `docker compose up -d postgres` first if the connection is refused.

- [ ] **Step 5: Teach the clean script about the table**

In `drizzle/clean.ts`, add `images` to the import from `'../apps/api/src/db'`. In `cleanEverything()`, delete the rows **before** the users delete and add a matching log line so the `✅ Removed:` block stays complete:

```ts
const removedImages = await db.delete(images).returning({ id: images.id });
```
```ts
console.log(`   images         ${removedImages.length}`);
```

Copy this comment above the delete line:

```
// Rows only. Bucket objects are never deleted by clean: a later
// POST /api/v1/images/sync re-adopts them with no expiry and unpinned.
```

`cleanE2eOnly()` is unchanged — images are not owned by an app, so the e2e namespace does not apply.

- [ ] **Step 6: Verify**

Run: `bun run typecheck && bun run db:clean`
Expected: typecheck clean; `db:clean` prints an `images` line and preserves the seeded admin.

- [ ] **Step 7: Commit**

```bash
git add drizzle
git commit -m "feat(005): images table, migration 0005, clean script"
```

---

## Task 3: `ImageRepository`

**Files:**
- Create: `apps/api/src/repositories/image.repository.ts`
- Create: `apps/api/src/repositories/image.repository.test.ts`

**Interfaces:**
- Consumes: `images` from `../db` (Task 2).
- Produces:
  ```ts
  export type ImageEntity = InferSelectModel<typeof images>;
  export interface CreateImageData {
    key: string; url: string; contentType: string;
    sizeBytes?: number | null; expiresAt?: Date | null; pinned?: boolean;
  }
  export interface ImageListFilters {
    limit?: number; offset?: number; expiring?: boolean; pinned?: boolean;
  }
  export class ImageRepository {
    create(data: CreateImageData): Promise<ImageEntity>;
    findById(id: string): Promise<ImageEntity | null>;
    findByKey(key: string): Promise<ImageEntity | null>;
    findAll(options: ImageListFilters): Promise<{ images: ImageEntity[]; total: number }>;
    createMissing(rows: CreateImageData[]): Promise<number>;   // count actually inserted
    update(id: string, patch: { expiresAt?: Date | null; pinned?: boolean }): Promise<ImageEntity | null>;
    delete(id: string): Promise<boolean>;
  }
  export const imageRepository: ImageRepository;
  ```

**Filter semantics, locked:** `expiring: true` means `expiresAt IS NOT NULL` (any armed deadline). `pinned: true|false` filters on the boolean. Both are combined with `and()`; `count` and `findAll` share one filter builder so the two can never disagree.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/repositories/image.repository.test.ts`. It runs against the real test Postgres, following the setup in `apps/api/src/routes/notifications-schedule.test.ts` (no auth needed — this is the repository, not the route).

```ts
import { describe, expect, it, beforeAll, afterAll } from 'bun:test';
import { db, images } from '../db';
import { imageRepository } from './image.repository';
import type { ImageEntity } from './image.repository';

const rows: string[] = [];
const base = () => `notifications/repo-${Date.now()}-${rows.length}-${Math.random().toString(36).slice(2, 8)}`;

async function seed(over: Partial<Parameters<typeof imageRepository.create>[0]> = {}) {
  const key = base();
  const created = await imageRepository.create({
    key,
    url: `https://cdn.example.com/flarepush/${key}`,
    contentType: 'image/png',
    sizeBytes: 100,
    ...over,
  });
  rows.push(created.id);
  return created;
}

describe('ImageRepository', () => {
  // NO `pool.end()` here. `bun test apps packages` runs every test file in one
  // process sharing this `db` singleton, and ending the pool would break every
  // file that loads after this one.
  afterAll(async () => {
    if (rows.length) await db.delete(images);
  });

  it('defaults to unpinned with no expiry', async () => {
    const row = await seed();
    expect(row.pinned).toBe(false);
    expect(row.expiresAt).toBeNull();
    expect(row.key).toStartWith('notifications/');
  });

  it('finds by key as well as by id, because adoption only knows keys', async () => {
    const row = await seed();
    expect((await imageRepository.findByKey(row.key))?.id).toBe(row.id);
    expect(await imageRepository.findByKey('notifications/nope.png')).toBeNull();
  });

  it('createMissing inserts unknown keys and skips known ones', async () => {
    const known = await seed();
    const fresh = base();
    rows.push('');
    const inserted = await imageRepository.createMissing([
      { key: known.key, url: known.url, contentType: 'image/png' },
      { key: fresh, url: `https://cdn.example.com/flarepush/${fresh}`, contentType: 'image/jpeg', sizeBytes: 7 },
    ]);
    expect(inserted).toBe(1);
    const adopted = await imageRepository.findByKey(fresh);
    expect(adopted?.contentType).toBe('image/jpeg');
    expect(adopted?.expiresAt).toBeNull();
    expect(adopted?.pinned).toBe(false);
  });

  it('createMissing with an empty list is a no-op', async () => {
    expect(await imageRepository.createMissing([])).toBe(0);
  });

  it('update clears an expiry with an explicit null', async () => {
    const row = await seed({ expiresAt: new Date('2030-01-01T00:00:00Z') });
    const cleared = await imageRepository.update(row.id, { expiresAt: null });
    expect(cleared?.expiresAt).toBeNull();
  });

  it('update touches pinned without touching expiresAt', async () => {
    const exp = new Date('2030-01-01T00:00:00Z');
    const row = await seed({ expiresAt: exp });
    const pinned = await imageRepository.update(row.id, { pinned: true });
    expect(pinned?.pinned).toBe(true);
    expect(pinned?.expiresAt?.toISOString()).toBe(exp.toISOString());
  });

  it('update of an unknown id returns null', async () => {
    expect(await imageRepository.update('00000000-0000-0000-0000-000000000000', { pinned: true })).toBeNull();
  });

  it('delete reports whether a row went away', async () => {
    const row = await seed();
    expect(await imageRepository.delete(row.id)).toBe(true);
    expect(await imageRepository.delete(row.id)).toBe(false);
  });

  it('findAll applies expiring and pinned filters, and count agrees', async () => {
    const expiring = await seed({ expiresAt: new Date('2030-01-01T00:00:00Z'), pinned: true });
    await seed({ pinned: true });
    await seed();

    const expiringOnly = await imageRepository.findAll({ expiring: true, limit: 100 });
    expect(expiringOnly.images.map((i) => i.id)).toContain(expiring.id);
    expect(expiringOnly.total).toBe(expiringOnly.images.length);

    const pinnedOnly = await imageRepository.findAll({ pinned: true, limit: 100 });
    expect(pinnedOnly.images.every((i) => i.pinned)).toBe(true);

    const none = await imageRepository.findAll({ expiring: false, limit: 100 });
    expect(none.images.some((i) => i.expiresAt !== null)).toBe(false);
  });

  it('clamps limit to 100 and defaults offset to 0', async () => {
    for (let i = 0; i < 3; i++) await seed();
    const page = await imageRepository.findAll({ limit: 500 });
    expect(page.images.length).toBeLessThanOrEqual(100);
    const second = await imageRepository.findAll({ limit: 2, offset: 2 });
    expect(second.images).toHaveLength(2);
  });

  it('orders newest first', async () => {
    const older = await seed();
    await new Promise((r) => setTimeout(r, 5));
    const newer = await seed();
    const page = await imageRepository.findAll({ limit: 100 });
    const ids: string[] = page.images.map((i: ImageEntity) => i.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `bun test apps/api/src/repositories/image.repository.test.ts`
Expected: FAIL — `Cannot find module './image.repository'`.

If the test fails on the database connection instead, start it: `docker compose up -d postgres && bun run db:migrate`.

- [ ] **Step 3: Implement the repository**

Create `apps/api/src/repositories/image.repository.ts`:

```ts
import { and, count, desc, eq, isNotNull } from 'drizzle-orm';
import type { InferSelectModel, SQL } from 'drizzle-orm';
import { db } from '../db';
import { images } from '../../../../drizzle/schema';

export type ImageEntity = InferSelectModel<typeof images>;

export interface CreateImageData {
  key: string;
  url: string;
  contentType: string;
  sizeBytes?: number | null;
  expiresAt?: Date | null;
  pinned?: boolean;
}

export interface ImageListFilters {
  limit?: number;
  offset?: number;
  /** true = has any armed deadline; false/absent = unfiltered. */
  expiring?: boolean;
  pinned?: boolean;
}

/**
 * Explicit column list, shared by every read. AGENTS.md forbids `SELECT *`:
 * a future column added to `images` must not silently leak into an API
 * response or a log line.
 */
const imageColumns = {
  id: images.id,
  key: images.key,
  url: images.url,
  contentType: images.contentType,
  sizeBytes: images.sizeBytes,
  expiresAt: images.expiresAt,
  pinned: images.pinned,
  createdAt: images.createdAt,
  updatedAt: images.updatedAt,
};

/** One builder for `count` and `findAll` so the total can never disagree with the rows. */
function buildFilter(options: ImageListFilters): SQL | undefined {
  const clauses = [
    options.expiring ? isNotNull(images.expiresAt) : undefined,
    options.pinned === undefined ? undefined : eq(images.pinned, options.pinned),
  ].filter((c): c is SQL => c !== undefined);
  return clauses.length ? and(...clauses) : undefined;
}

export class ImageRepository {
  async create(data: CreateImageData): Promise<ImageEntity> {
    const [created] = await db
      .insert(images)
      .values({
        key: data.key,
        url: data.url,
        contentType: data.contentType,
        sizeBytes: data.sizeBytes ?? null,
        expiresAt: data.expiresAt ?? null,
        pinned: data.pinned ?? false,
      })
      .returning(imageColumns);
    return created;
  }

  async findById(id: string): Promise<ImageEntity | null> {
    const [row] = await db.select(imageColumns).from(images).where(eq(images.id, id)).limit(1);
    return row ?? null;
  }

  async findByKey(key: string): Promise<ImageEntity | null> {
    const [row] = await db.select(imageColumns).from(images).where(eq(images.key, key)).limit(1);
    return row ?? null;
  }

  async findAll(options: ImageListFilters): Promise<{ images: ImageEntity[]; total: number }> {
    const limit = Math.min(options.limit || 20, 100);
    const offset = options.offset || 0;
    const filter = buildFilter(options);

    const [totalRow] = await db.select({ count: count() }).from(images).where(filter);
    const rows = await db
      .select(imageColumns)
      .from(images)
      .where(filter)
      .orderBy(desc(images.createdAt))
      .limit(limit)
      .offset(offset);

    return { images: rows, total: Number(totalRow?.count || 0) };
  }

  /**
   * Adoption path. `onConflictDoNothing` on `key` makes a second Sync over an
   * unchanged bucket a no-op, so sync is safe to re-run and never overwrites an
   * expiry or pin the operator already set. Returns how many rows were new.
   */
  async createMissing(rows: CreateImageData[]): Promise<number> {
    if (rows.length === 0) return 0;
    const inserted = await db
      .insert(images)
      .values(
        rows.map((row) => ({
          key: row.key,
          url: row.url,
          contentType: row.contentType,
          sizeBytes: row.sizeBytes ?? null,
          expiresAt: row.expiresAt ?? null,
          pinned: row.pinned ?? false,
        })),
      )
      .onConflictDoNothing({ target: images.key })
      .returning({ id: images.id });
    return inserted.length;
  }

  async update(
    id: string,
    patch: { expiresAt?: Date | null; pinned?: boolean },
  ): Promise<ImageEntity | null> {
    const values: Partial<typeof images.$inferInsert> = { updatedAt: new Date() };
    if (patch.expiresAt !== undefined) values.expiresAt = patch.expiresAt;
    if (patch.pinned !== undefined) values.pinned = patch.pinned;

    const [updated] = await db
      .update(images)
      .set(values)
      .where(eq(images.id, id))
      .returning(imageColumns);
    return updated ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await db
      .delete(images)
      .where(eq(images.id, id))
      .returning({ id: images.id });
    return deleted.length > 0;
  }
}

export const imageRepository = new ImageRepository();
```

- [ ] **Step 4: Run it and watch it pass**

Run: `bun test apps/api/src/repositories/image.repository.test.ts`
Expected: PASS, 12 assertions groups green.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/repositories/image.repository.ts apps/api/src/repositories/image.repository.test.ts
git commit -m "feat(005): image repository with explicit columns and shared filter"
```

---

## Task 4: `ImageService` — expiry, pin, delete, adopt

**Files:**
- Create: `apps/api/src/services/image.service.ts`
- Create: `apps/api/src/services/image.service.test.ts`

**Interfaces:**
- Consumes: `ImageRepository` (Task 3), `ImagePublic` (Task 1).
- Produces:
  ```ts
  export class ImageService {
    constructor(
      repo: ImageRepository = imageRepository,
      queue: Queue = getPushQueue(),
      storage: () => StorageDeleter & StorageLister =
        () => new BunS3Storage(readUploadConfig()),
    ) {}
    recordUpload(input: {
      key: string; url: string; contentType: string;
      size: number; expiresAt?: Date | null;
    }): Promise<ImageEntity>;
    listImages(options: ImageListFilters): Promise<{ images: ImagePublic[]; total: number }>;
    getImage(id: string): Promise<ImagePublic | null>;
    /** null clears the deadline AND removes the queued job. */
    setExpiry(id: string, expiresAt: Date | null): Promise<ImagePublic | null>;
    setPinned(id: string, pinned: boolean): Promise<ImagePublic | null>;
    /** 'missing' when the id is unknown; the route maps that to 404. */
    deleteImage(id: string): Promise<'missing' | 'deleted'>;
    syncFromBucket(): Promise<{ imported: number; total: number }>;
  }
  export const imageService: ImageService;
  ```
  Needs `StorageDeleter` / `StorageLister` / `BunS3Storage` / `readUploadConfig` from `upload.service.ts` — Step 0 below adds the first three (`readUploadConfig` already exists). Do **not** skip Step 0: the import will not resolve without it.

- [ ] **Step 0: Widen the storage seam in `upload.service.ts`**

`ImageService` and `ImageCleanupProcessor` both need to list and delete bucket objects, and `upload.service.ts` already owns the only `S3Client` in the codebase. Extend it before writing the service, so the service imports an existing module instead of creating a second one.

In `apps/api/src/services/upload.service.ts`, after the `StorageWriter` interface:

```ts
export interface StorageDeleter { deleteObject(key: string): Promise<void> }

export interface StoredObject {
  key: string;
  sizeBytes: number | null;
  contentType: string | null;
}

export interface StorageLister { listObjects(): Promise<StoredObject[]> }
```

Rename `class BunS3StorageWriter` → `export class BunS3Storage implements StorageWriter, StorageDeleter, StorageLister`, keep `putObject` unchanged, and add:

```ts
async deleteObject(key: string): Promise<void> { await this.client.delete(key); }

/**
 * Follows `nextContinuationToken` until the bucket is drained — MinIO's default
 * page is 1000 keys and the bucket is expected to outlive it. Bun's `list()`
 * content entries are typed without `type`, hence the cast: MinIO reports the
 * stored content type and it is the best source for an adopted row.
 */
async listObjects(): Promise<StoredObject[]> {
  const objects: StoredObject[] = [];
  let continuationToken: string | undefined;
  do {
    const page = await this.client.list({ limit: 1000, continuationToken });
    for (const item of page.contents ?? []) {
      objects.push({
        key: item.key,
        sizeBytes: typeof item.size === 'number' ? item.size : null,
        contentType: (item as { type?: string }).type ?? null,
      });
    }
    continuationToken = page.isTruncated ? page.nextContinuationToken : undefined;
  } while (continuationToken);
  return objects;
}
```

Export the URL builder beside `readUploadConfig`:

```ts
/**
 * `S3_PUBLIC_BASE_URL` when set, else the endpoint, with no trailing slash.
 * FCM and the iOS Notification Service Extension fetch this URL with no
 * credentials, so in anything but localhost dev it must be a public HTTPS base.
 * The result is frozen onto the row at write time so a later change to the env
 * var cannot rewrite the URL an old notification row already points at.
 */
export function buildPublicUrl(config: UploadConfig, key: string): string {
  const base = (config.publicBaseUrl || config.endpoint).replace(/\/+$/, '');
  return `${base}/${config.bucket}/${key}`;
}
```

Replace the inline base/return at the end of `uploadImage` with `return { url: buildPublicUrl(config, key) };` — that call site changes shape in Task 6, so keep the return type `{ url: string }` for now. Do **not** touch `putObject`, the validation block, or `StorageWriter` (Task 6 widens that).

- [ ] **Step 1: Run the upload suite before going further**

Run: `bun test apps/api/src/services/upload.service.test.ts`
Expected: PASS, unchanged — the existing fakes implement `StorageWriter` only, which is still one method.

- [ ] **Step 2: Write the failing test**

Create `apps/api/src/services/image.service.test.ts` with a fake repository and a fake queue. Assert on **job ids**, not on job counts, because a duplicate `jobId` is the bug this service exists to avoid.

```ts
import { describe, expect, it, beforeEach, mock } from 'bun:test';
import type { Queue } from 'bullmq';
import { ImageService } from './image.service';
import type { ImageEntity } from '../repositories/image.repository';
import type { StorageDeleter, StorageLister, StoredObject } from './upload.service';

type Row = ImageEntity;

const row = (over: Partial<Row> = {}): Row => ({
  id: '11111111-1111-4111-8111-111111111111',
  key: 'notifications/11111111-1111-4111-8111-111111111111.png',
  url: 'https://cdn.example.com/flarepush/notifications/11111111.png',
  contentType: 'image/png',
  sizeBytes: 100,
  expiresAt: null,
  pinned: false,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

function fakeRepo(initial: Row[] = []) {
  const rows = [...initial];
  const deletedIds: string[] = [];
  const updates: Array<{ id: string; patch: Record<string, unknown> }> = [];
  const repo = {
    create: mock(async (data: any) => {
      const created = row({
        ...data,
        id: `22222222-2222-4222-8222-00000000000${rows.length}`,
        expiresAt: data.expiresAt ?? null,
        pinned: data.pinned ?? false,
        sizeBytes: data.sizeBytes ?? null,
      });
      rows.push(created);
      return created;
    }),
    findById: mock(async (id: string) => rows.find((r) => r.id === id) ?? null),
    findByKey: mock(async (key: string) => rows.find((r) => r.key === key) ?? null),
    findAll: mock(async (o: any) => ({
      images: rows.slice(o.offset || 0, (o.offset || 0) + (o.limit || 20)),
      total: rows.length,
    })),
    createMissing: mock(async (incoming: any[]) => {
      let inserted = 0;
      for (const item of incoming) {
        if (rows.some((r) => r.key === item.key)) continue;
        rows.push(row({ ...item, id: `33333333-3333-4333-8333-00000000000${inserted}` }));
        inserted++;
      }
      return inserted;
    }),
    update: mock(async (id: string, patch: Record<string, unknown>) => {
      updates.push({ id, patch });
      const r = rows.find((x) => x.id === id);
      if (!r) return null;
      Object.assign(r, patch);
      return r;
    }),
    delete: mock(async (id: string) => {
      const i = rows.findIndex((x) => x.id === id);
      if (i < 0) return false;
      rows.splice(i, 1);
      deletedIds.push(id);
      return true;
    }),
  };
  return { repo, rows, deletedIds, updates };
}

function fakeQueue() {
  const added: Array<{ name: string; data: any; opts: any }> = [];
  const removed: string[] = [];
  const jobs = new Map<string, unknown>();
  const queue = {
    add: mock(async (name: string, data: any, opts: any) => {
      added.push({ name, data, opts });
      jobs.set(opts.jobId, true);
      return { id: opts.jobId };
    }),
    getJob: mock(async (id: string) => (jobs.has(id) ? { id, remove: async () => { jobs.delete(id); removed.push(id); } } : null)),
  } as unknown as Queue;
  return { queue, added, removed, jobs };
}

function fakeStorage(objects: StoredObject[] = []) {
  const deleted: string[] = [];
  const storage = {
    deleteObject: mock(async (key: string) => { deleted.push(key); }),
    listObjects: mock(async () => objects),
  } as unknown as StorageDeleter & StorageLister;
  return { storage, deleted };
}
```

Then the cases:

```ts
describe('ImageService', () => {
  let repoF: ReturnType<typeof fakeRepo>;
  let q: ReturnType<typeof fakeQueue>;

  beforeEach(() => {
    repoF = fakeRepo();
    q = fakeQueue();
  });

  const service = (storage = fakeStorage()) =>
    new ImageService(repoF.repo as any, q.queue, storage.storage);

  it('recordUpload with no expiry stores no deadline and queues no job', async () => {
    await service().recordUpload({ key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10 });
    expect(q.added).toHaveLength(0);
    expect(repoF.rows[0].expiresAt).toBeNull();
  });

  it('recordUpload with an expiry queues exactly one delete-image job keyed on the image id', async () => {
    const expiresAt = new Date(Date.now() + 3_600_000);
    const created = await service().recordUpload({
      key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10, expiresAt,
    });
    expect(q.added).toHaveLength(1);
    expect(q.added[0].name).toBe('delete-image');
    expect(q.added[0].opts.jobId).toBe(`image_${created.id}`);
    expect(q.added[0].data).toEqual({ imageId: created.id });
    expect(q.added[0].opts.delay).toBeGreaterThan(0);
  });

  it('a deadline already in the past schedules with delay 0, not a negative delay', async () => {
    const created = await service().recordUpload({
      key: 'k1', url: 'https://x/y', contentType: 'image/png', size: 10,
      expiresAt: new Date(Date.now() - 5_000),
    });
    expect(created.expiresAt).toBeInstanceOf(Date);
    expect(q.added[0].opts.delay).toBe(0);
  });
});

Then append the `setExpiry` / `setPinned` / `deleteImage` / `syncFromBucket` / read cases to the same `describe` block:

```ts
  it('setExpiry to null clears the column and removes the job', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    q = fakeQueue();
    await q.queue.add('delete-image', {}, { jobId: `image_${repoF.rows[0].id}` });

    const updated = await service().setExpiry(repoF.rows[0].id, null);
    expect(updated?.expiresAt).toBeNull();
    expect(q.removed).toEqual([`image_${repoF.rows[0].id}`]);
    expect(q.added).toHaveLength(0);
  });

  it('setExpiry to a new value removes the old job before adding the new one', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    q = fakeQueue();
    await q.queue.add('delete-image', {}, { jobId: `image_${repoF.rows[0].id}` });

    await service().setExpiry(repoF.rows[0].id, new Date(Date.now() + 7_200_000));
    // BullMQ ignores a duplicate jobId, so re-adding over the live delayed job
    // would leave the OLD deadline in force. Removal must happen first.
    expect(q.removed).toEqual([`image_${repoF.rows[0].id}`]);
    expect(q.added).toHaveLength(1);
    expect(q.added[0].opts.jobId).toBe(`image_${repoF.rows[0].id}`);
  });

  it('removing a job that is already gone is not an error', async () => {
    repoF = fakeRepo([row()]);
    q = fakeQueue();   // nothing queued
    await expect(service().setExpiry(repoF.rows[0].id, new Date(Date.now() + 3_600_000))).resolves.not.toThrow();
  });

  it('setExpiry on an unknown id returns null and touches neither rows nor the queue', async () => {
    expect(await service().setExpiry('00000000-0000-0000-0000-000000000000', null)).toBeNull();
    expect(q.removed).toHaveLength(0);
    expect(q.added).toHaveLength(0);
  });

  it('setPinned updates only the flag', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date('2030-01-01T00:00:00Z') })]);
    const updated = await service().setPinned(repoF.rows[0].id, true);
    expect(updated?.pinned).toBe(true);
    expect(updated?.expiresAt?.toISOString()).toBe('2030-01-01T00:00:00.000Z');
    expect(q.added).toHaveLength(0);
    expect(q.removed).toHaveLength(0);
  });

  it('deleteImage removes the job, then the object, then the row', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date(Date.now() + 60_000) })]);
    q = fakeQueue();
    await q.queue.add('delete-image', {}, { jobId: `image_${repoF.rows[0].id}` });
    const storage = fakeStorage();

    const result = await service(storage).deleteImage(repoF.rows[0].id);
    expect(result).toBe('deleted');
    expect(q.removed).toEqual([`image_${repoF.rows[0].id}`]);
    expect(storage.deleted).toEqual([repoF.rows[0].id ? 'notifications/11111111-1111-4111-8111-111111111111.png' : '']);
    expect(repoF.rows).toHaveLength(0);
  });

  it('deleteImage deletes a pinned image too — pinning exempts expiry, not an operator decision', async () => {
    repoF = fakeRepo([row({ pinned: true })]);
    q = fakeQueue();
    const storage = fakeStorage();
    expect(await service(storage).deleteImage(repoF.rows[0].id)).toBe('deleted');
    expect(storage.deleted).toHaveLength(1);
  });

  it('deleteImage on an unknown id is missing and deletes no object', async () => {
    const storage = fakeStorage();
    expect(await service(storage).deleteImage('00000000-0000-0000-0000-000000000000')).toBe('missing');
    expect(storage.deleted).toHaveLength(0);
  });

  it('syncFromBucket imports unknown keys as unmanaged and skips known ones', async () => {
    const known = row({ key: 'notifications/known.png', pinned: true, expiresAt: new Date('2030-01-01T00:00:00Z') });
    repoF = fakeRepo([known]);
    const storage = fakeStorage([
      { key: 'notifications/known.png', sizeBytes: 10 },
      { key: 'notifications/fresh.png', sizeBytes: 20 },
      { key: 'notifications/other.jpg', sizeBytes: 30 },
    ]);

    const result = await service(storage).syncFromBucket();
    expect(result.imported).toBe(2);
    expect(result.total).toBe(3);
    const fresh = repoF.rows.find((r) => r.key === 'notifications/fresh.png');
    expect(fresh?.expiresAt).toBeNull();
    expect(fresh?.pinned).toBe(false);
    expect(fresh?.url).toStartWith('https://');
    // The known row keeps its expiry and pin: sync never overwrites operator intent.
    expect(repoF.rows.find((r) => r.key === known.key)?.pinned).toBe(true);
  });

  it('syncFromBucket derives the content type from the key extension when S3 does not report one', async () => {
    repoF = fakeRepo();
    const storage = fakeStorage([{ key: 'notifications/a.webp' }]);
    await service(storage).syncFromBucket();
    expect(repoF.rows[0].contentType).toBe('image/webp');
  });

  it('syncFromBucket twice imports nothing the second time', async () => {
    repoF = fakeRepo();
    const storage = fakeStorage([{ key: 'notifications/a.png' }, { key: 'notifications/b.png' }]);
    expect((await service(storage).syncFromBucket()).imported).toBe(2);
    expect((await service(storage).syncFromBucket()).imported).toBe(0);
    expect(repoF.rows).toHaveLength(2);
  });

  it('syncFromBucket skips MinIO placeholder keys that are not images', async () => {
    repoF = fakeRepo();
    const storage = fakeStorage([{ key: 'minio.sys/config.json' }, { key: 'notifications/a.png' }]);
    const result = await service(storage).syncFromBucket();
    expect(result.total).toBe(1);
    expect(result.imported).toBe(1);
  });

  it('listImages and getImage serialise dates to ISO strings', async () => {
    repoF = fakeRepo([row({ expiresAt: new Date('2030-01-01T00:00:00Z') })]);
    const { images: list } = await service().listImages({ limit: 10 });
    expect(list[0].expiresAt).toBe('2030-01-01T00:00:00.000Z');
    expect(list[0].createdAt).toBe('2026-01-01T00:00:00.000Z');
    const one = await service().getImage(repoF.rows[0].id);
    expect(one?.sizeBytes).toBe(100);
    expect(await service().getImage('00000000-0000-0000-0000-000000000000')).toBeNull();
  });
```

- [ ] **Step 3: Run it and watch it fail**

Run: `bun test apps/api/src/services/image.service.test.ts`
Expected: FAIL — `Cannot find module './image.service'`.

- [ ] **Step 4: Implement the service**

Create `apps/api/src/services/image.service.ts`:

```ts
import type { Queue } from 'bullmq';
import type { ImagePublic } from '@flare/shared';
import { IMAGE_EXT_BY_MIME, IMAGE_MIME } from '@flare/shared';
import {
  imageRepository,
  type CreateImageData,
  type ImageEntity,
  type ImageListFilters,
} from '../repositories/image.repository';
import { getPushQueue } from '../workers/queue';
import { buildImageCleanupJobId } from '../workers/queue';
import {
  BunS3Storage,
  buildPublicUrl,
  readUploadConfig,
  type StorageDeleter,
  type StorageLister,
} from './upload.service';

const HOUR_MS = 3_600_000;

/** One mapper, used by every read path, so no response can miss a field. */
function toPublic(row: ImageEntity): ImagePublic {
  return {
    id: row.id,
    key: row.key,
    url: row.url,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    pinned: row.pinned,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const MIME_BY_EXTENSION = new Map<string, string>(
  IMAGE_MIME.map((mime) => [IMAGE_EXT_BY_MIME[mime], mime]),
);
```

`ImageService` itself. The narrow `ImageRepositoryLike` is what lets the test fake satisfy the dependency structurally, with no cast at the call site:

```ts
type ImageRepositoryLike = Pick<
  ImageRepository,
  'create' | 'findById' | 'findAll' | 'createMissing' | 'update' | 'delete'
>;

export class ImageService {
  constructor(
    private readonly repo: ImageRepositoryLike = imageRepository,
    private readonly queue: Queue = getPushQueue(),
    // A CLOSURE, not a value: upload.service.ts imports this module for the
    // singleton, and a value read here would be a TDZ error when this module is
    // the one being initialised.
    private readonly storage: () => StorageDeleter & StorageLister = () =>
      new BunS3Storage(readUploadConfig()),
  ) {}

  /**
   * Best-effort job removal. A job that already fired, or was removed with its
   * completed entry, must not fail the operator's request.
   */
  private async removeCleanupJob(imageId: string): Promise<void> {
    try {
      const job = await this.queue.getJob(buildImageCleanupJobId(imageId));
      await job?.remove();
    } catch {
      // Nothing to remove.
    }
  }

  private async scheduleCleanup(imageId: string, expiresAt: Date): Promise<void> {
    await this.queue.add(
      'delete-image',
      { imageId },
      {
        jobId: buildImageCleanupJobId(imageId),
        delay: Math.max(expiresAt.getTime() - Date.now(), 0),
      },
    );
  }

  async recordUpload(input: {
    key: string;
    url: string;
    contentType: string;
    size: number;
    expiresAt?: Date | null;
  }): Promise<ImageEntity> {
    const created = await this.repo.create({
      key: input.key,
      url: input.url,
      contentType: input.contentType,
      sizeBytes: input.size,
      expiresAt: input.expiresAt ?? null,
    });
    if (created.expiresAt) await this.scheduleCleanup(created.id, created.expiresAt);
    return created;
  }

  async listImages(options: ImageListFilters): Promise<{ images: ImagePublic[]; total: number }> {
    const { images, total } = await this.repo.findAll(options);
    return { images: images.map(toPublic), total };
  }

  async getImage(id: string): Promise<ImagePublic | null> {
    const row = await this.repo.findById(id);
    return row ? toPublic(row) : null;
  }

  async setExpiry(id: string, expiresAt: Date | null): Promise<ImagePublic | null> {
    const updated = await this.repo.update(id, { expiresAt });
    if (!updated) return null;
    // Remove BEFORE adding: BullMQ silently ignores a duplicate jobId, so
    // adding over a live delayed job would leave the old deadline in force.
    await this.removeCleanupJob(id);
    if (updated.expiresAt) await this.scheduleCleanup(id, updated.expiresAt);
    return toPublic(updated);
  }

  async setPinned(id: string, pinned: boolean): Promise<ImagePublic | null> {
    const updated = await this.repo.update(id, { pinned });
    return updated ? toPublic(updated) : null;
  }

  async deleteImage(id: string): Promise<'missing' | 'deleted'> {
    const row = await this.repo.findById(id);
    if (!row) return 'missing';
    await this.removeCleanupJob(id);
    // S3 DELETE is idempotent, so an object someone already removed is fine.
    await this.storage().deleteObject(row.key);
    await this.repo.delete(id);
    return 'deleted';
  }

  /**
   * Adopt what is already in the bucket. Never deletes and never overwrites:
   * an object removed behind our back leaves a stale row on purpose, so the
   * manager shows the operator a broken thumbnail instead of silently dropping
   * a deadline they set.
   */
  async syncFromBucket(): Promise<{ imported: number; total: number }> {
    const objects = await this.storage().listObjects();
    const config = readUploadConfig();

    const rows: CreateImageData[] = [];
    for (const object of objects) {
      const ext = object.key.split('.').pop()?.toLowerCase() ?? '';
      const mime = MIME_BY_EXTENSION.get(ext);
      // A bucket can hold more than notifications/ (MinIO writes its own config
      // keys there). Adopting a JSON config blob would put an unrenderable row
      // in the image grid.
      if (!mime || !object.key.startsWith('notifications/')) continue;
      rows.push({
        key: object.key,
        url: buildPublicUrl(config, object.key),
        contentType: object.contentType ?? mime,
        sizeBytes: object.sizeBytes ?? null,
      });
    }

    const imported = await this.repo.createMissing(rows);
    return { imported, total: rows.length };
  }
}

export const imageService = new ImageService();
```

- [ ] **Step 5: Run it and watch it pass**

Run: `bun test apps/api/src/services/image.service.test.ts`
Expected: PASS.

- [ ] **Step 6: Run the whole API unit suite**

Run: `bun test apps packages`
Expected: PASS — `upload.service.test.ts` is green because Step 0 only added methods, it changed no existing behaviour.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/services/image.service.ts apps/api/src/services/image.service.test.ts apps/api/src/services/upload.service.ts
git commit -m "feat(005): image service — expiry jobs, pin, delete, bucket adoption"
```

---

## Task 5: The cleanup worker and its job id

**Files:**
- Modify: `apps/api/src/workers/queue.ts`
- Create: `apps/api/src/workers/image-cleanup.ts`
- Modify: `apps/api/src/workers/push-worker.ts`
- Create: `apps/api/src/workers/image-cleanup.test.ts`

**Interfaces:**
- Consumes: `ImageRepository`, `StorageDeleter` (Tasks 3, 4/5).
- Produces:
  ```ts
  // queue.ts
  export function buildImageCleanupJobId(imageId: string): string;   // `image_<uuid>`

  // image-cleanup.ts
  export interface ImageCleanupPayload { imageId: string }
  export type ImageCleanupOutcome = {
    deleted: boolean; skipped: boolean; reason?: 'missing' | 'pinned';
  };
  export class ImageCleanupProcessor {
    constructor(repo = imageRepository, deleter: () => StorageDeleter = () => new BunS3Storage(readUploadConfig())) {}
    process(payload: ImageCleanupPayload): Promise<ImageCleanupOutcome>;
  }
  export const imageCleanupProcessor: ImageCleanupProcessor;

  // push-worker.ts
  export function routeJob(job: Job<PushJobPayload | ImageCleanupPayload>): Promise<unknown>;
  ```

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/workers/image-cleanup.test.ts`:

```ts
import { describe, expect, it, mock } from 'bun:test';
import { ImageCleanupProcessor } from './image-cleanup';
import { buildImageCleanupJobId } from './queue';
import type { ImageEntity } from '../repositories/image.repository';
import type { StorageDeleter } from '../services/upload.service';

const row = (over: Partial<ImageEntity> = {}): ImageEntity => ({
  id: '44444444-4444-4444-8444-444444444444',
  key: 'notifications/44444444-4444-4444-8444-444444444444.png',
  url: 'https://cdn.example.com/flarepush/notifications/44444444.png',
  contentType: 'image/png',
  sizeBytes: 10,
  expiresAt: new Date('2020-01-01T00:00:00Z'),
  pinned: false,
  createdAt: new Date('2020-01-01T00:00:00Z'),
  updatedAt: new Date('2020-01-01T00:00:00Z'),
  ...over,
});

function fakeRepo(rows: ImageEntity[]) {
  const updates: Array<{ id: string; patch: Record<string, unknown> }> = [];
  const deletedIds: string[] = [];
  return {
    updates,
    deletedIds,
    repo: {
      findById: mock(async (id: string) => rows.find((r) => r.id === id) ?? null),
      update: mock(async (id: string, patch: Record<string, unknown>) => {
        updates.push({ id, patch });
        const r = rows.find((x) => x.id === id);
        if (!r) return null;
        Object.assign(r, patch);
        return r;
      }),
      delete: mock(async (id: string) => {
        const i = rows.findIndex((x) => x.id === id);
        if (i < 0) return false;
        rows.splice(i, 1);
        deletedIds.push(id);
        return true;
      }),
    } as any,
  };
}

function fakeDeleter(fail = false) {
  const deleted: string[] = [];
  const deleter = {
    deleteObject: mock(async (key: string) => {
      if (fail) throw new Error('minio unreachable');
      deleted.push(key);
    }),
  } as unknown as StorageDeleter;
  return { deleter, deleted };
}

describe('buildImageCleanupJobId', () => {
  it('prefixes the image id and never uses a colon', () => {
    // BullMQ only tolerates ':' inside a custom id that has exactly three
    // segments, so a colon anywhere here silently breaks job removal.
    expect(buildImageCleanupJobId('abc')).toBe('image_abc');
    expect(buildImageCleanupJobId('abc')).not.toContain(':');
  });

  it('is stable, so a rescheduled expiry replaces the same job', () => {
    expect(buildImageCleanupJobId('x')).toBe(buildImageCleanupJobId('x'));
  });
});

describe('ImageCleanupProcessor', () => {
  it('deletes the object and the row when the deadline has passed', async () => {
    const rows = [row()];
    const f = fakeRepo(rows);
    const s = fakeDeleter();

    const outcome = await new ImageCleanupProcessor(f.repo, () => s.deleter).process({
      imageId: rows[0].id,
    });

    expect(outcome).toEqual({ deleted: true, skipped: false });
    expect(s.deleted).toEqual(['notifications/44444444-4444-4444-8444-444444444444.png']);
    expect(f.deletedIds).toEqual([rows[0].id]);
  });

  it('keeps a pinned image and CLEARS its expiry so unpinning cannot resurrect a spent deadline', async () => {
    const rows = [row({ pinned: true })];
    const f = fakeRepo(rows);
    const s = fakeDeleter();

    const outcome = await new ImageCleanupProcessor(f.repo, () => s.deleter).process({
      imageId: rows[0].id,
    });

    expect(outcome).toEqual({ deleted: false, skipped: true, reason: 'pinned' });
    expect(s.deleted).toHaveLength(0);
    expect(f.deletedIds).toHaveLength(0);
    expect(f.updates).toEqual([{ id: rows[0].id, patch: { expiresAt: null } }]);
  });

  it('no-ops when the row is gone, leaving the object alone', async () => {
    // `bun run db:clean` deletes rows but not objects. A job still sitting in
    // Redis when that happens must not remove an object clean left behind.
    const f = fakeRepo([]);
    const s = fakeDeleter();

    const outcome = await new ImageCleanupProcessor(f.repo, () => s.deleter).process({
      imageId: '00000000-0000-0000-0000-000000000000',
    });

    expect(outcome).toEqual({ deleted: false, skipped: true, reason: 'missing' });
    expect(s.deleted).toHaveLength(0);
    expect(f.deletedIds).toHaveLength(0);
  });

  it('leaves the row behind when S3 fails, so BullMQ can retry and the manager can show it', async () => {
    const rows = [row()];
    const f = fakeRepo(rows);
    const s = fakeDeleter(true);

    await expect(
      new ImageCleanupProcessor(f.repo, () => s.deleter).process({ imageId: rows[0].id }),
    ).rejects.toThrow('minio unreachable');
    expect(rows).toHaveLength(1);
  });

  it('deletes the row even though the object was already gone (S3 DELETE is idempotent)', async () => {
    const rows = [row()];
    const f = fakeRepo(rows);
    const deleter = { deleteObject: mock(async () => {}) } as unknown as StorageDeleter;

    await new ImageCleanupProcessor(f.repo, () => deleter).process({ imageId: rows[0].id });
    expect(f.deletedIds).toEqual([rows[0].id]);
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `bun test apps/api/src/workers/image-cleanup.test.ts`
Expected: FAIL — no export `buildImageCleanupJobId`, no module `./image-cleanup`.

- [ ] **Step 3: Add the job id**

In `apps/api/src/workers/queue.ts`, next to `buildPushJobId`, add:

```ts
/**
 * `image_<id>`. The `_` separator is the same rule as `buildPushJobId` and for
 * the same reason: BullMQ only tolerates `:` inside a custom job id that has
 * exactly three segments, so a colon would silently break `job.remove()`.
 */
export function buildImageCleanupJobId(imageId: string): string {
  return `image_${imageId}`;
}
```

- [ ] **Step 4: Implement the processor**

Create `apps/api/src/workers/image-cleanup.ts`:

```ts
import type { ImageEntity } from '../repositories/image.repository';
import { imageRepository } from '../repositories/image.repository';
import {
  BunS3Storage,
  readUploadConfig,
  type StorageDeleter,
} from '../services/upload.service';

/** The `delete-image` job payload. Rides the existing push-send queue. */
export interface ImageCleanupPayload {
  imageId: string;
}

export type ImageCleanupOutcome = {
  deleted: boolean;
  skipped: boolean;
  reason?: 'missing' | 'pinned';
};

type CleanupRepo = Pick<typeof imageRepository, 'findById' | 'update' | 'delete'>;

/**
 * Runs when an image's armed deadline elapses.
 *
 * The row is re-read at fire time, mirroring how PushWorkerProcessor re-reads
 * notification status: the operator may have cancelled the expiry, pinned the
 * image or deleted the row in the hours since the job was queued, and the
 * decision must be made against the row as it is NOW, not as it was when the
 * job was scheduled.
 */
export class ImageCleanupProcessor {
  constructor(
    private readonly repo: CleanupRepo = imageRepository,
    // A closure, for the same module-cycle reason as in upload.service.ts.
    private readonly deleter: () => StorageDeleter = () =>
      new BunS3Storage(readUploadConfig()),
  ) {}

  async process(payload: ImageCleanupPayload): Promise<ImageCleanupOutcome> {
    const row: ImageEntity | null = await this.repo.findById(payload.imageId);
    if (!row) return { deleted: false, skipped: true, reason: 'missing' };

    if (row.pinned) {
      // Clearing the deadline, not just skipping, is load-bearing: if we only
      // skipped, unpinning later would leave a deadline that has already
      // elapsed and the image would vanish on the next sync of that instant.
      await this.repo.update(row.id, { expiresAt: null });
      return { deleted: false, skipped: true, reason: 'pinned' };
    }

    // A failed S3 delete must throw so BullMQ retries it (attempts: 3,
    // exponential backoff). The row stays either way, so the manager still
    // shows the image with a deadline in the past.
    await this.deleter().deleteObject(row.key);
    await this.repo.delete(row.id);
    return { deleted: true, skipped: false };
  }
}

export const imageCleanupProcessor = new ImageCleanupProcessor();
```

- [ ] **Step 5: Run it and watch it pass**

Run: `bun test apps/api/src/workers/image-cleanup.test.ts`
Expected: PASS.

- [ ] **Step 6: Route the job by name**

In `apps/api/src/workers/push-worker.ts`, import `imageCleanupProcessor` and `ImageCleanupPayload`, add the exported dispatcher, and use it in the worker:

```ts
/**
 * One queue, two job names. A separate `image-cleanup` queue would need a
 * second Redis connection, a second worker boot and a new row in the isolation
 * contract in config/queue-config.ts — all to move single-object DELETEs that
 * finish in milliseconds.
 */
export function routeJob(job: Job<PushJobPayload | ImageCleanupPayload>): Promise<unknown> {
  return job.name === 'delete-image'
    ? imageCleanupProcessor.process(job.data as ImageCleanupPayload)
    : pushWorkerProcessor.processPushJob(job.data as PushJobPayload);
}
```

Change the worker body from `async job => pushWorkerProcessor.processPushJob(job.data)` to `async job => routeJob(job)` and widen the generic to `Worker<PushJobPayload | ImageCleanupPayload>` (or leave the generic off — `Job` is what `routeJob` accepts).

`apps/api/src/config/queue-config.ts` stays untouched.

- [ ] **Step 7: Verify nothing regressed**

Run: `bun test apps packages && bun run typecheck`
Expected: PASS. `image.service.test.ts` (Task 4) still passes — the storage primitives it imports landed in Task 4 Step 0.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/workers
git commit -m "feat(005): delete-image job on the push queue"
```

---

## Task 6: Uploads record a row and honour an expiry

**Files:**
- Modify: `apps/api/src/services/upload.service.ts`
- Modify: `apps/api/src/routes/upload.ts`
- Modify: `apps/api/src/services/upload.service.test.ts`

**Interfaces:**
- Consumes: `imageService.recordUpload` (Task 4), `UploadImageExpiryFieldSchema` (Task 1), `buildPublicUrl`, `BunS3Storage` (Task 4 Step 0).
- Produces:
  ```ts
  // upload.service.ts
  export class UploadService {
    constructor(
      writer?: StorageWriter,
      config?: UploadConfig,
      images: () => ImageService = () => imageService,
    ) {}
    uploadImage(file: UploadedFile, options?: { expiresInHours?: number }): Promise<{ url: string; image: ImageEntity }>;
  }
  ```
  `UploadImageResponseSchema` becomes `{ url, image: ImagePublic }`.

- [ ] **Step 1: Write the failing tests**

Append to `apps/api/src/services/upload.service.test.ts`:

```ts
describe('UploadService with an images row', () => {
  function makeRecordingWriter() {
    const deleted: string[] = [];
    const writer: StorageWriter & StorageDeleter = {
      putObject: mock(async () => {}),
      deleteObject: mock(async (key: string) => { deleted.push(key); }),
    };
    return { writer, deleted };
  }

  const createdRow = (over: Record<string, unknown> = {}) => ({
    id: '55555555-5555-4555-8555-555555555555',
    key: '', url: '', contentType: 'image/png', sizeBytes: 4,
    expiresAt: null as Date | null, pinned: false,
    createdAt: new Date(), updatedAt: new Date(), ...over,
  });

  it('returns the created row alongside the url', async () => {
    const { writer } = makeRecordingWriter();
    const images = { recordUpload: mock(async (i: any) => createdRow(i)) } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    const res = await service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 });
    expect(res.image.id).toBe('55555555-5555-4555-8555-555555555555');
    expect(res.url).toStartWith('https://s3.example.com/flarepush/notifications/');
  });

  it('forwards expiresInHours as an absolute deadline', async () => {
    const { writer } = makeRecordingWriter();
    const images = { recordUpload: mock(async (i: any) => createdRow(i)) } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    const before = Date.now();
    await service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 }, { expiresInHours: 6 });

    const call = (images.recordUpload as any).mock.calls[0][0];
    expect(call.expiresAt).toBeInstanceOf(Date);
    expect(call.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 6 * 3_600_000 - 1000);
    expect(call.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 6 * 3_600_000);
  });

  it('passes expiresAt null when no interval is chosen, so the image is kept forever', async () => {
    const { writer } = makeRecordingWriter();
    const images = { recordUpload: mock(async (i: any) => createdRow(i)) } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    await service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 });
    expect((images.recordUpload as any).mock.calls[0][0].expiresAt).toBeNull();
  });

  it('deletes the object and throws UPLOAD_FAILED when the row insert fails', async () => {
    // An orphaned object is invisible until someone runs Sync, which is a worse
    // failure than a failed upload the operator can see and retry.
    const { writer, deleted } = makeRecordingWriter();
    const putKeys: string[] = [];
    (writer.putObject as any).mockImplementation = async (key: string) => { putKeys.push(key); };
    const images = { recordUpload: mock(async () => { throw new Error('unique violation'); }) } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);

    await expect(
      service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/png', size: 1 }),
    ).rejects.toBeInstanceOf(UploadFailedError);
    expect(deleted).toEqual(putKeys);
    expect(deleted).toHaveLength(1);
    expect(deleted[0]).toMatch(/^notifications\/[0-9a-f-]{36}\.png$/);
  });

  it('still validates mime and size before touching S3 or the database', async () => {
    const { writer } = makeRecordingWriter();
    const images = { recordUpload: mock(async () => createdRow()) } as unknown as ImageService;
    const service = new UploadService(writer, testConfig, () => images);
    await expect(
      service.uploadImage({ bytes: new Uint8Array([1]), contentType: 'image/gif', size: 1 }, { expiresInHours: 24 }),
    ).rejects.toBeInstanceOf(UploadValidationError);
  });
});
```

Add to the imports at the top of that file: `type ImageService` from `./image.service`, `type ImageEntity` from `../repositories/image.repository`, `type StorageDeleter` from `./upload.service`. The existing `makeWriter()` must gain a `deleteObject` member so it still satisfies `StorageWriter` after the interface change in Step 3.

- [ ] **Step 2: Run it and watch it fail**

Run: `bun test apps/api/src/services/upload.service.test.ts`
Expected: FAIL — `UploadService` takes 2 constructor arguments and `res.image` is undefined.

- [ ] **Step 3: Add `deleteObject` to `StorageWriter`**

In `upload.service.ts`:

```ts
/**
 * Writing AND removing, because a successful write with a failed row insert has
 * to be undone. Split into two interfaces for test doubles, but the default
 * BunS3Storage implements all of it.
 */
export interface StorageWriter {
  putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  deleteObject(key: string): Promise<void>;
}
```

- [ ] **Step 4: Wire the row into `uploadImage`**

Replace the body of `uploadImage` from the `const writer = ...` line to the end:

```ts
    const config = this.config ?? readUploadConfig();
    const ext = IMAGE_EXT_BY_MIME[file.contentType];
    const key = `notifications/${crypto.randomUUID()}.${ext}`;
    const writer = this.writer ?? new BunS3Storage(config);

    try {
      await writer.putObject(key, file.bytes, file.contentType);
    } catch {
      throw new UploadFailedError('Image upload failed, please retry');
    }

    const url = buildPublicUrl(config, key);
    const expiresAt =
      options.expiresInHours === undefined
        ? null
        : new Date(Date.now() + options.expiresInHours * 3_600_000);

    try {
      const image = await this.images().recordUpload({
        key,
        url,
        contentType: file.contentType,
        size: file.size,
        expiresAt,
      });
      return { url, image };
    } catch {
      // Roll the object back. An orphan in the bucket is invisible until
      // someone runs Sync; a 500 the operator sees and retries is not.
      await writer.deleteObject(key).catch(() => {});
      throw new UploadFailedError('Image upload failed, please retry');
    }
```

Signature becomes:
```ts
  async uploadImage(
    file: UploadedFile,
    options: { expiresInHours?: number } = {},
  ): Promise<{ url: string; image: ImageEntity }> {
```

Constructor gains the third parameter, with the comment that keeps the module cycle safe:
```ts
  constructor(
    private writer?: StorageWriter,
    private config?: UploadConfig,
    // A closure, not a value: image.service.ts imports this module for
    // BunS3Storage, and reading the singleton here at module-eval time would be
    // a TDZ error whenever this module is the one being initialised.
    private images: () => ImageService = () => imageService,
  ) {}
```

Add `import { imageService, type ImageService } from './image.service';` and `import type { ImageEntity } from '../repositories/image.repository';`.

- [ ] **Step 5: Run it and watch it pass**

Run: `bun test apps/api/src/services/upload.service.test.ts`
Expected: PASS, including the 7 pre-existing cases.

- [ ] **Step 6: Accept the optional multipart field**

In `apps/api/src/routes/upload.ts`, import `UploadImageExpiryFieldSchema` and add this block to the handler, after `file` is confirmed to be a `File` and before the `uploadImage` call.

An EMPTY field means omitted, not zero: `Number('') === 0` would arm an immediate deletion for a request that never asked for one. Anything else must be a whole number inside `IMAGE_CLEANUP_PRESET_HOURS`, so the API and the composer's dropdown can never disagree.

```ts
    const rawExpiry = form?.get('expiresInHours');
    let expiresInHours: number | undefined;
    if (typeof rawExpiry === 'string' && rawExpiry.trim() !== '') {
      const parsed = UploadImageExpiryFieldSchema.safeParse(Number(rawExpiry.trim()));
      if (!parsed.success) {
        return validationError(set, 'Invalid image cleanup interval', parsed.error.issues);
      }
      expiresInHours = parsed.data;
    }
```

Then:
```ts
    const result = await uploadService.uploadImage(
      { bytes, contentType: file.type, size: bytes.byteLength },
      { expiresInHours },
    );
```

Copy the local `validationError` helper from `apps/api/src/routes/templates.ts` into `upload.ts` (this is now its second call site; the third, `images.ts`, arrives in Task 7 and the helpers get extracted then, not before).

- [ ] **Step 7: Verify**

Run: `bun test apps packages && bun run typecheck`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/services/upload.service.ts apps/api/src/services/upload.service.test.ts apps/api/src/routes/upload.ts
git commit -m "feat(005): uploads record an images row and accept an optional expiry"
```

---

## Task 7: `/images` routes

**Files:**
- Create: `apps/api/src/routes/images.ts`
- Modify: `apps/api/src/index.ts`
- Create: `apps/api/src/routes/images.test.ts`
- Create: `apps/api/src/routes/http-errors.ts` (extracted helpers — see Step 1)

**Interfaces:**
- Consumes: `imageService` (Task 4), `UpdateImageBodySchema` (Task 1), `ImageIdParamsSchema` shape from `templates.ts`.
- Produces (all under `/api/v1`, all behind `authPlugin`):
  ```
  GET    /images?limit&offset&expiring&pinned   → 200 { images: ImagePublic[], total }
  GET    /images/:id                           → 200 { image } | 404
  PATCH  /images/:id                           → 200 { image }
  DELETE /images/:id                           → 200 { deleted: true }
  POST   /images/sync                          → 200 { imported, total }
  ```

- [ ] **Step 1: Extract the three error helpers**

Create `apps/api/src/routes/http-errors.ts` with the `validationError`, `notFound` and `internalError` helpers copied verbatim from `routes/templates.ts`, each generalised from "template" to "resource":

```ts
import type { Set } from 'elysia';

export interface ValidationIssue {
  path?: Array<string | number>;
  message?: string;
  [key: string]: unknown;
}

/** 422. Shape is fixed by AGENTS.md: `{ error: { code, message, issues } }`. */
export function validationError(set: Set, message: string, issues?: ValidationIssue[]): void {
  set.status = 422;
  set.body = { error: { code: 'VALIDATION_ERROR', message, ...(issues ? { issues } : {}) } };
}

export function notFound(set: Set, resource: string, id: string): void {
  set.status = 404;
  set.body = { error: { code: 'NOT_FOUND', message: `${resource} with ID "${id}" was not found` } };
}

export function internalError(set: Set): void {
  set.status = 500;
  set.body = { error: { code: 'INTERNAL_ERROR', message: 'Failed to process image request' } };
}
```

Then in `routes/templates.ts`, delete the three local helpers and import these instead. In `routes/upload.ts`, delete the helper Task 6 added and import this one. Fix any message drift with a `grep -rn "Failed to process template request" apps/api` — the template routes must keep saying "template".

Run: `bun test apps packages` — Expected: green. Then:

```bash
git add apps/api/src/routes
git commit -m "refactor(005): share the 422/404/500 helpers across routes"
```

- [ ] **Step 2: Write the failing integration test**

Create `apps/api/src/routes/images.test.ts`, following `notifications-schedule.test.ts` for the login setup:

```ts
import { describe, expect, it, beforeAll, afterAll } from 'bun:test';
import { app } from '../index';
import { db, users, images } from '../db';
import { imageRepository } from '../repositories/image.repository';
import { eq } from 'drizzle-orm';

const adminEmail = 'image-admin@flarepush.internal';
const adminPassword = 'AdminPassword123!';
let authToken = '';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${authToken}`,
});

const call = (path: string, init: RequestInit = {}) =>
  app.handle(new Request(`http://localhost/api/v1${path}`, init));

let createdId = '';

beforeAll(async () => {
  const existing = await db.select().from(users).where(eq(users.email, adminEmail));
  if (existing.length === 0) {
    const hash = await Bun.password.hash(adminPassword);
    await db.insert(users).values({ email: adminEmail, passwordHash: hash, role: 'admin' });
  }
  const res = await call('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  authToken = (await res.json()).token;
});

afterAll(async () => {
  if (createdId) await db.delete(images).where(eq(images.id, createdId));
  // NO `pool.end()` here — see Task 3.
});

describe('GET /api/v1/images', () => {
  it('is 401 without a token', async () => {
    const res = await call('/images');
    expect(res.status).toBe(401);
  });

  it('lists images with a total', async () => {
    const res = await call('/images?limit=5', { headers: authHeaders() });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.images)).toBe(true);
    expect(typeof body.total).toBe('number');
  });
});

describe('POST/PATCH/DELETE /api/v1/images', () => {
  it('creates through the repository, then finds, patches and deletes it', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes.png',
      contentType: 'image/png',
      sizeBytes: 12,
    });
    createdId = created.id;

    const got = await call(`/images/${created.id}`, { headers: authHeaders() });
    expect(got.status).toBe(200);
    expect((await got.json()).image.key).toBe(created.key);

    const patched = await call(`/images/${created.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ pinned: true }),
    });
    expect(patched.status).toBe(200);
    expect((await patched.json()).image.pinned).toBe(true);

    const removed = await call(`/images/${created.id}`, { method: 'DELETE', headers: authHeaders() });
    expect(removed.status).toBe(200);
    expect((await removed.json()).deleted).toBe(true);
    createdId = '';
  });

  it('404s on an unknown id for GET, PATCH and DELETE', async () => {
    const missing = '00000000-0000-0000-0000-000000000000';
    for (const init of [
      { headers: authHeaders() },
      { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ pinned: false }) },
      { method: 'DELETE', headers: authHeaders() },
    ]) {
      const res = await call(`/images/${missing}`, init);
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe('NOT_FOUND');
    }
  });

  it('422s on a non-uuid id', async () => {
    const res = await call('/images/not-a-uuid', { headers: authHeaders() });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('422s a malformed expiresAt, a non-boolean pinned and an empty body', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-bad-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes-bad.png',
      contentType: 'image/png',
    });
    createdId = created.id;

    for (const body of [{ expiresAt: 'tomorrow' }, { pinned: 'yes' }, {}]) {
      const res = await call(`/images/${created.id}`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body),
      });
      expect(res.status).toBe(422);
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('422s an unknown field so a mis-cased expiresat is not silently ignored', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-typo-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes-typo.png',
      contentType: 'image/png',
    });
    createdId = created.id;
    const res = await call(`/images/${created.id}`, {
      method: 'PATCH', headers: authHeaders(),
      body: JSON.stringify({ expiresat: '2030-01-01T00:00:00.000Z' }),
    });
    expect(res.status).toBe(422);
  });

  it('clears an expiry with an explicit null', async () => {
    const created = await imageRepository.create({
      key: `notifications/routes-clear-${Date.now()}.png`,
      url: 'https://cdn.example.com/flarepush/routes-clear.png',
      contentType: 'image/png',
      expiresAt: new Date('2030-01-01T00:00:00Z'),
    });
    createdId = created.id;
    const res = await call(`/images/${created.id}`, {
      method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ expiresAt: null }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).image.expiresAt).toBeNull();
  });

  it('401s POST /images/sync without a token', async () => {
    const res = await call('/images/sync', { method: 'POST' });
    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 3: Run it and watch it fail**

Run: `bun test apps/api/src/routes/images.test.ts`
Expected: FAIL — 404 on every route (nothing is mounted at `/images`).

- [ ] **Step 4: Implement the routes**

Create `apps/api/src/routes/images.ts`:

```ts
import { Elysia, t } from 'elysia';
import { z } from 'zod';
import { UpdateImageBodySchema } from '@flare/shared';
import { imageService } from '../services/image.service';
import { authPlugin } from '../plugins/auth';
import { internalError, notFound, validationError } from './http-errors';

const ImageIdParamsSchema = z.object({ id: z.string().uuid('Invalid image ID') });

/** `?expiring=true` means "has an armed deadline". Anything else is unfiltered. */
const parseBoolean = (raw: unknown): boolean | undefined => {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (raw === true || raw === 'true') return true;
  if (raw === false || raw === 'false') return false;
  return undefined;
};

export const imageRoutes = new Elysia({ prefix: '/images' })
  .use(authPlugin)

  .get('/', async ({ query, set }) => {
    try {
      const limit = query.limit ? Number.parseInt(String(query.limit), 10) : 20;
      const offset = query.offset ? Number.parseInt(String(query.offset), 10) : 0;
      const result = await imageService.listImages({
        limit: Number.isFinite(limit) ? limit : 20,
        offset: Number.isFinite(offset) ? offset : 0,
        expiring: parseBoolean(query.expiring),
        pinned: parseBoolean(query.pinned),
      });
      return result;
    } catch {
      internalError(set);
    }
  })

  .get('/:id', async ({ params, set }) => {
    const parsed = ImageIdParamsSchema.safeParse(params);
    if (!parsed.success) return validationError(set, 'Invalid image id', parsed.error.issues);
    try {
      const image = await imageService.getImage(parsed.data.id);
      if (!image) return notFound(set, 'Image', parsed.data.id);
      return { image };
    } catch {
      internalError(set);
    }
  })

  .patch('/:id', async ({ params, body, set }) => {
    const parsedId = ImageIdParamsSchema.safeParse(params);
    if (!parsedId.success) return validationError(set, 'Invalid image id', parsedId.error.issues);
    const parsedBody = UpdateImageBodySchema.safeParse(body);
    if (!parsedBody.success) return validationError(set, 'Invalid image update', parsedBody.error.issues);
    // An empty PATCH is a client bug worth surfacing, not a silent 200.
    if (Object.keys(parsedBody.data).length === 0) {
      return validationError(set, 'Empty update payload', []);
    }

    try {
      const { expiresAt, pinned } = parsedBody.data;
      // One route for both fields: apply the expiry and the pin, then read the
      // row back once so the response can never disagree with what was stored.
      let image = await imageService.getImage(parsedId.data.id);
      if (!image) return notFound(set, 'Image', parsedId.data.id);
      if (expiresAt !== undefined) {
        image = await imageService.setExpiry(image.id, expiresAt ? new Date(expiresAt) : null);
      }
      if (pinned !== undefined) {
        image = await imageService.setPinned(image.id, pinned);
      }
      if (!image) return notFound(set, 'Image', parsedId.data.id);
      return { image };
    } catch {
      internalError(set);
    }
  })

  .delete('/:id', async ({ params, set }) => {
    const parsed = ImageIdParamsSchema.safeParse(params);
    if (!parsed.success) return validationError(set, 'Invalid image id', parsed.error.issues);
    try {
      const result = await imageService.deleteImage(parsed.data.id);
      if (result === 'missing') return notFound(set, 'Image', parsed.data.id);
      return { deleted: true };
    } catch {
      internalError(set);
    }
  })

  // Only POST reaches this path; `GET/PATCH/DELETE /images/:id` are separate
  // methods, so `sync` cannot be captured by the `:id` wildcard.
  .post('/sync', async ({ set }) => {
    try {
      return await imageService.syncFromBucket();
    } catch {
      internalError(set);
    }
  });
```

- [ ] **Step 5: Mount the routes**

In `apps/api/src/index.ts`, add `import { imageRoutes } from './routes/images';` and `.use(imageRoutes)` after `.use(uploadRoutes)` inside the `/api/v1` group.

- [ ] **Step 6: Run it and watch it pass**

Run: `bun test apps/api/src/routes/images.test.ts`
Expected: PASS.

Note: the sync test asserts 401 only, so no test ever reaches MinIO.

- [ ] **Step 7: Verify the whole gate**

Run: `bun run typecheck && bun test apps packages && bun run lint`
Expected: all green.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/routes apps/api/src/index.ts
git commit -m "feat(005): /images CRUD and bucket sync endpoints"
```

---

## Task 8: Frontend library data layer

**Files:**
- Create: `apps/web/src/entities/image/api.ts`
- Create: `apps/web/src/entities/image/model.ts`
- Create: `apps/web/src/entities/image/model.test.ts`
- Create: `apps/web/src/entities/image/index.ts`
- Create: `apps/web/src/features/manage-images/index.ts`

**Interfaces:**
- Consumes: `ImagePublic`, `UpdateImageBody` (Task 1).
- Produces:
  ```ts
  // entities/image/api.ts
  fetchImages(params?: { limit?: number; offset?: number; expiring?: boolean; pinned?: boolean }):
    Promise<{ images: ImagePublic[]; total: number }>;
  fetchImageById(id: string): Promise<ImagePublic>;
  updateImage(id: string, input: UpdateImageBody): Promise<ImagePublic>;   // returns `.image`
  deleteImage(id: string): Promise<{ deleted: true }>;
  syncImages(): Promise<{ imported: number; total: number }>;

  // entities/image/model.ts
  expiresInHoursToIso(hours: number, from?: Date): string;
  isExpiringSoon(expiresAt: string | null, withinHours?: number, now?: Date): boolean;
  formatImageSize(bytes: number | null): string;
  imageExpiresLabelArgs(image: ImagePublic, locale: string): 'never' | { hours: number };

  // features/manage-images
  useImageActions(): {
    pendingIds: Ref<Set<string>>;
    errorMessage: Ref<string>;
    setExpiry(id: string, expiresInHours: number | null): Promise<ImagePublic | null>;
    togglePin(image: ImagePublic): Promise<ImagePublic | null>;
    remove(image: ImagePublic): Promise<boolean>;
    sync(): Promise<{ imported: number; total: number } | null>;
  }
  ```

- [ ] **Step 1: Write the failing model test**

Create `apps/web/src/entities/image/model.test.ts` (`bun test apps packages` picks it up; the model is pure and needs no Nuxt runtime):

```ts
import { describe, expect, it } from 'bun:test';
import { expiresInHoursToIso, formatImageSize, imageExpiresLabelArgs, isExpiringSoon } from './model';

const at = (iso: string) => new Date(iso);

describe('expiresInHoursToIso', () => {
  it('adds exactly the requested hours', () => {
    const base = at('2026-04-01T00:00:00.000Z');
    expect(expiresInHoursToIso(6, base)).toBe('2026-04-01T06:00:00.000Z');
    expect(expiresInHoursToIso(168, base)).toBe('2026-04-08T00:00:00.000Z');
  });

  it('accepts 0, which the API rejects — the helper stays arithmetic-only', () => {
    expect(expiresInHoursToIso(0, at('2026-04-01T00:00:00.000Z'))).toBe('2026-04-01T00:00:00.000Z');
  });
});

describe('isExpiringSoon', () => {
  const now = at('2026-04-01T00:00:00.000Z');

  it('is false when no deadline is armed', () => {
    expect(isExpiringSoon(null, 24, now)).toBe(false);
  });

  it('is true within the window and false outside it', () => {
    expect(isExpiringSoon('2026-04-01T23:00:00.000Z', 24, now)).toBe(true);
    expect(isExpiringSoon('2026-04-02T01:00:00.000Z', 24, now)).toBe(false);
  });

  it('is true for a deadline that has already passed, so an overdue image reads as urgent', () => {
    expect(isExpiringSoon('2026-03-31T00:00:00.000Z', 24, now)).toBe(true);
  });

  it('ignores an unparseable value instead of rendering NaN', () => {
    expect(isExpiringSoon('not-a-date', 24, now)).toBe(false);
  });
});

describe('formatImageSize', () => {
  it('is a dash when the size is unknown, as it is for every adopted row', () => {
    expect(formatImageSize(null)).toBe('—');
  });

  it('renders bytes, KB and MB without decimals', () => {
    expect(formatImageSize(512)).toBe('512 B');
    expect(formatImageSize(2048)).toBe('2 KB');
    expect(formatImageSize(1_048_576)).toBe('1 MB');
  });
});

describe('imageExpiresLabelArgs', () => {
  const image = (expiresAt: string | null) => ({ expiresAt } as never);
  const now = at('2026-04-01T00:00:00.000Z');

  it("is 'never' when no deadline is armed", () => {
    expect(imageExpiresLabelArgs(image(null), now)).toBe('never');
  });

  it("is 'never' for an unparseable deadline, not { hours: NaN }", () => {
    expect(imageExpiresLabelArgs(image('tomorrow'), now)).toBe('never');
  });

  it('rounds a future deadline up to whole hours', () => {
    expect(imageExpiresLabelArgs(image('2026-04-01T05:30:00.000Z'), now)).toEqual({ hours: 6 });
  });

  it('floors an elapsed deadline at 0 so the card never shows negative hours', () => {
    expect(imageExpiresLabelArgs(image('2026-03-31T00:00:00.000Z'), now)).toEqual({ hours: 0 });
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `bun test apps/web/src/entities/image/model.test.ts`
Expected: FAIL — no such module.

- [ ] **Step 3: Implement the api module**

Create `apps/web/src/entities/image/api.ts`:

```ts
import type { ImagePublic, UpdateImageBody } from '@flare/shared';
import { apiFetch } from '../../shared/api/client';

export interface ListImagesParams {
  limit?: number;
  offset?: number;
  expiring?: boolean;
  pinned?: boolean;
}

export const fetchImages = (params: ListImagesParams = {}) =>
  apiFetch<{ images: ImagePublic[]; total: number }>('/api/v1/images', { query: params });

export const fetchImageById = async (id: string): Promise<ImagePublic> => {
  const res = await apiFetch<{ image: ImagePublic }>(`/api/v1/images/${id}`);
  return res.image;
};

export const updateImage = async (id: string, input: UpdateImageBody): Promise<ImagePublic> => {
  const res = await apiFetch<{ image: ImagePublic }>(`/api/v1/images/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return res.image;
};

export const deleteImage = (id: string) =>
  apiFetch<{ deleted: true }>(`/api/v1/images/${id}`, { method: 'DELETE' });

export const syncImages = () =>
  apiFetch<{ imported: number; total: number }>('/api/v1/images/sync', { method: 'POST' });
```

- [ ] **Step 4: Implement the model helpers**

Create `apps/web/src/entities/image/model.ts`:

```ts
import type { ImagePublic } from '@flare/shared';

/** Absolute ISO deadline for "delete in N hours". Arithmetic only — the API enforces membership. */
export function expiresInHoursToIso(hours: number, from: Date = new Date()): string {
  return new Date(from.getTime() + hours * 3_600_000).toISOString();
}

/**
 * True when the deadline is inside `withinHours` — including one that has
 * already passed. A library image that is about to vanish still carries its
 * deadline (expiry belongs to the image), so the picker must surface it.
 */
export function isExpiringSoon(
  expiresAt: string | null,
  withinHours = 24,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false;
  const at = new Date(expiresAt).getTime();
  if (Number.isNaN(at)) return false;
  return at - now.getTime() <= withinHours * 3_600_000;
}

/** Human size for the manager card. `null` — an adopted row — has no known size. */
export function formatImageSize(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes / 1_048_576)} MB`;
}

/** Args for the expiry line: 'never' selects images.expiresNever, otherwise { hours } → images.expiresInHours. */
export function imageExpiresLabelArgs(
  image: ImagePublic,
  now: Date = new Date(),
): 'never' | { hours: number } {
  if (!image.expiresAt) return 'never';
  const at = new Date(image.expiresAt).getTime();
  if (Number.isNaN(at)) return 'never';
  const hours = Math.max(0, Math.round((at - now.getTime()) / 3_600_000));
  return { hours };
}
```

- [ ] **Step 5: Create the entity barrel**

`apps/web/src/entities/image/index.ts`:
```ts
export * from './api';
export * from './model';
```

No `ImageCard.vue` yet — that is Task 9, and an entity index that re-exports a component nobody renders is dead weight.

- [ ] **Step 6: Create the feature**

Create `apps/web/src/features/manage-images/useImageActions.ts`:

```ts
import { ref } from 'vue';
import type { ImagePublic } from '@flare/shared';
import { expiresInHoursToIso } from '../../entities/image';
import { deleteImage, syncImages, updateImage } from '../../entities/image';

/**
 * Per-row mutations for the image manager. Each returns the updated row so the
 * caller can splice it into its own list instead of re-fetching the page, and
 * returns null on failure so a failed action never leaves the UI claiming it
 * succeeded.
 */
export function useImageActions() {
  const pendingIds = ref<Set<string>>(new Set());
  const errorMessage = ref('');

  const track = async <T,>(id: string, run: () => Promise<T>): Promise<T | null> => {
    pendingIds.value = new Set(pendingIds.value).add(id);
    errorMessage.value = '';
    try {
      return await run();
    } catch (err: any) {
      errorMessage.value = err?.data?.error?.message || err?.message || 'Action failed';
      return null;
    } finally {
      const next = new Set(pendingIds.value);
      next.delete(id);
      pendingIds.value = next;
    }
  };

  return {
    pendingIds,
    errorMessage,
    /** null clears the deadline. `number` arms a new one. */
    setExpiry: (id: string, expiresInHours: number | null) =>
      track(id, async () =>
        updateImage(id, { expiresAt: expiresInHours === null ? null : expiresInHoursToIso(expiresInHours) }),
      ),
    togglePin: (image: ImagePublic) =>
      track(image.id, async () => updateImage(image.id, { pinned: !image.pinned })),
    remove: (image: ImagePublic) => track(image.id, async () => {
      await deleteImage(image.id);
      return true;
    }),
    sync: async () => {
      errorMessage.value = '';
      try {
        return await syncImages();
      } catch (err: any) {
        errorMessage.value = err?.data?.error?.message || err?.message || 'Sync failed';
        return null;
      }
    },
  };
}
```

`apps/web/src/features/manage-images/index.ts`:
```ts
export { useImageActions } from './useImageActions';
```

- [ ] **Step 7: Run the test and typecheck**

Run: `bun test apps/web && bun run typecheck`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/entities/image apps/web/src/features/manage-images
git commit -m "feat(005): image library api, model helpers, useImageActions"
```

---

## Task 9: The image manager page

**Files:**
- Create: `apps/web/src/entities/image/ui/ImageCard.vue`
- Modify: `apps/web/src/entities/image/index.ts`
- Create: `apps/web/src/widgets/ImageManagerTable.vue`
- Modify: `apps/web/src/widgets/index.ts`
- Create: `apps/web/app/pages/images.vue`
- Modify: `apps/web/app/layouts/default.vue`
- Modify: `apps/web/i18n/locales/en.json`, `apps/web/i18n/locales/uk.json`

**Interfaces:**
- Consumes: everything from Task 8, `formatLocaleDateTime` from `../../shared/lib/ui-locale`, `useImageActions`.
- Produces: route `/images`; nav entry `{ label: t('nav.images'), icon: 'i-heroicons-photo', to: '/images', testid: 'nav-images' }` placed after `nav-templates` and before `nav-history`.
- No Vue unit test in this repo — the rendering is proved by Task 11's Playwright spec. Verification here is `bun run typecheck` plus a manual look at `/images`.

- [ ] **Step 1: Add the i18n keys**

In **both** `en.json` and `uk.json`, add `nav.images` next to the other nav entries, and add a top-level `images` section (place it after `templates`). Exact key set — no more, no less:

`nav.images`: en `"Images"`, uk `"Зображення"`

```
images.title:           "Image Library"                                    | "Бібліотека зображень"
images.subtitle:        "Everything in the bucket. Pin one to keep it forever, or give it a deadline." | "Усе в сховищі. Закріпіть потрібне назавжди або задайте термін."
images.sync:            "Adopt bucket objects"                            | "Залучити об'єкти зі сховища"
images.syncing:         "Adopting…"                                       | "Залучення…"
images.syncResult:      "Adopted {imported} of {total} objects"           | "Залучено {imported} з {total} об'єктів"
images.empty:           "No images yet. Upload one from the composer, or adopt what is already in the bucket." | "Зображень ще немає. Завантажте з композера або залучіть наявні."
images.loadError:       "Could not load images"                           | "Не вдалося завантажити зображення"
images.expiresNever:    "Kept forever"                                    | "Зберігається завжди"
images.expiresInHours:  "Expires in {hours} h"                            | "Видалити через {hours} год"
images.expired:         "Deadline passed"                                 | "Термін минув"
images.pinned:          "Pinned"                                          | "Закріплено"
images.pin:             "Keep forever"                                    | "Зберігати завжди"
images.unpin:           "Unpin"                                           | "Відкріпити"
images.setExpiry:       "Set expiry"                                      | "Задати термін"
images.clearExpiry:     "Never delete"                                    | "Не видаляти"
images.expiryTitle:     "When should this image be deleted?"              | "Коли видалити це зображення?"
images.expiryHelp:      "Left on Never, the image stays until you delete it yourself." | "Якщо залишити «Ніколи», зображення зберігатиметься, доки ви не видалите його."
images.deleteImage:     "Delete image"                                    | "Видалити зображення"
images.deleteConfirm:   "Delete this image from the bucket? History rows that use it will show a broken image." | "Видалити зображення зі сховища? Історія, що використовує його, покаже бите зображення."
images.size:            "Size"                                            | "Розмір"
images.actionFailed:    "Action failed"                                   | "Дію не виконано"
```

- [ ] **Step 2: Add the card component**

Create `apps/web/src/entities/image/ui/ImageCard.vue`. Props `{ image: ImagePublic; busy?: boolean }`, emits `pin`, `set-expiry`, `delete`. Copy the visual language from `TemplateRow.vue` (`UCard`, `rounded-xl border border-gray-200/80 dark:border-gray-800/80`, ghost icon buttons with `:title`).

The card body: a 16:9 `<img :src="image.url" :alt="image.key">` with a dashed `images.loadError`-shaped fallback on `@error`; then the expiry line — `images.expiresNever` when `expiresAt` is null, otherwise `images.expired` when `isExpiringSoon` is true with a non-positive remaining time, else `t('images.expiresInHours', imageExpiresLabelArgs(image))` plus the absolute instant from `formatLocaleDateTime(image.expiresAt, locale)`; a `images.pinned` chip when pinned; `t('images.size')` + `formatImageSize(image.sizeBytes)` in `font-mono`; and the three ghost buttons. Every button `:disabled="busy"` and carries `data-testid="image-card-pin"`, `image-card-expiry`, `image-card-delete` so Playwright can address a card without depending on labels.

- [ ] **Step 3: Export the card**

Append to `apps/web/src/entities/image/index.ts`:
```ts
export { default as ImageCard } from './ui/ImageCard.vue';
```

- [ ] **Step 4: Build the manager widget**

Create `apps/web/src/widgets/ImageManagerTable.vue`:

- Local state: `images`, `total`, `offset`, `limit = 24`, `isLoading`, `loadError`, `syncing`, `syncResult`, `expiryTarget` (`ImagePublic | null`), `expiryChoice` (`'never' | number`).
- `{ pendingIds, errorMessage, setExpiry, togglePin, remove, sync } = useImageActions()`.
- `load()` calls `fetchImages({ limit, offset })`; `onMounted(load)`.
- Header row: title, subtitle, the Sync button (`:loading="syncing"`, `:data-testid="'images-sync'"`), and the filter `USelectMenu` for "All / Expiring / Pinned" driving a `statusFilter` ref → reload.
- Grid: `v-for` over `images` rendering `ImageCard`, with `pending="pendingIds.has(image.id)"` and the three handlers.
- Empty state: `images.empty` when the list is empty and not loading.
- One `UModal` driven by `expiryTarget`: a `USelect` of "Never" + every `IMAGE_CLEANUP_PRESET_HOURS` entry, `data-testid="image-expiry-select"`, confirm button `data-testid="image-expiry-save"`. On confirm: `setExpiry(target.id, choice === 'never' ? null : choice)`; on a null result and `target.pinned`, show a note that the expiry was cleared.
- Delete handler: `window.confirm(t('images.deleteConfirm'))` — the same call the layout's logout uses — then `remove(image)` and drop the row from the local list.
- Every failure renders `errorMessage` through the existing `error` styling used by `pages/templates.vue`.

Export it from `apps/web/src/widgets/index.ts` alongside the others.

- [ ] **Step 5: Add the page**

Create `apps/web/app/pages/images.vue`:

```vue
<script setup lang="ts">
import { ImageManagerTable } from '../../src/widgets';

definePageMeta({ middleware: ['auth'] });

const { t } = useI18n();
</script>

<template>
  <div class="space-y-5">
    <div>
      <h2 class="text-xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ t('images.title') }}</h2>
      <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{{ t('images.subtitle') }}</p>
    </div>
    <ImageManagerTable />
  </div>
</template>
```

A page that only composes a widget, exactly like `pages/templates.vue`.

- [ ] **Step 6: Add the nav entry**

In `apps/web/app/layouts/default.vue`, insert into the `links` computed between `nav-templates` and `nav-history`:

```ts
{ label: t('nav.images'), icon: 'i-heroicons-photo', to: '/images', testid: 'nav-images' },
```

- [ ] **Step 7: Verify**

Run: `bun run typecheck && bun run lint`
Expected: clean. Then `bun run dev:api` + `bun run dev:web` (with MinIO up) and open `/images`: the grid renders whatever the bucket holds after a Sync, and the empty state shows on a fresh bucket.

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(005): image manager page, card, nav entry, i18n"
```

---

## Task 10: Composer library source and the expiry control

**Files:**
- Create: `apps/web/src/features/upload-image/ImageLibraryPicker.vue`
- Modify: `apps/web/src/features/upload-image/api.ts`, `useImageUpload.ts`, `index.ts`
- Modify: `apps/web/src/widgets/NotificationComposer.vue`
- Modify: `apps/web/i18n/locales/en.json`, `apps/web/i18n/locales/uk.json`

**Interfaces:**
- Consumes: `fetchImages` (Task 8), `useImageActions` (Task 8), `IMAGE_CLEANUP_*` (Task 1).
- Produces:
  ```ts
  // features/upload-image/api.ts
  uploadImage(file: File, options?: { expiresInHours?: number }): Promise<UploadImageResponse>;
  // useImageUpload
  useImageUpload(): { isUploading, uploadError, expiryWarning, clearUploadError, clearExpiryWarning, uploadFile };
  uploadFile(file: File, options?: { expiresInHours?: number }): Promise<string | null>;
  // ImageLibraryPicker.vue
  defineEmits<{ select: [image: ImagePublic] }>();
  ```

- [ ] **Step 1: Forward the expiry on upload**

In `features/upload-image/api.ts`, give `uploadImage` an options bag and append the field only when a number is given:

```ts
export async function uploadImage(
  file: File,
  options: { expiresInHours?: number } = {},
): Promise<UploadImageResponse> {
  const form = new FormData();
  form.append('file', file);
  if (options.expiresInHours !== undefined) {
    form.append('expiresInHours', String(options.expiresInHours));
  }
  return apiFetch<UploadImageResponse>('/api/v1/upload/image', { method: 'POST', body: form });
}
```

In `useImageUpload.ts`, add `expiryWarning` (a `ref('')` the composer renders next to the preview) and thread the options through `uploadFile(file, options)`. Keep the existing MIME/size prechecks and English fallback error strings unchanged.

- [ ] **Step 2: Add the picker**

Create `apps/web/src/features/upload-image/ImageLibraryPicker.vue`: a `UModal` with a responsive thumbnail grid over `fetchImages({ limit: 60 })`, each tile an `<img>` with its expiry line. Emits `select` with the whole `ImagePublic` so the composer knows the image id. `data-testid="image-picker-tile"` on each tile, `data-testid="image-picker-empty"` on the empty state, and `data-testid="image-picker"` on the modal body.

Every tile shows `images.expiresNever` or `images.expiresInHours`, so an operator picking an image can see that it is about to be deleted — expiry belongs to the image and the original deadline keeps running.

Export it from `features/upload-image/index.ts`.

- [ ] **Step 3: Add the i18n keys**

In both locales, add to `send`: `imageLibrary` (en `"Library"`, uk `"Бібліотека"`), `imageLibraryHelp` (`"Reuse an image that is already in the bucket."` / `"Використати зображення, яке вже є у сховищі."`), `imageExpiry` (`"Delete image after"` / `"Видалити зображення через"`), `imageExpiryNever` (`"Never"` / `"Ніколи"`), `imageExpiryOption` (`"{hours} h"` / `"{hours} год"`), `imageExpiryHelp` (`"Only for images you upload or pick from the library."` / `"Лише для зображень, які ви завантажули або вибрали з бібліотеки."`), `expiryWarning` (`"The image was saved, but its expiry could not be set."` / `"Зображення збережено, але термін видалення задати не вдалося."`), `pickerEmpty` (`"The library is empty."` / `"Бібліотека порожня."`).

- [ ] **Step 4: Rework the composer's image block**

In `NotificationComposer.vue`:

1. Imports: add `IMAGE_CLEANUP_DEFAULT_HOURS, IMAGE_CLEANUP_PRESET_HOURS` from `@flare/shared`, `ImageLibraryPicker` from `../features/upload-image`, and `useImageActions` from `../features/manage-images`.
2. `const imageMode = ref<'upload' | 'url' | 'library'>('upload')`.
3. `const imageExpiresHours = ref<number | 'never'>(IMAGE_CLEANUP_DEFAULT_HOURS)` and `const pickedImage = ref<ImagePublic | null>(null)`, `const libraryOpen = ref(false)`.
4. A `cleanupOptions` computed: `[{ value: 'never', label: t('send.imageExpiryNever') }, ...IMAGE_CLEANUP_PRESET_HOURS.map(h => ({ value: h, label: t('send.imageExpiryOption', { hours: h }) }))]` with `value-key="value" label-key="label"`.
5. A third toggle button in the existing toggle row (`imageMode === 'library' ? 'primary' : 'neutral'`), `data-testid="composer-image-mode-library"`.
6. `v-if="imageMode === 'library'"` branch renders a button that opens `libraryOpen`; the `UInput` must become `v-else-if="imageMode === 'url'"` so all three branches are exclusive.
7. The expiry `USelect` (`data-testid="composer-image-expiry"`) renders only when `imageMode !== 'url'`, with `imageExpiryHelp` beneath.
8. `watch(selectedFile, …)` calls `uploadFile(file, { expiresInHours: pickedExpiry() })` where `pickedExpiry()` returns `undefined` for `'never'`.
9. `onLibrarySelect(image)`: sets `form.imageUrl = image.url`, `pickedImage.value = image`, `previewBroken.value = false`, closes the modal, and — because a library pick has no upload to hang the expiry on — immediately calls `setExpiry(image.id, imageExpiresHours.value === 'never' ? null : imageExpiresHours.value)`. On failure set `expiryWarning` and leave the image usable.
10. `clearImage()` also resets `pickedImage`, `libraryOpen` and `expiryWarning`.
11. Render `expiryWarning` under the URL chip, and in the phone preview keep the existing `previewBroken` fallback.
12. `applyTemplate` still flips `imageMode` to `'url'` — a template image may point anywhere, so it is never ours to delete.

The submit payload is unchanged: `imageUrl: form.imageUrl.trim() || undefined`. Expiry is not part of a send (decision 3).

- [ ] **Step 5: Verify**

Run: `bun run typecheck && bun run lint && bun test apps packages`
Expected: all green. Then manually: choose a library image with a deadline, send it, and confirm `images.expiresAt` on that row did not change — picking an image re-uses it, it does not re-arm it.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(005): composer library source and per-image cleanup interval"
```

---

## Task 11: End-to-end proof and documentation

**Files:**
- Create: `e2e/image-manager.spec.ts`
- Modify: `e2e/helpers.ts`
- Modify: `README.md`
- Create: `specs/005-image-lifecycle/contracts.md`
- Modify: `specs/005-image-lifecycle/spec.md`

**Interfaces:**
- Consumes: everything. This task proves the DOM loops and records the API delta.

- [ ] **Step 1: Add an e2e helper**

In `e2e/helpers.ts`, add a helper that creates an image row through the API-free path the e2e stack allows. The e2e API shares the developer database, so seeding rows directly is the only way to give the manager something to render without uploading to MinIO:

```ts
import postgres from 'postgres';

/**
 * Inserts an `images` row straight into the e2e database.
 *
 * There is no "create image" endpoint — rows come from an upload or from Sync,
 * and an upload would require a live MinIO. The thumbnail will 404 in the
 * browser, which is itself the broken-thumbnail state the manager must survive.
 */
export async function seedImage(key: string): Promise<string> {
  const sql = postgres(process.env.DATABASE_URL || '', { max: 1 });
  try {
    const [row] = await sql`
      insert into images (key, url, content_type, size_bytes, pinned)
      values (${key}, ${`https://cdn.example.com/flarepush/${key}`}, 'image/png', 12, false)
      returning id
    `;
    return row.id as string;
  } finally {
    await sql.end();
  }
}
```

Use `process.env.DATABASE_URL` (the same value `playwright.config.ts`'s migrate step uses) and delete the row in the spec's `afterAll`. Keep the returned `id` for later assertions.

- [ ] **Step 2: Write the spec**

Create `e2e/image-manager.spec.ts`:

```ts
import { expect, test } from '@playwright/test';
import { gotoHydrated, login, seedImage } from './helpers';

test.describe('image manager', () => {
  test('manager renders a card, a pin toggles, and a broken thumbnail survives', async ({ page }) => {
    await login(page);
    const id = await seedImage(`notifications/e2e-${Date.now()}.png`);

    await gotoHydrated(page, '/images');
    const card = page.getByTestId(`image-card-${id}`);
    await expect(card).toBeVisible();
    // Adopting is how an image gets a row, and the URL is never reachable in
    // e2e — the card must still render its controls.
    await expect(card.getByTestId('image-card-pin')).toBeVisible();

    await card.getByTestId('image-card-pin').click();
    await expect(card.getByTestId('image-card-pinned')).toBeVisible();
  });

  test('library mode fills the composer preview', async ({ page }) => {
    await login(page);
    const id = await seedImage(`notifications/e2e-lib-${Date.now()}.png`);

    await gotoHydrated(page, '/notifications/send');
    await page.getByTestId('composer-image-mode-library').click();
    await page.getByTestId('image-picker-tile').first().click();

    const preview = page.getByTestId('composer-preview-image');
    await expect(preview).toBeVisible();
  });

  test('the cleanup interval dropdown offers exactly the shared presets', async ({ page }) => {
    await login(page);
    await gotoHydrated(page, '/notifications/send');
    await page.getByTestId('composer-image-expiry').click();
    // 6 options: Never + 1/6/24/72/168.
    await expect(page.getByRole('option')).toHaveCount(6);
  });
});
```

Add `data-testid="composer-preview-image"` to the preview `<img>` and `data-testid="image-card-${image.id}"` / `image-card-pinned` to the card in Task 9's `ImageCard.vue` if they are not already there.

- [ ] **Step 3: Run the suite**

Run: `bun run e2e`
Expected: green. If the manager page 500s, check that `DATABASE_URL` in the e2e environment has migration `0005` applied — the `webServer` migrate step does that automatically.

- [ ] **Step 4: Document the API delta**

Create `specs/005-image-lifecycle/contracts.md` in the style of `004/contracts.md`: JWT on every route, the five `/images` endpoints with their response shapes, the changed `POST /api/v1/upload/image` (multipart gains `expiresInHours`; the response gains `image`), the `images` table columns, and a `## Queue` section stating that `delete-image` rides `push-send` under a second job name with `buildImageCleanupJobId(id) → image_<id>`, that `config/queue-config.ts` is unchanged, and that an S3 failure retries per the queue's `attempts: 3`.

- [ ] **Step 5: Document the behaviour**

In `README.md`, extend `## Images that actually reach a device` with a `### Image library and expiry` subsection: rows are created on upload; the panel never deletes anything until an operator arms a deadline; `POST /api/v1/images/sync` adopts objects that have no row (rows only, never deletes, never overwrites a deadline or a pin); pinning exempts an image from expiry but not from an explicit delete; and `bun run db:clean` deletes rows only, so a later Sync re-adopts the objects.

- [ ] **Step 6: Flip the spec status**

In `specs/005-image-lifecycle/spec.md`, change `Status: **designed, not started.**` to `Status: **shipped.**`.

- [ ] **Step 7: Run the full gate**

Run: `bun run typecheck && bun run lint && bun test apps packages && bun run e2e`
Expected: everything green.

- [ ] **Step 8: Commit**

```bash
git add README.md specs/005-image-lifecycle e2e
git commit -m "docs(005): contracts, README image-lifecycle section, e2e coverage"
```

---

## Definition of Done

- `bun run typecheck`, `bun run lint`, `bun test apps packages`, `bun run e2e` all green.
- Migration `0005` generated (not hand-written) and applied.
- New UI strings present in **both** `en.json` and `uk.json`.
- `apps/api/src/config/queue-config.ts` untouched; the `delete-image` job isolated by the existing prefix.
- No credential, token or bucket key leaks into a response or a log line.
- Service coverage above the AGENTS.md 80% gate for `ImageService`, `ImageCleanupProcessor` and the changed `UploadService`.