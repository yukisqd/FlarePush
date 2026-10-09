# 005 contracts (delta)

Auth: JWT on all routes below. Errors: `{ error: { code, message } }`.

## Images (shipped)

- `GET /api/v1/images` (query: `limit`, `offset`, `expiring`, `pinned`)
- `GET /api/v1/images/:id`
- `PATCH /api/v1/images/:id` (body: `{ expiresAt?: string | null, pinned?: boolean }`)
- `DELETE /api/v1/images/:id`
- `POST /api/v1/images/sync`

## Upload image extend

`POST /api/v1/upload/image` multipart request gains optional `expiresInHours` (validated against `IMAGE_CLEANUP_PRESET_HOURS`). Response gains `image`.

## Queue

Job payload carries `imageId: string`.

`buildImageCleanupJobId(imageId)` → `image_<imageId>`.

Worker: rides the existing `push-send` queue under job name `delete-image`. Re-reads the row at fire time; if missing, no-op; if pinned, clears expiry and no-op; otherwise deletes S3 object and row. Retries 3 times on S3 failure.
