# Quickstart & Validation: Phase 2 Rich + Devices

**Branch**: `003-phase-2-rich-devices` | **Prerequisite**: 001 MVP running (`docker compose up -d postgres redis minio`, `bun run db:migrate`, `bun run db:seed`).

## 1. MinIO bucket prep (once)

```bash
docker compose up -d minio
# alias + create public bucket (replace keys from .env)
mc alias set local http://localhost:9000 minioadmin minioadmin
mc mb local/flarepush 2>/dev/null; mc anonymous set public local/flarepush
```

Env additions (see `.env.example` update in plan): `S3_REGION=us-east-1`, optional `S3_PUBLIC_BASE_URL=` (leave empty locally).

## 2. Start

```bash
bun install
bun run dev:api   # :3001
bun run dev:web   # :3000
```

Login with seeded admin (`admin@flarepush.internal`).

## 3. Scenario validation

### A. Upload + send with image (<5s, SC-001/SC-002)
1. `POST /api/v1/upload/image` (Bearer, multipart `file`=valid PNG ≤1MB) → `201 { imageUrl }` starting with `http://localhost:9000/flarepush/notifications/`.
2. Negative: upload `.exe` / 2MB PNG → `422 VALIDATION_ERROR`; no object in bucket.
3. `/notifications/send`: attach uploaded URL → preview banner renders; break the URL → fallback block with Replace/Remove.
4. Send to 1 app → `202 { notificationId }`; history detail shows image thumbnail + per-app counts.

### B. Devices round-trip (SC-003/SC-004)
1. `POST /devices/register` without token → `401`; with token → `201` masked, re-register → `200`.
2. `GET /devices?appId=...` → `devices[]` masked + `counts{total,android,ios,web}`; `&platform=ios` filters list.
3. `DELETE /devices/:id` → `200`; subsequent send to that app excludes the token (delivery counts reflect it).
4. No token/`private_key` plaintext in any response (inspect network tab).

### C. History filters (SC-005)
1. `/notifications`: filter by status=partial, app, date range → rows narrow; clear → full list; bogus combo → explicit empty state.
2. Detail drawer: full payload + image + per-target errors; no Edit/Delete buttons (immutability).

## 4. Automated gates

```bash
bun test                                   # S3 + FCM mocked, zero real writes/calls
bun run typecheck && bun run lint
```
