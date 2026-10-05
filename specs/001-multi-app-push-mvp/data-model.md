# Data Model Specification: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)

&gt; **Status vocabulary (superseded):** Notification `status` is now  
&gt; `queued | scheduled | sent | partial | failed | cancelled`.  
&gt; There is no `completed`. See `specs/004-p3-templates-schedule-topics/`.  
&gt; This file is an historical snapshot; do not “fix” the enum in place.

## Overview
This document defines the relational database schema, entities, relationships, constraints, and validation rules for the Multi-App Firebase Push Admin Panel using **PostgreSQL 16+** and **Drizzle ORM**.

---

## Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ notifications : "creates"
    firebase_apps ||--o{ devices : "has"
    firebase_apps ||--o{ notification_targets : "targeted by"
    firebase_apps ||--o{ deliveries : "delivers via"
    notifications ||--|{ notification_targets : "targets"
    notifications ||--o{ deliveries : "generates"

    users {
        uuid id PK "gen_random_uuid()"
        text email UK "not null"
        text password_hash "not null"
        text role "default 'admin'"
        timestamptz created_at "default now()"
        timestamptz updated_at "default now()"
    }

    firebase_apps {
        uuid id PK "gen_random_uuid()"
        text name "not null"
        text firebase_project_id UK "not null"
        text credentials_encrypted "not null"
        boolean is_active "default true"
        timestamptz created_at "default now()"
        timestamptz updated_at "default now()"
    }

    devices {
        uuid id PK "gen_random_uuid()"
        uuid firebase_app_id FK "not null"
        text token "not null"
        text platform "not null (android|ios|web)"
        timestamptz last_seen "default now()"
        jsonb metadata "default '{}'"
        timestamptz created_at "default now()"
        timestamptz updated_at "default now()"
    }

    notifications {
        uuid id PK "gen_random_uuid()"
        text title "not null"
        text body "not null"
        text image_url "nullable"
        jsonb data "default '{}'"
        text status "default 'queued' (queued|completed|partial|failed)"
        uuid created_by FK "not null"
        timestamptz created_at "default now()"
        timestamptz updated_at "default now()"
    }

    notification_targets {
        uuid notification_id PK,FK "not null"
        uuid firebase_app_id PK,FK "not null"
    }

    deliveries {
        uuid id PK "gen_random_uuid()"
        uuid notification_id FK "not null"
        uuid firebase_app_id FK "not null"
        integer success_count "default 0"
        integer failure_count "default 0"
        jsonb error "nullable"
        timestamptz created_at "default now()"
        timestamptz updated_at "default now()"
    }
```

---

## Detailed Table Specifications

### 1. `users`
Stores administrative operators permitted to manage Firebase applications and dispatch notifications.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, `gen_random_uuid()` | Unique user identifier |
| `email` | `VARCHAR(255)` | Unique, Not Null | Admin email address used for login |
| `password_hash` | `TEXT` | Not Null | Hashed password (Argon2 / bcrypt via `Bun.password`) |
| `role` | `VARCHAR(50)` | Not Null, Default `'admin'` | System access role |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Account creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Account last update timestamp |

**Indexes & Constraints**:
- `users_email_unique`: Unique index on `email`.

---

### 2. `firebase_apps`
Stores Firebase project configurations and encrypted service-account credentials.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, `gen_random_uuid()` | Unique app record identifier |
| `name` | `VARCHAR(255)` | Not Null | Human-readable project display name |
| `firebase_project_id` | `VARCHAR(255)` | Unique, Not Null | Canonical Firebase / GCP Project ID |
| `credentials_encrypted` | `TEXT` | Not Null | AES-256-GCM ciphertext (`iv:tag:ciphertext` base64) |
| `is_active` | `BOOLEAN` | Not Null, Default `TRUE` | Whether the app is available for sending |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Record creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Record modification timestamp |

**Validation Rules**:
- Uploaded JSON must contain non-empty `project_id`, `private_key`, and `client_email`.
- `credentials_encrypted` is never queried or returned to the client.

---

### 3. `devices`
Stores registered push notification tokens mapped to a specific Firebase application.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, `gen_random_uuid()` | Unique device registration ID |
| `firebase_app_id` | `UUID` | Not Null, Foreign Key → `firebase_apps(id)` ON DELETE CASCADE | Associated Firebase application |
| `token` | `TEXT` | Not Null | FCM device registration token |
| `platform` | `VARCHAR(50)` | Not Null, Check `('android', 'ios', 'web')` | Target client platform |
| `last_seen` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Timestamp of last activity / registration |
| `metadata` | `JSONB` | Not Null, Default `'{}'` | Client metadata (app version, OS version) |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Token registration timestamp |
| `updated_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Token last update timestamp |

**Indexes & Constraints**:
- Unique compound constraint: `UNIQUE (firebase_app_id, token)`.
- Index on `(firebase_app_id, created_at DESC)`.

---

### 4. `notifications`
Represents an individual push message broadcast event.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, `gen_random_uuid()` | Unique notification identifier |
| `title` | `VARCHAR(255)` | Not Null | Push notification title |
| `body` | `TEXT` | Not Null | Push notification body text |
| `image_url` | `TEXT` | Nullable | Optional image URL (must be valid HTTPS URL if set) |
| `data` | `JSONB` | Not Null, Default `'{}'` | Custom string:string key-value payload |
| `status` | `VARCHAR(50)` | Not Null, Default `'queued'` | Lifecycle: `'queued'`, `'completed'`, `'partial'`, `'failed'` |
| `created_by` | `UUID` | Not Null, Foreign Key → `users(id)` | Administrator who composed the message |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Status update timestamp |

**Validation Rules**:
- `title` length: 1 to 255 characters.
- `body` length: 1 to 4096 characters.
- `data` payload: map of string to string, total payload size <= 4KB.

---

### 5. `notification_targets`
Join table establishing the many-to-many relationship between a notification and its targeted Firebase applications.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `notification_id` | `UUID` | Not Null, Foreign Key → `notifications(id)` ON DELETE CASCADE | Associated notification |
| `firebase_app_id` | `UUID` | Not Null, Foreign Key → `firebase_apps(id)` ON DELETE CASCADE | Targeted Firebase application |

**Indexes & Constraints**:
- Composite Primary Key: `PRIMARY KEY (notification_id, firebase_app_id)`.

---

### 6. `deliveries`
Records delivery execution metrics and diagnostics for each targeted application.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, `gen_random_uuid()` | Unique delivery record identifier |
| `notification_id` | `UUID` | Not Null, Foreign Key → `notifications(id)` ON DELETE CASCADE | Associated notification |
| `firebase_app_id` | `UUID` | Not Null, Foreign Key → `firebase_apps(id)` ON DELETE CASCADE | Target application |
| `success_count` | `INTEGER` | Not Null, Default `0` | Count of successfully delivered tokens |
| `failure_count` | `INTEGER` | Not Null, Default `0` | Count of failed tokens |
| `error` | `JSONB` | Nullable | Diagnostic error details / gateway response codes |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Job completion timestamp |
| `updated_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Record modification timestamp |

**Indexes & Constraints**:
- Index on `(notification_id)`.
- Index on `(firebase_app_id)`.

---

## State Transitions (Notification Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> queued : POST /api/v1/notifications
    queued --> completed : All target apps deliver with 0 token failures
    queued --> partial : Some apps or tokens succeed, but at least 1 failed
    queued --> failed : All target apps fail to deliver
```
