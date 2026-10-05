# [AGENTS.md](http://AGENTS.md) — Firebase Push Admin Panel

&gt; Read this before writing any code. Follow it strictly. This is a planning-phase project — no legacy code, greenfield setup.  

## 1. Project Snapshot

Admin panel to send Firebase Cloud Messaging (FCM) push notifications to a **variable number of Firebase apps/projects**.  

Core capabilities:  

1. CRUD for Firebase apps (multiple service accounts).
2. Compose + send notification to **selected apps** (1..N).
3. Support **image** in notification (upload or URL).
4. Manage subscribed devices/tokens per app.
5. History/logs of sends.

Stack: Monorepo + `Bun + Elysia.js` (API) + `Nuxt 4.5 + Nuxt UI + TailwindCSS` (Web) + `PostgreSQL + Drizzle ORM` + `Redis (queue/cache)`.  

## 2. Tech Stack - Do Not Deviate

- Runtime: `Bun` (latest). Package manager: `bun`.  
- Backend: `Elysia.js` + `@elysiajs/cors`, `@elysiajs/jwt`, `@elysiajs/swagger`. Validation: `zod` + `elysia` TypeBox bridge — source of truth is `packages/shared` zod schemas.  
- Frontend: `Nuxt 4.5`, `Nuxt UI`, `TailwindCSS`, `ofetch`, `pinia` (only if composable insufficient).  
- DB: `PostgreSQL 16+`, `drizzle-orm` + `drizzle-kit` for migrations.  
- Queue/Cache: `Redis 7+` + `BullMQ`. Use for async sends. Do not send 10k+ tokens synchronously in request handler.  
- Storage for images: S3-compatible (MinIO locally). No base64 in DB.  
- Tests: `bun:test` or `vitest` for unit, `supertest-like Elysia inject` for integration, `playwright` for E2E.  
- Firebase: `firebase-admin` latest. One cached [`admin.app.App`](http://admin.app.App) per `firebase_[apps.id](http://apps.id)`.

## 3. Monorepo Structure
 ```  
apps/  
  api/                 # Bun + Elysia backend  
    src/  
      index.ts         # Elysia app assembly, plugins only  
      routes/          # thin handlers -&gt; call services, no SQL here  
      services/        # firebase.service, notification.service, device.service, auth.service, upload.service, crypto.service  
      repositories/    # drizzle queries only  
      plugins/         # auth, error-handler, logger, rate-limit, swagger  
      db/              # client, schema re-export  
  web/                 # Nuxt 4.5 frontend  
    app/               # layouts, middleware, plugins, error.vue  
    pages/             # routes only: index, apps, notifications/send, notifications/index, devices  
    src/  
      widgets/         # AppSelector, NotificationComposer, DeviceTable  
      features/        # send-notification, manage-apps, upload-image, auth  
      entities/        # app, notification, device (api.ts, model.ts, ui.vue)  
      shared/          # ui wrappers, lib/api-client, config  
packages/  
  shared/              # zod schemas, types, constants (FCM limits, payload builder)  
drizzle/               # schema.ts, migrations/, seed.ts  
docker-compose.yml     # postgres, redis, minio  
```  

No cross-imports: \`apps/web `->` packages/shared `OK.` apps/api `->` packages/shared `OK. Never` web `<->` api `directly. Never import` widgets `into` entities`.`  

`## 4. Backend Rules (Elysia)`  

`Layering:` routes -&gt; service -&gt; repository -&gt; db`. Routes validate input, services contain business logic, repositories contain Drizzle only.`  

`- All routes prefixed` /api/v1`. Use REST:` GET /apps`,` POST /apps`,` POST /notifications`,` GET /devices?appId=`,` POST /devices/register`,` POST /upload/image`.`  
`- Every input validated with shared zod schema. Return` 422 `with` { issues } `on validation fail.`  
`- Error shape always:` { error: { code, message } }`. Use central error plugin.`  
`- Auth: JWT Bearer for admin routes.` POST /devices/register `can be public with rate-limit + app API key if needed — ask before making public.`  
`- Sending flow:` POST /notifications `{ title, body, imageUrl?, data?, appIds[] } -> create` notifications `row -> create` notification_targets `-> enqueue BullMQ job per appId -> worker batches tokens by 500 ->` sendEachForMulticast `-> write` deliveries `log. Never loop` send() `per token.`  
`- FCM payload builder lives in` packages/shared`: uses` notification: { title, body, imageUrl } `+` data `+` android.notification.imageUrl `+` apns.fcm_options.image`.`  

`## 5. Frontend Rules (Nuxt 4.5 + FSD)`  

`Strict Feature-Sliced Design. Public API per slice via` index.ts`.`  

`-` pages/`: thin, only compose widgets + check` definePageMeta({ middleware: ['auth'] })`.`  
`-` widgets/`: composite, stateful (e.g.` NotificationComposer.vue `with app multi-select + image preview).`  
`-` features/`: user actions (e.g.` features/send-notification/api.ts`,` useSendNotification.ts`).`  
`-` entities/`: domain models + read-only UI (e.g.` entities/app/api.ts`,` AppCard.vue`).`  
`-` shared/`:` shared/api/client.ts `(typed ofetch using runtimeConfig.apiBase),` shared/ui/\*`,` shared/lib/\*`.`  
`- Use Nuxt UI components only (`UButton`,` UInput`,` USelectMenu`,` UTable`,` UModal`,` UFileUpload`). No raw Tailwind for buttons/inputs. Tailwind for layout only.`  
`- State:` useState `/ composables first. Pinia only for` selectedApps`,` auth`.`  
`- Never hardcode API URLs. Use` useRuntimeConfig().public.apiBase`.`  
`- All forms: vee-validate or Nuxt UI form + zod schema from` packages/shared`.`  

`## 6. Database Rules (Drizzle)`  

`Tables:` users`,` firebase_apps(id, name, firebase_project_id unique, credentials_encrypted text, is_active)`,` devices(id, firebase_app_id FK, token, platform, last_seen, metadata jsonb, UNIQUE(app_id, token))`,` notifications(id, title, body, image_url, data jsonb, status, created_by)`,` notification_targets(notification_id, firebase_app_id)`,` deliveries(id, notification_id, firebase_app_id, success_count, failure_count, error jsonb)`.`  

`- UUID PKs (`gen_random_uuid()`),` created_at/updated_at timestamptz default now()`.`  
`- All migrations via` drizzle-kit generate/migrate`. Never hand-edit SQL in` migrations/`. Never use` db push `in prod.`  
`- Repositories only place with` [db.select/insert](http://db.select/insert`)`. Services never import` db `directly except via repo.`  

`## 7. Firebase / Crypto / Upload Rules`  

`-` crypto.service`:` AES-256-GCM `with` ENCRYPTION_KEY `(32 bytes from env). Format:` iv:tag:ciphertext `base64. Decrypt only in-memory in` firebase.service`.`  
`-` firebase.service`:` getAppClient(firebaseAppId) `loads row, decrypts,` admin.initializeApp({ credential: admin.credential.cert(json) }, 'app\_'+id) `cached in` Map`. On` auth/invalid-credential `mark` is_active=false `+ log.`  
`- Always validate service-account JSON has` project_id, private_key, client_email `before save. Never return decrypted credentials to frontend. Never log credentials/tokens.`  
`- Images: accept` png/jpg/webp &lt;= 1MB`, return public URL. FCM image must be` [https://](https://`) `public URL.`  

`## 8. Testing Rules (Mandatory)`  

`No PR without tests. Mock` firebase-admin`, never hit real FCM in tests.`  

`- Unit: payload builder, crypto roundtrip, app selector logic, zod schemas. Location` *.test.ts `next to file.` bun test`.`  
`- Integration: Elysia app + test Postgres (docker) + mocked Firebase. Test: create app -> register device -> send to 2 apps -> assert` deliveries `rows.`  
`- E2E (Playwright): login, create app, send notification with image, list devices/history.`  
`- Coverage gate: services >80%. Run` bun run lint`,` bun run typecheck`,` bun test `in CI.`  

`## 9. Always / Never`  

`**Always:**`  
`- TypeScript` strict`, no` any`. Use shared types.`  
`- Sanitize` data `payload (string:string, <4KB).`  
`- Paginate lists (`limit&lt;=100`, cursor/offset).`  
`- Structured logs with` requestId, appId, notificationId `(pino).`  

`**Never:**`  
`-` NEVER `store service-account JSON plaintext,` NEVER `commit` .env`,` NEVER `put tokens/keys in logs or frontend store.`  
`-` NEVER SELECT *`,` NEVER `N+1 queries,` NEVER `business logic in Vue components or Elysia route handlers.`  
`-` NEVER` add new dep without Bun + ESM support check.  

## 10. Commands

```bash  
bun install  
docker compose up -d # postgres, redis, minio  
bun run db:generate &amp;&amp; bun run db:migrate &amp;&amp; bun run db:seed  
bun run dev:api # localhost:3001  
bun run dev:web # localhost:3000  
bun test &amp;&amp; bun run typecheck &amp;&amp; bun run lint  
```  

Env required: \`DATABASE_URL, REDIS_URL, JWT_SECRET, ENCRYPTION_KEY, S3_ENDPOINT, S3_BUCKET, API_BASE_URL\`.  

Definition of Done: typed, validated with shared schema, Drizzle migration included, unit+integration test green, no secrets leaked, FSD import rules pass, docs updated.