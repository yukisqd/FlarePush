# Feature Specification: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)

&gt; **Status vocabulary (superseded):** Notification `status` is now  
&gt; `queued | scheduled | sent | partial | failed | cancelled`.  
&gt; There is no `completed`. See `specs/004-p3-templates-schedule-topics/`.  
&gt; This file is an historical snapshot; do not “fix” the enum in place.

**Feature Branch**: `001-multi-app-push-mvp`

**Created**: 2026-10-05

**Status**: Draft

**Input**: User description: "Build Phase 0 + Phase 1 MVP only from PRODUCT.md: - multi-app registry, send to selected apps, history, auth - stack: Bun, Elysia.js, Nuxt 4.5, Nuxt UI, Tailwind, PostgreSQL, Drizzle, Redis+BullMQ - FSD on frontend, layered routes->service->repository on backend - no real FCM in tests, mock firebase-admin"

## Clarifications

### Session 2026-10-05

- Q: How should the system handle recipient device tokens when the push service reports them as unregistered or invalid during delivery? → A: Automatically delete or deactivate the invalid token from the database when the push service returns an unregistered/invalid token error.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Secure Administrator Authentication (Priority: P1)

An internal operator accesses the admin panel and must authenticate using secure credentials before viewing or interacting with any administrative functions or data. Unauthenticated visitors are redirected to the login interface.

**Why this priority**: Security foundation for the entire admin panel. Prevents unauthorized access to sensitive application configurations, project credentials, and notification broadcast controls.

**Independent Test**: Can be tested independently by attempting to navigate to dashboard and administrative routes without a session (verifying redirect to login), then submitting valid admin credentials, and confirming access to the application shell.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor, **When** they attempt to visit any administrative route (such as apps, notifications, or devices), **Then** they are redirected to the login view with an informative message.
2. **Given** an administrator on the login screen, **When** they enter valid email and password credentials, **Then** an authenticated session is established, and they are redirected to the primary dashboard navigation.
3. **Given** an administrator on the login screen, **When** they enter incorrect credentials, **Then** an error message is displayed and no session is created.
4. **Given** an authenticated administrator, **When** they choose to log out, **Then** their session is terminated immediately and subsequent navigation requires re-authentication.

---

### User Story 2 - Firebase App Registry & Credential Management (Priority: P1)

An administrator registers and manages multiple Firebase projects by providing a display name, project identifier, and service-account credentials. The system secures credentials at rest, never reveals private keys back to the client interface, and allows toggling an app's active status.

**Why this priority**: Core prerequisite for multi-tenant push dispatch. Without an app registry, no notifications can be targeted or sent.

**Independent Test**: Can be tested independently by adding two distinct Firebase projects with valid service-account configurations, verifying they appear in the app list without plaintext secrets, and toggling an app between active and inactive states.

**Acceptance Scenarios**:

1. **Given** an authenticated administrator, **When** they submit a new app with a display name, project ID, and valid service-account JSON, **Then** the application is registered as active, and sensitive private key material is never exposed in the interface response.
2. **Given** an administrator submitting an app, **When** the uploaded service-account JSON lacks mandatory identification fields (project ID, private key, or client email), **Then** the submission is rejected with actionable validation feedback.
3. **Given** a registered app, **When** an administrator edits its display name or deactivates it, **Then** the changes take effect immediately and inactive apps become unavailable for notification targeting.

---

### User Story 3 - Multi-App Notification Composition & Fan-Out Dispatch (Priority: P1)

An administrator composes a push notification containing a title, message body, and optional key-value data payload, selects one or more active Firebase applications as targets, and initiates dispatch. The system dispatches the message asynchronously across all selected projects without blocking the user interface.

**Why this priority**: Primary business function of the product. Replaces manual per-console push operations with a single unified composition and fan-out workflow.

**Independent Test**: Can be tested independently with mocked push services by selecting two registered apps, entering a title and body, submitting the send request, verifying immediate non-blocking confirmation, and verifying that recipient devices across both apps receive the message.

**Acceptance Scenarios**:

