# Quickstart & Validation Guide: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)

&gt; **Status vocabulary (superseded):** Notification `status` is now  
&gt; `queued | scheduled | sent | partial | failed | cancelled`.  
&gt; There is no `completed`. See `specs/004-p3-templates-schedule-topics/`.  
&gt; This file is an historical snapshot; do not “fix” the enum in place.

## Purpose
This guide defines the end-to-end setup and validation scenarios to prove that the Phase 0 and Phase 1 MVP features function properly across the multi-app registry, notification dispatch, history tracking, and admin authentication workflows.

---

## 1. Prerequisites & Environment Setup

### Required Tools
- [Bun](https://bun.sh) (v1.1+)
- [Docker](https://www.docker.com/) and Docker Compose (for PostgreSQL 16+ and Redis 7+)

### Environment Variables (`.env`)
```bash
PORT=3001
API_BASE_URL=http://localhost:3001
DATABASE_URL=postgres://postgres:postgres@localhost:5432/flarepush
REDIS_URL=redis://localhost:6379
JWT_SECRET=super-secret-jwt-key-minimum-32-chars-long
ENCRYPTION_KEY=0123456789abcdef0123456789abcdef # 32-byte hex/string
```

---

## 2. Infrastructure Initialization

```bash
# 1. Start database and queue services
docker compose up -d postgres redis

# 2. Install monorepo dependencies
bun install

# 3. Generate & run database migrations
bun run db:generate
bun run db:migrate

# 4. Seed initial admin user and sample data
bun run db:seed
```

---

## 3. Starting the Applications

```bash
# Terminal 1: Start API backend
bun run dev:api # http://localhost:3001

# Terminal 2: Start Nuxt 4.5 frontend
bun run dev:web # http://localhost:3000
```

---

## 4. End-to-End Validation Scenarios

### Scenario 1: Authentication & Session Gate
1. Open browser at `http://localhost:3000/`.
2. Confirm automatic redirect to `http://localhost:3000/login`.
3. Submit invalid credentials: confirm validation toast and that access remains blocked.
4. Submit seeded administrator credentials (`admin@flarepush.internal` / `AdminPass123!`).
5. Confirm successful login and navigation to the dashboard shell (`/`).

### Scenario 2: Register Firebase Applications
1. Navigate to `/apps`.
2. Click **Add App**.
3. Enter Name: `Flare Consumer App`, Project ID: `flare-consumer-prod`.
4. Paste a valid test Service Account JSON configuration.
5. Submit: confirm app appears in the list as `Active`.
6. Inspect network response: verify that no `private_key` or `credentials_encrypted` fields are exposed in the JSON response payload.
7. Repeat and register a second app: `Flare Driver App` / `flare-driver-prod`.

### Scenario 3: Device Token Registration
1. Navigate to `/devices`.
2. Select app `Flare Consumer App`.
3. Add a test registration token (e.g. `fcm-token-consumer-001`) with platform `android`.
4. Confirm token appears in the table with masked display (`fcm-token...-001`).
5. Add a test token for `Flare Driver App` (`fcm-token-driver-001`).

### Scenario 4: Composing & Multi-App Dispatch
1. Navigate to `/notifications/send`.
2. Title: `System Maintenance Update`.
3. Body: `Scheduled maintenance will occur tonight at 02:00 UTC.`
4. Data: Add key `type` = `maintenance_alert`.
5. Target Apps: Multi-select both `Flare Consumer App` and `Flare Driver App`.
6. Click **Send Notification**.
7. Confirm immediate non-blocking UI response (<2s) with toast notification and redirect to history.

### Scenario 5: History & Delivery Breakdown
1. Navigate to `/notifications`.
2. Verify that the recent send appears at the top of the history list with status `completed` or `partial`.
3. Click the notification row to open details:
   - Verify targeted apps list displays both `Flare Consumer App` and `Flare Driver App`.
   - Verify per-app delivery counts: `successCount >= 1` per app (with mocked Firebase Admin).
   - Verify payload metadata matches the composed inputs.

---

## 5. Automated Verification Commands

```bash
# Run unit & integration tests with mocked Firebase
bun test

# Run TypeScript typechecks across all monorepo workspaces
bun run typecheck

# Run linter
bun run lint
```
