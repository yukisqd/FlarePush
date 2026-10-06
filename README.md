# FlarePush — Firebase Push Admin Panel

Internal admin panel for composing and sending Firebase Cloud Messaging (FCM) push notifications to a variable number of Firebase apps/projects, with image support, optional device/token management, and send history.  

This repo is greenfield. Read PRODUCT.md for what we build and AGENTS.md for how we build it. If they conflict: product scope follows PRODUCT.md; code, architecture, and process follow AGENTS.md.  

## Status

Phase 3 complete (templates, scheduling, FCM topics). Phase 4 P4-A (health,
Playwright e2e) and P4-B (production compose, backup runbook) complete. Still no
production traffic: do not point real customer tokens at a local stack until the
send path is tested against a dedicated Firebase project.  

## Stack

Layer	Choice  
Runtime / PM	Bun  
API	Elysia.js  
Web	Nuxt 4.5 + Nuxt UI + TailwindCSS  
i18n	@nuxtjs/i18n — English (default) + Ukrainian, UI chrome only  
DB	PostgreSQL + Drizzle ORM  
Queue / cache	Redis + BullMQ  
Images	S3-compatible (MinIO locally)  
Auth	JWT (admin)  
Tests	bun:test / vitest, API integration, Playwright  
Repo layout  
text  

apps/api          Bun + Elysia API  
apps/web          Nuxt 4.5 admin UI (FSD)  
apps/web/i18n     locale messages (en.json, uk.json) + vue-i18n instance config  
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

