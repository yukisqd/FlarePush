# FlarePush — Firebase Push Admin Panel

Internal admin panel for composing and sending Firebase Cloud Messaging (FCM) push notifications to a variable number of Firebase apps/projects, with image support, optional device/token management, and send history.  

This repo is greenfield. Read PRODUCT.md for what we build and AGENTS.md for how we build it. If they conflict: product scope follows PRODUCT.md; code, architecture, and process follow AGENTS.md.  

## Status

Phase 3 complete (templates, scheduling, FCM topics). Phase 4 P4-A in progress
(health endpoint, Playwright e2e, docs). No production traffic yet — do not
point real customer tokens at a local stack until the send path is tested
against a dedicated Firebase project.  

## Stack

Layer	Choice  
Runtime / PM	Bun  
API	Elysia.js  
Web	Nuxt 4.5 + Nuxt UI + TailwindCSS  
DB	PostgreSQL + Drizzle ORM  
Queue / cache	Redis + BullMQ  
Images	S3-compatible (MinIO locally)  
Auth	JWT (admin)  
Tests	bun:test / vitest, API integration, Playwright  
Repo layout  
text  

apps/api          Bun + Elysia API  
apps/web          Nuxt 4.5 admin UI (FSD)  
packages/shared   Zod schemas, FCM payload builder, types  
drizzle/          schema, migrations, seed  
e2e/              Playwright specs (operator loops visible only in a browser)  
playwright.config.ts  E2E runner: starts API + web on dedicated ports  
docs/             extra architecture notes (optional)  
AGENTS.md         rules for humans and coding agents  
PRODUCT.md        product scope, flows, phases  
Prerequisites  
Bun (latest)  
Docker + Docker Compose (Postgres 16, Redis 7, MinIO)  
A Firebase project and a service-account JSON with FCM enabled (for real sends only)  

## Quick start

```Bash

bun install  
cp .env.example .env          # fill secrets; never commit .env  
docker compose up -d          # postgres, redis, minio  
bun run db:generate           # only when schema changed  
bun run db:migrate  
bun run db:seed               # optional demo admin user  
bun run dev:api               # [http://localhost:3001](http://localhost:3001)  
bun run dev:web               # [http://localhost:3000](http://localhost:3000)

```

Open the web app, log in with the seeded admin, add a Firebase app (encrypted service account), then use Send.  

## Environment  
Required (see .env.example):  

```

DATABASE_URL=  
REDIS_URL=  
JWT_SECRET=  
ENCRYPTION_KEY=          # 32-byte key for AES-256-GCM (apps credentials)  
S3_ENDPOINT=  
S3_BUCKET=  
S3_ACCESS_KEY=  
S3_SECRET_KEY=  
API_BASE_URL=            # web → api, e.g. [http://localhost:3001](http://localhost:3001)  
NUXT_PUBLIC_API_BASE=    # same, for Nuxt runtimeConfig

```

ENCRYPTION_KEY encrypts service-account JSON at rest. Rotate with a documented re-encrypt job — do not change it casually on a DB that already has apps.

### S3_* belongs to the API process

`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY` and `S3_SECRET_KEY` are read by the
**API process** (`apps/api`), because `POST /api/v1/upload/image` is served
there. The web process only needs `API_BASE_URL` / `NUXT_PUBLIC_API_BASE`; it
never sees the S3 credentials. If image upload fails with a "not configured"
error, the API process is missing those variables.

Uploads (`POST /api/v1/upload/image`) are stored in the S3-compatible bucket and served by public URL so FCM can fetch the image. The bucket must allow public reads of uploaded keys. For local MinIO:

```bash
mc alias set local http://localhost:9000 minioadmin minioadmin
mc mb local/flarepush 2>/dev/null; mc anonymous set public local/flarepush
```

In production, attach an equivalent public-read bucket policy (or serve via `S3_PUBLIC_BASE_URL` CDN) — never expose credentials; only the returned `url` leaves the server.  

## Scripts

```Bash

bun run dev:api             # API on :3001
bun run dev:web             # web on :3000
bun run db:generate && bun run db:migrate && bun run db:seed
bun run db:clean            # wipe test data, keep the admin user

# gates
bun test                    # unit + API integration (bun:test)
bun run typecheck           # shared + api + web
bun run lint                # eslint
bun run e2e                 # Playwright (starts its own API + web)

```

CI runs lint, typecheck, `bun test`, and `bun run e2e`. No real FCM in tests:
`firebase-admin` is always mocked.

### Playwright e2e