1. **Given** two active registered apps with registered device tokens, **When** an administrator inputs a title and body, selects both apps, and clicks Send, **Then** the system accepts the request immediately with a queued status, returns a submission confirmation, and dispatches the notification to tokens associated with both apps.
2. **Given** the notification composer, **When** an administrator attempts to send without entering a title, body, or selecting at least one active app, **Then** the form prevents submission and highlights the missing requirements.
3. **Given** an administrator composing a message, **When** they add custom key-value metadata pairs, **Then** the custom data is delivered alongside the notification payload.
4. **Given** a dispatch to multiple apps where one app encounters credential or connection errors while another succeeds, **Then** the system delivers to the valid app, marks the overall dispatch as partial failure, and records the specific error for the failing app.

---

### User Story 4 - Audit Trail & Delivery History (Priority: P2)

An administrator accesses a history log of all past notification sends to inspect what message was sent, which apps were targeted, when it occurred, who initiated it, and the breakdown of delivered versus failed counts per application.

**Why this priority**: Essential for operational visibility, compliance, and debugging failed delivery attempts.

**Independent Test**: Can be tested independently by sending notifications and verifying that history entries appear with correct metadata, status (queued, sent, partial, failed), and per-target delivery counts.

**Acceptance Scenarios**:

1. **Given** one or more completed or ongoing notification sends, **When** an administrator views the history page, **Then** a chronologically ordered list displays the notification title, timestamp, author, target app names, and summary status.
2. **Given** a notification row in the history list, **When** an administrator opens its detail view, **Then** they see the full message payload, custom data, list of targeted apps, and per-app delivery metrics (success count, failure count, error details).
3. **Given** a historical send record, **When** an operator views it, **Then** the record is immutable and cannot be modified or deleted.

---

### User Story 5 - Basic Device Token Management per App (Priority: P2)

An administrator views registered device tokens associated with each Firebase application and can register test tokens or remove stale tokens.

**Why this priority**: Needed to establish target recipient audiences per app for Phase 1 verification and operational token maintenance before automated client SDK registration is added.

**Independent Test**: Can be tested independently by viewing devices filtered by app, adding a token to an app, verifying it is included in subsequent sends, and removing a token so it is excluded from future sends.

**Acceptance Scenarios**:

1. **Given** an app with registered device tokens, **When** an administrator views the device management page, **Then** tokens are displayed in a paginated table with masked token strings and associated application identifiers.
2. **Given** an administrator on the device management view, **When** they add a device token associated with a specific app, **Then** the token is registered and becomes a recipient for future notifications sent to that app.
3. **Given** an existing registered device token, **When** an administrator unregisters or deletes the token, **Then** the token is removed and receives no further notifications.

---

### Edge Cases

