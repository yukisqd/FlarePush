# FlarePush — Firebase Push Admin Panel

Internal admin panel for composing and sending Firebase Cloud Messaging (FCM) push notifications to a variable number of Firebase apps/projects, with image support, optional device/token management, and send history.  

This repo is greenfield. Read PRODUCT.md for what we build and AGENTS.md for how we build it. If they conflict: product scope follows PRODUCT.md; code, architecture, and process follow AGENTS.md.  

## Status

Planning / Phase 0. No production traffic. Do not point real customer tokens at a local stack until Phase 1 send-path is tested against a dedicated Firebase project.  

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

Uploads (`POST /api/v1/upload/image`) are stored in the S3-compatible bucket and served by public URL so FCM can fetch the image. The bucket must allow public reads of uploaded keys. For local MinIO:

```bash
mc alias set local http://localhost:9000 minioadmin minioadmin
mc mb local/flarepush 2>/dev/null; mc anonymous set public local/flarepush
```

In production, attach an equivalent public-read bucket policy (or serve via `S3_PUBLIC_BASE_URL` CDN) — never expose credentials; only the returned `url` leaves the server.  

## Scripts  

```Bash

bun run dev:api  
bun run dev:web  
bun run db:generate &amp;&amp; bun run db:migrate &amp;&amp; bun run db:seed  
bun test  
bun run typecheck  
bun run lint  
bun run e2e                 # Playwright, after api+web are up or via compose

```

CI must run: lint, typecheck, unit + integration tests. No real FCM in tests; mock firebase-admin.  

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