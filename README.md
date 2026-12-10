<div align="center">

<img src="docs/logo.svg" width="72" height="72" alt="FlarePush logo" />

# FlarePush

**One panel for push notifications across all your Firebase apps.**

Compose once and send to any number of Firebase projects. Pick devices or topics, attach images, schedule sends, and see delivery results for every app.

[![License: MIT](https://img.shields.io/badge/license-MIT-4f46e5.svg)](LICENSE)
![Bun](https://img.shields.io/badge/Bun-runtime-000?logo=bun&logoColor=white)
![Elysia](https://img.shields.io/badge/Elysia-API-7c3aed)
![Nuxt](https://img.shields.io/badge/Nuxt_4-UI-00DC82?logo=nuxt&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)

[Features](#features) · [Quick start](#quick-start) · [How sending works](#how-sending-works) · [Deploy](#deploy) · [Operations guide](docs/OPERATIONS.md)

<br />

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/dashboard-light.png" />
  <img src="docs/screenshots/dashboard-dark.png" alt="FlarePush dashboard showing app and send counts, quick actions, and recent sends with per-app delivery results" width="100%" />
</picture>

</div>

---

## Why FlarePush

If you ship several apps, each with its own Firebase project, the Firebase console makes you send the same notification once per project. FlarePush stores each project's service account (encrypted), so one compose screen can reach any of them. Delivery is queued in the background and batched the way FCM expects.

## Features

|  |  |
|---|---|
| 🎯 **Multi-app sends** | Pick 1…N Firebase projects per notification. For each app, choose *all device tokens* or a single *FCM topic*. |
| 🖼️ **Rich images** | Upload images (PNG/JPG/WEBP, ≤ 1 MB) to S3/MinIO, pick from the image library, or paste a URL. Uploaded images can be pinned or deleted after a set time. |
| ⏰ **Scheduling** | Set an explicit UTC send time. Scheduled sends can be cancelled until they fire. |
| 🧩 **Templates** | Save title, body, image and data payloads and reuse them in one click. |
| 📊 **Delivery history** | See per-app success and failure counts, statuses (`queued → sent / partial / failed`), and FCM error details. |
| 📱 **Device registry** | Device tokens per app and platform. Tokens are always masked in the UI. |
| 👀 **Live preview** | See the notification as a device would show it while you type. |
| 🌍 **i18n** | English and Ukrainian, switched from the sidebar. |
| 🌗 **Dark & light** | A minimal, keyboard-friendly UI that follows your system theme. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/compose.png" alt="Compose screen: choose target apps, set each app's delivery mode, with a live preview" /><br /><sub><b>Compose:</b> choose target apps, set each app's delivery mode, and watch the live preview.</sub></td>
    <td width="50%"><img src="docs/screenshots/history.png" alt="History table with statuses, target apps and topics, delivery counts and UTC schedule times" /><br /><sub><b>History:</b> status, targets, topics and delivery counts for every send.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/apps.png" alt="Firebase apps as cards with active state and project IDs" /><br /><sub><b>Apps:</b> each Firebase project, with its service account encrypted at rest.</sub></td>
    <td><img src="docs/screenshots/login.png" alt="Sign-in screen" /><br /><sub><b>Sign in:</b> JWT-protected admin access.</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/mobile.png" alt="Dashboard on a phone" width="260" /><br /><sub>Works on a phone, too.</sub></p>

## Quick start

**Requirements:** [Bun](https://bun.sh) and Docker. You only need a Firebase service account with FCM enabled for *real* sends.

```bash
git clone https://github.com/yukisqd/FlarePush.git && cd FlarePush
bun install
cp .env.example .env            # dev defaults work out of the box
docker compose up -d            # postgres, redis, minio
bun run db:migrate && bun run db:seed
bun run dev:api                 # http://localhost:3001  (Swagger at /swagger)
bun run dev:web                 # http://localhost:3000
```

Sign in as `admin@flarepush.internal` / `AdminPass123!`. Then add a Firebase app by pasting its service-account JSON, and send.

> [!WARNING]
> Those are **development** defaults. Before exposing an instance, set `ADMIN_INITIAL_PASSWORD` before the first seed (or change the password right after), and replace `JWT_SECRET`, `ENCRYPTION_KEY` and the MinIO credentials with strong random values.

To send images that reach real devices, the bucket must be publicly readable over HTTPS. Run `bun run images:setup` and see [Images that actually reach a device](docs/OPERATIONS.md#images-that-actually-reach-a-device).

## How sending works

```mermaid
flowchart LR
    UI[Nuxt panel] -->|POST /api/v1/notifications| API[Elysia API]
    API -->|notification + targets| DB[(PostgreSQL)]
    API -->|one job per app| Q[[BullMQ / Redis]]
    Q --> W[Push worker]
    W -->|decrypt in memory| FB[firebase-admin<br/>cached client per app]
    FB -->|sendEachForMulticast<br/>batches of 500 · or topic| FCM((FCM))
    W -->|success / failure counts| DB
```

1. The API validates the payload with shared **zod** schemas. It writes a `notifications` row plus one `notification_targets` row per app, then enqueues **one BullMQ job per app**. Scheduled sends use delayed jobs.
2. The worker loads that app's service account, **decrypts it in memory only** (AES-256-GCM), and reuses a cached `firebase-admin` client.
3. Tokens go out in **batches of 500** via `sendEachForMulticast` (or a single topic message). Nothing ever sends one token at a time.
4. Results land in `deliveries`, and the notification moves to `sent`, `partial` or `failed`. If FCM reports an invalid credential, the worker deactivates that app.

The FCM payload builder lives in `packages/shared`. It sets `notification.imageUrl`, `android.notification.imageUrl` and `apns.fcm_options.image` with `mutable-content`, so images work on Android, the web and iOS. iOS needs a Notification Service Extension; see the [snippet](docs/OPERATIONS.md#images-that-actually-reach-a-device).

## Tech stack

| Layer | Choice |
|---|---|
| Runtime / package manager | Bun |
| API | Elysia.js · JWT · Swagger · zod |
| Web | Nuxt 4 · Nuxt UI · Tailwind CSS 4 · Feature-Sliced Design |
| Data | PostgreSQL 16 · Drizzle ORM (migrations via drizzle-kit) |
| Queue | Redis 7 · BullMQ |
| Images | S3-compatible storage (MinIO locally) |
| Tests | `bun:test` (unit + API integration) · Playwright (E2E) |

```text
apps/api          Elysia API: routes → services → repositories, plus the BullMQ worker
apps/web          Nuxt admin UI (FSD: pages → widgets → features → entities → shared)
packages/shared   zod schemas, FCM payload builder, shared types and limits
drizzle/          schema, migrations, seed
e2e/              Playwright specs
docs/             operations guide, screenshots
```

## Security

- Service-account JSON is **encrypted at rest** (AES-256-GCM, `ENCRYPTION_KEY`). It is decrypted only in API memory and never returned to the browser.
- Credentials, raw tokens and keys are **never logged**. Device tokens are masked in the UI.
- Every admin route requires a **JWT**. The health endpoint is checked to make sure it leaks no secrets.
- `firebase-admin` is **always mocked in tests**, so the suite never calls real FCM.

Found a vulnerability? Please open a private security advisory on GitHub rather than a public issue.

## Development

```bash
bun test                 # unit + API integration
bun run typecheck        # shared + api + web
bun run lint             # eslint
bun run e2e              # Playwright, on its own ports and isolated queue
```

- **Architecture rules** (layering, FSD import boundaries, Always/Never): [`AGENTS.md`](AGENTS.md)
- **Product scope and phases:** [`PRODUCT.md`](PRODUCT.md)
- **Design system** (tokens, type, components): [`DESIGN.md`](DESIGN.md)
- **Environment, deploy, backups, health, queue isolation:** [`docs/OPERATIONS.md`](docs/OPERATIONS.md)

## Deploy

The repo ships container images for the API and the web app, plus a production compose overlay:

```bash
cp .env.example .env     # set strong secrets and API_PUBLIC_URL
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile prod up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile prod exec api bun drizzle/migrate.ts
curl -s http://localhost:3001/api/v1/health
```

Exposure, migrations, backup/restore and validation are covered in the [operations guide](docs/OPERATIONS.md#production-compose).

## Contributing

Issues and PRs are welcome. Before opening a PR, run `bun test && bun run typecheck && bun run lint`, add tests for new behaviour, and follow the layering rules in [`AGENTS.md`](AGENTS.md).

## License

[MIT](LICENSE) © 2026 ex1side