Uploads (`POST /api/v1/upload/image`) are stored in the S3-compatible bucket and
served by public URL so FCM can fetch the image. See
[Images that actually reach a device](#images-that-actually-reach-a-device).

## Images that actually reach a device

The panel preview and a real device fail independently, and the preview keeps
working either way. Two separate things must both be true.

**1. The object must be anonymously readable.** FCM and the iOS Notification
Service Extension fetch the URL with no credentials. A private bucket returns
403 and the device shows title/body with no image — no error anywhere.

```bash
bun run images:setup            # create the bucket if absent, then grant it
bun run images:setup -- --check # report only, change nothing
```

This grants `s3:GetObject` **only**. `s3:ListBucket` is deliberately not
granted, so the bucket cannot be enumerated. It speaks SigV4 directly, so there
is no extra container and no dependency on the `minio/mc` image.

**2. The URL must be reachable from the internet.** `S3_PUBLIC_BASE_URL` sets the
base; the API appends `/<bucket>/<key>`. With it unset the base falls back to
`S3_ENDPOINT`, which in dev is `http://localhost:9000` — and `localhost` on a
phone means *the phone*. The panel preview works because the browser and MinIO
share a machine. Plain `http://` is also rejected by FCM and by iOS attachments.

```bash
# temporary tunnel for testing
cloudflared tunnel --url http://localhost:9000
# -> https://<random>.trycloudflare.com

# .env
S3_PUBLIC_BASE_URL=https://<random>.trycloudflare.com   # no trailing slash, no bucket
```

`bun run images:setup` warns when the resolved base is localhost or non-https.

**Platform behaviour once both are true:**

| Platform | Shows image? | Device-side work |
|---|---|---|
| Android | Yes — large "big picture" | none |
| Web (Chrome/Edge) | Yes | none |
| iOS | Only with a Notification Service Extension | ~10 lines (below) |

iOS is the exception: APNs never fetches a remote image by itself. The payload
already carries `aps.mutable-content: 1` and `fcm_options.image` (matching
Firebase's documented cross-platform pattern), so all the app needs is the
extension target:

```swift
// NotificationService.swift
func didReceive(request: UNNotificationRequest,
                withContentHandler handler: @escaping (UNNotificationContent) -> Void) {
    let content = request.content.mutableCopy() as! UNMutableNotificationContent
    FIRMessaging.extensionHelper().populateNotificationContent(
        content, withContentHandler: handler)
}
```

Image constraints: PNG/JPG/WEBP, ≤1MB (enforced server-side), and it must be
publicly fetchable. Android crops the big picture to fill, so ~2:1 portrait
(≈450×225) renders best.

In production, set `S3_PUBLIC_BASE_URL` to your real bucket/CDN domain — never
expose credentials; only the returned `url` leaves the server.

## Scripts

```Bash

bun run dev:api             # API on :3001
bun run dev:web             # web on :3000
bun run db:generate && bun run db:migrate && bun run db:seed
bun run db:clean            # delete e2e-owned rows only; dev data + admin survive
bun run images:setup        # create the image bucket + grant anonymous GetObject

# production
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --profile prod up -d --build                    # see "Production compose"
./scripts/backup-postgres.sh                      # -> backups/
./scripts/check-prod-compose.sh                   # validate prod compose (no start)

# gates
bun test                    # unit + API integration (bun:test)
bun run typecheck           # shared + api + web
bun run lint                # eslint
bun run e2e                 # Playwright (guards queue isolation, starts API + web)
bun run e2e:guard           # check queue isolation only, never starts anything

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
`db:migrate` + `db:seed` first, and starts the API with `NODE_ENV=test`,
`REDIS_URL_TEST` and `BULLMQ_PREFIX=bull:test:`, which keeps the worker off **and**
the queue isolated (see "Queue isolation"). Consequence: no real FCM ever fires
during e2e, and a sent notification stays `queued` while a scheduled one stays
`scheduled` and remains cancellable. Delivery-status transitions are covered by
`bun test`.

Because the queue is isolated by prefix *and* database, a running `dev:api` can
no longer interfere — but `bun run e2e` still pre-flights and refuses to start
rather than trusting that, because "should be fine" is how the original bug
survived review.

Specs live in `e2e/`:

| Spec | Covers |
|------|--------|
| `health-auth.spec.ts` | health shape and no-secret-leak, login, auth still required on protected routes |
| `send-schedule.spec.ts` | immediate send, UTC `sendAt` rendering, cancel, topic vs all-devices, masked device tokens |
| `i18n-uk.spec.ts` | the panel is genuinely Ukrainian (runs in the `chromium-uk` project), status badges translated, UTC still explicit |

Two projects: `chromium-en` runs every spec except `i18n-uk.spec.ts` and asserts
no locale cookie is set; `chromium-uk` runs only `i18n-uk.spec.ts` and seeds the
`flare_locale` cookie (see "Language (i18n)"). Specs select by `data-testid` or
`href` rather than translated text, so a wording change does not break the suite.

> **Do not leave a dev API running against the same Redis while running e2e.**
> A `dev:api` started without `NODE_ENV=test` has the BullMQ worker enabled and
> drains the *same* queue the e2e API writes to. It will process e2e jobs and
> deactivate the mock-credential test apps mid-run, which fails specs with a
> confusing "app is inactive" error. Stop `dev:api` before `bun run e2e`.

Stable hooks: `data-testid` on `composer-send-at`, `composer-submit`,
`composer-target-mode-<appId>`, `composer-topic-input-<appId>`,
`app-selector-<appId>`, `history-status-badge`, `history-cancel`,
`history-send-at`, `history-target-topic`, `history-target-tokens`,
`device-token-cell`, `devices-app-select`.

## Production compose

Container images for `apps/api` (Bun + Elysia) and `apps/web` (Nuxt), plus a
compose overlay that runs the whole stack. Local development is unchanged:
`docker compose up -d` still starts only Postgres/Redis/MinIO.

```Bash

cp .env.example .env
# fill in secrets: JWT_SECRET, ENCRYPTION_KEY (32 bytes), POSTGRES_PASSWORD,
# MINIO_ROOT_USER/PASSWORD, and API_PUBLIC_URL

docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --profile prod up -d --build

# migrations (see "Where migrations run" below)
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --profile prod exec api bun drizzle/migrate.ts

curl -s http://localhost:3001/api/v1/health   # {"ok":true,"db":true,...}

```

The web UI is on `http://localhost:3000` (set `WEB_PORT` to change it).

### Exposure: what is reachable

| Service | Published | Why |
|---------|-----------|-----|
| `web` | `127.0.0.1:3000` | The only user-facing port. Put a TLS reverse proxy in front of it. |
| `api` | none | Reached by `web` over the internal compose network. |
| `postgres` | none | `docker compose exec postgres psql` instead. |
| `redis` | none | Internal only. |
| `minio` | none | S3 API and console (`:9001`) are internal. Use an SSH tunnel for the console. |

Local dev *does* publish all of these on `127.0.0.1` — the integration tests and
Playwright need them. The prod profile resets those to none.

### Where migrations run

Run migrations **inside the api container** with `exec api bun drizzle/migrate.ts`
(documented above). It shares the api image, so the schema, the migration files
and the code can never be out of sync. `bun run db:migrate` from the host works
too, but only if your host `DATABASE_URL` can reach Postgres — which it cannot
in the prod profile, since no port is published.

Seed once after the first deploy (creates the first admin):

```bash

docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  --profile prod exec api bun drizzle/seed.ts

```

### Configuration notes

- **`S3_*` must be on the api container.** `POST /api/v1/upload/image` is served
  by the api, which reads `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY` and
  `S3_SECRET_KEY`. The web container never sees them. `web`'s health does report
  `s3: false` if they are missing on api.
- **`NUXT_PUBLIC_API_BASE` must be the URL browsers use**, never an internal
  hostname like `http://api:3001`. Set `API_PUBLIC_URL` in `.env`; compose passes
  it as a build-arg (baked default) and as a runtime override.
- **No secret is baked into an image.** `.env` is gitignored and dockerignored;
  compose injects it at runtime via `env_file`.
- Images run as a non-root user (uid 1001).

### Backup and restore

`pg_dump` from the compose Postgres, timestamped into `./backups/` (gitignored).
Because the prod profile publishes no Postgres port, both scripts run
`pg_dump`/`psql` *inside* the container and stream over the host.

```Bash

./scripts/backup-postgres.sh                        # -> backups/flarepush-<UTC ts>.sql
RESTORE_CONFIRM=yes ./scripts/restore-postgres.sh backups/flarepush-<ts>.sql

```

- **When to dump:** before every schema migration, before restoring, and on a
  schedule (daily is a reasonable floor). Keep a rolling window; the script never
  deletes old dumps.
- **Restore is destructive** — it drops and recreates the schema. It requires
  `RESTORE_CONFIRM=yes` *and* typing the database name, refuses a file that does
  not look like a `pg_dump`, and stops the api during the apply.
- **`ENCRYPTION_KEY` rotation is not this script's job.** Service-account JSON in
  a dump is already AES-256-GCM ciphertext, so a dump is useless without the
  matching key — and restoring into a stack with a *different* key leaves every
  stored app undecryptable. Back up `ENCRYPTION_KEY` separately and offline;
  never commit it or a dump next to it. Rotating the key needs its own documented
  re-encrypt job.
- **Test a restore.** A backup you have never restored is a hypothesis.

### Validate before deploying

`./scripts/check-prod-compose.sh` inspects the overlay without starting
anything: it confirms both files parse, that `postgres`/`redis`/`api`/`web` all
have healthchecks, that the api healthcheck targets `/api/v1/health`, and that
only `web` publishes a port. Cheap enough for CI and for a pre-deploy check.

### Choose later

Cloud provider (Fly/Railway/Fly.io/etc.), Kubernetes, TLS termination, and log
aggregation are deliberately **not** decided here. The compose stack is a
self-contained baseline that runs anywhere Docker does; pick a platform when
there is a real requirement for it.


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

## Queue isolation (non-negotiable)

**No two environments may share a BullMQ queue.** A queue is identified by
*Redis database + key prefix*, so both must differ.

| Process | Redis | Prefix | Queue | Worker |
|---------|-------|--------|-------|--------|
| `bun run dev:api` | `REDIS_URL` (db 0) | `bull:dev:` | `push-send` | on |
| `bun run e2e` / `NODE_ENV=test` | `REDIS_URL_TEST` (db 1) | `bull:test:` | `push-send` | off in e2e |
| prod compose | `REDIS_URL` (db 0) | `bull:` | `push-send` | on |

Resolved in one place: `apps/api/src/config/queue-config.ts`. The queue *name*
is deliberately identical everywhere — isolation comes from the prefix, so job-id
semantics cannot drift between environments.

### Why this is enforced rather than documented

A dev API and the e2e API used to share one Redis, one prefix and one queue. A
dev API has its worker enabled, so it drained jobs the e2e suite had just
enqueued. Because e2e apps carry fake service-account keys, the dev worker's
`getAppClient()` hit a credential error and set `firebase_apps.is_active = false`
mid-test. The composer checkbox is `:disabled="!app.isActive"`, so the test failed
with **"app is inactive"** — a message pointing nowhere near the real cause.

Deploying compose without this isolation would have reproduced the same bug with
two containers instead of two processes.

### Defence in depth

1. **Namespace** — `bull:dev:` / `bull:test:` / `bull:` (above).
2. **Database** — `REDIS_URL_TEST`, defaulting to db 1. A test process pointed at
   db 0 is rewritten to db 1, because db 0 is dev/prod.
3. **Fail fast** — `startPushWorker()` calls `assertQueueIsolation()` and refuses
   to boot if `NODE_ENV=test` with a non-test prefix. A test worker on a shared
   namespace would otherwise fail silently: jobs would vanish into a foreign queue.
4. **Identity** — `GET /api/v1/health` reports `env`. A harness can ask "is what
   is answering on :3001 a test instance?" before sharing anything with it.
5. **Pre-flight guard** — `scripts/guard-e2e-isolation.sh`, wired into
   `bun run e2e`, refuses to start when :3001 answers and is not a test instance.

The guard **never kills another process**. `:3001` may be someone's real dev
server; terminating it silently would be worse than a failed test run. It prints
what to do and exits non-zero. Override with `DEV_API_PORT=<port>`, or check
alone with `bun run e2e:guard`.

### Test data

`bun run db:clean` deletes **only e2e-owned rows** (apps/devices/notifications
prefixed `E2E `, `UA `, `PROBE `, `e2e-`, `e2e-raw-token-`, or targeting an e2e
app). It no longer wipes the database, so registered Firebase apps and dev
notifications survive. It keys off names, not `is_active` — a status flag is not
a reliable marker once a dev worker can flip it.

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

## Language (i18n)

English and Ukrainian. English is the default **and** the fallback; Ukrainian is
an operator choice from the globe menu in the header, not a rewrite of the UI.

- **UI chrome only.** API error codes and zod validation messages stay English —
  they are a contract, not chrome.
- **No URL prefixes.** `strategy: 'no_prefix'`, so routes, bookmarks and the
  Playwright suite are identical in both locales. The choice lives in the
  `flare_locale` cookie.
- **Browser language is ignored.** `detectBrowserLanguage: false`, so a Ukrainian
  browser does not silently switch the panel and SSR output stays deterministic
  for tests.
- **`sendAt` is never localized.** It is rendered as explicit UTC regardless of
  locale; other timestamps follow the locale.

Two things to know if you touch this:

1. **Messages are preloaded** (`experimental.preload`). Because the locale is
   restored from a cookie *after* the i18n plugin runs, lazy per-locale loading
   would render the default locale and correct itself after hydration. Preloading
   makes the cookie apply on first paint. It costs payload size, which is only
   reasonable because the locale set is small and fixed (~215 keys each).
2. **`i18n/i18n.config.ts` must stay inside `apps/web/i18n/`.** The module scans
   `findPath('i18n.config', { cwd: i18nDir })`; a root-level copy is silently
   ignored, leaving `useI18n()` without messages so templates render raw key
   paths like `login.title`.

Adding a language: add `i18n/locales/<code>.json`, register it in the `locales`
array in `nuxt.config.ts`, and add the matching entry to `UI_LOCALES` in
`src/shared/lib/ui-locale.ts` (Nuxt UI ships 136 locales, so this is a lookup).
Keep `en` and every other locale at identical key sets — a missing key renders
English, not blank.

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