```Bash

bunx playwright install chromium   # once
bun run e2e                       # all specs
bun run e2e -- --headed            # watch it run
bun run e2e -- e2e/send-schedule.spec.ts

```

`playwright.config.ts` starts everything itself on **dedicated ports**
(API `3101`, web `3100`), so it never depends on - or clobbers - a
`dev:api` / `dev:web` you already have running on 3001/3000. It also runs
`db:migrate` + `db:seed` first, and starts the API with `NODE_ENV=test`, which
keeps the BullMQ worker off. Consequence: no real FCM ever fires during e2e, and
a sent notification stays `queued` while a scheduled one stays `scheduled` and
remains cancellable. Delivery-status transitions are covered by `bun test`.

Specs live in `e2e/`:

| Spec | Covers |
|------|--------|
| `health-auth.spec.ts` | health shape and no-secret-leak, login, auth still required on protected routes |
| `send-schedule.spec.ts` | immediate send, UTC `sendAt` rendering, cancel, topic vs all-devices, masked device tokens |

Stable hooks: `data-testid` on `composer-send-at`, `composer-submit`,
`composer-target-mode-<appId>`, `composer-topic-input-<appId>`,
`app-selector-<appId>`, `history-status-badge`, `history-cancel`,
`history-send-at`, `history-target-topic`, `history-target-tokens`,
`device-token-cell`, `devices-app-select`.

## Health

`GET /api/v1/health` - public, no JWT required.

```json
{ "ok": true, "db": true, "redis": true, "s3": true }
```

| Field | Meaning |
|-------|---------|
| `ok` | `true` only when **both** `db` and `redis` are up |
| `db` | Postgres reachable (`SELECT 1`) |
| `redis` | Redis reachable (`PING`) |
| `s3` | Object storage reachable and credentials accepted |

Each probe times out after ~1s and the endpoint always answers `200` with
booleans. Decide health from the fields, not the status code.

`s3: false` deliberately does **not** make `ok` false: composing and sending
text/data/topic pushes, history, devices, templates and scheduling all work
without object storage. Only `POST /api/v1/upload/image` degrades, failing with
an explicit "not configured" error. Check `s3` when uploads matter.

The body carries booleans only. No host, bucket name, connection string or env
value is ever returned or logged.

## Notification status vocabulary

`queued | scheduled | sent | partial | failed | cancelled`

| Status | Meaning |
|--------|---------|
| `queued` | Accepted; jobs on BullMQ, not finished |
| `scheduled` | Future `sendAt`; delayed jobs, not yet firing |
| `sent` | All targets succeeded |
| `partial` | Some targets succeeded, some failed |
| `failed` | All targets failed |
| `cancelled` | A scheduled send cancelled before it fired |

**`sent`, not `completed`.** The all-success terminal state is `sent`. The old
`completed` value was retired and migration `0003` renamed historical rows.
BullMQ's `worker.on('completed')` is a queue event, not a row status; the two
are unrelated.

## Timezone

The composer's **Send at (UTC)** field is UTC, and history renders it as UTC
(`2026-04-01 14:30 UTC`) regardless of the operator's browser timezone. Server
timestamps are `timestamptz`. There is deliberately no timezone picker.

Product in one paragraph  
An admin logs in, registers one or more Firebase projects (name + encrypted service account), optionally stores device tokens per app, composes title/body/data plus an image, selects which apps receive the message, and sends. The API queues per-app jobs, batches tokens, writes delivery logs. The UI never receives private keys or full secrets.  

MVP: Apps CRUD + authenticated send to selected apps + history. Images and device list are Phase 2. Scheduling/templates/topics are Phase 3.  

## Security (non-negotiable)  

Service-account JSON is encrypted at rest; decrypt only in memory on the API.  
Never log credentials, raw tokens, or ENCRYPTION\_KEY.  
Never return decrypted credentials to the client.  
Mask device tokens in the UI.  
Admin JWT on all mutating /api/v1 routes.  
Images: HTTPS public URL after upload; type/size limits.  
Docs map  
File	Audience  
README.md	Humans cloning the repo  
PRODUCT.md	Scope, users, flows, phases, open decisions  
AGENTS.md	Stack, FSD, layering, Always/Never, Definition of Done  
Phase checklist (from PRODUCT.md)  
 0 Shell: monorepo, Docker, auth stub, empty Nuxt + Elysia  
 1 MVP: apps + send text to N apps + history  
 2 Images + devices  
 3 Queue at scale, templates, schedule, topics  
 4 Deploy, monitoring, backups

## License / ownership

Internal tool. Do not publish service accounts, production .env, or customer token dumps.