- **Corrupted or Incompatible Service Account**: When credentials supplied during app registration fail signature or format validation, the app is rejected upfront with a clear descriptive error.
- **Revoked Credentials at Dispatch Time**: When a previously working Firebase project's credentials become invalid or revoked, dispatch to that target records a delivery failure, marks the app as requiring attention, and allows other target apps in the same batch to complete successfully.
- **Zero Recipients for Target App**: When an administrator selects an app that currently has zero registered device tokens, the system logs a completion record indicating zero deliveries without failing or stalling the queue.
- **Large Token Batches**: When an app has a large number of registered tokens, delivery is chunked in bounded batches (up to 500 recipients per call) so memory and connection quotas are not exceeded.
- **Network / Service Timeouts**: If a third-party push gateway experiences transient connectivity issues, individual app dispatch jobs record detailed failure diagnostics for operator investigation.
- **Simultaneous Target Selection**: If an administrator selects multiple apps that share common token identifiers, each token is evaluated strictly in the context of its own Firebase project credentials.
- **Stale or Unregistered Device Tokens**: When delivery encounters tokens that have been unregistered or uninstalled on client devices, the system automatically removes or deactivates them from the app's recipient list and records the specific count of pruned tokens in the delivery log.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST require authentication for all administrative screens and data-mutating operations.
- **FR-002**: System MUST allow administrators to create, read, update, and deactivate Firebase project records.
- **FR-003**: System MUST require a display name, project identifier, and valid service-account credentials for every registered application.
- **FR-004**: System MUST encrypt sensitive application credentials at rest and MUST NEVER return private keys or raw service-account secrets to the user interface.
- **FR-005**: System MUST allow administrators to compose notifications specifying a required title, required body, and optional key-value data attributes.
- **FR-006**: System MUST require the selection of at least one active Firebase application before allowing a notification to be sent.
- **FR-007**: System MUST process notification dispatch asynchronously so that the composer UI receives immediate confirmation without waiting for push network round-trips.
- **FR-008**: System MUST isolate delivery across target applications such that failure in one application does not abort delivery to other selected applications.
- **FR-009**: System MUST batch token delivery in chunks not exceeding 500 recipients per gateway call.
- **FR-010**: System MUST record an immutable history entry for every dispatch, including title, body, optional data, creator identity, submission timestamp, and target applications.
- **FR-011**: System MUST record per-target delivery outcomes, capturing success count, failure count, and failure error messages.
- **FR-012**: System MUST support status tracking for notifications through lifecycle stages: queued, completed, partially failed, and failed.
- **FR-013**: System MUST allow viewing registered devices filtered by application with pagination support.
- **FR-014**: System MUST ensure device tokens are uniquely constrained per application.
- **FR-015**: System MUST mask device token values in the user interface to safeguard user privacy while allowing identification.
- **FR-016**: System MUST allow administrators to register device tokens for an application and delete existing tokens.
- **FR-017**: System MUST prevent deactivated applications from being selected in the notification composer.
- **FR-018**: System MUST display user-friendly error messages and form validation cues when inputs violate constraints.
- **FR-019**: System MUST automatically delete or deactivate device tokens from the active database when the push service returns an unregistered or invalid token error during delivery.

### Key Entities

- **Administrator**: An authenticated operator with system-wide access to manage apps, compose notifications, inspect devices, and review audit history. Key attributes: unique identifier, email, credential hash, creation timestamp.
- **Firebase App**: A managed external Firebase project configuration. Key attributes: unique identifier, human-readable name, Firebase project identifier, encrypted credentials payload, active status flag, created and updated timestamps.
- **Device**: A registered push notification recipient token scoped to an app. Key attributes: unique identifier, foreign reference to Firebase App, device push token string, platform identifier (e.g., android, ios, web), last-seen timestamp, metadata attributes.
- **Notification**: A distinct message broadcast event. Key attributes: unique identifier, title, body, optional key-value data dictionary, overall delivery status (queued, completed, partial, failed), reference to creator administrator, creation timestamp.
- **Notification Target**: A join mapping linking a Notification to one of its intended Firebase Apps. Key attributes: reference to Notification, reference to Firebase App.
- **Delivery Log**: The delivery outcome report for a specific application target within a notification dispatch. Key attributes: unique identifier, reference to Notification, reference to Firebase App, count of successfully delivered tokens, count of failed tokens, error details and diagnostics.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An authenticated administrator can register a new Firebase application in under 60 seconds from the user interface.
- **SC-002**: Dispatching a notification to 1 or more applications returns an acceptance confirmation to the operator within 2 seconds.
- **SC-003**: 100% of initiated notification dispatches generate an immutable history entry with associated per-target delivery records.
- **SC-004**: In a multi-app dispatch where 1 app's credentials fail, 100% of remaining healthy target applications complete delivery without failure propagation.
- **SC-005**: 0% of private keys or raw service-account secrets are ever exposed in client responses or client-facing views.
- **SC-006**: Operators can filter and view past notification history and inspect per-app delivery statistics in under 3 clicks from any administrative view.

## Assumptions

- Initial administrator credentials are provided via a bootstrap seeding process during environment setup.
- Rich media attachments (image file uploads to object storage and image previews) belong to Phase 2 and are excluded from this Phase 0 + Phase 1 MVP.
- Direct public client self-registration endpoints, topic subscriptions, and scheduled time-delayed delivery are deferred to subsequent phases. In Phase 1, dispatch targets all registered device tokens associated with the selected apps.
- A single administrative role meets all operator access requirements for this phase.
- Notification data payloads are restricted to string-to-string key-value pairs per standard push delivery protocols.
