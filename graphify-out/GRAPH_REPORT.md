# Graph Report - FlarePush  (2026-10-05)

## Corpus Check
- 240 files · ~143,058 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 14 file(s) not represented in the graph (top: (none) 11, .example 1, .css 1)

## Summary
- 2395 nodes · 2752 edges · 176 communities (167 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.83)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `37accfd8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- devices.vue
- speckit-analyze/SKILL.md
- ⚡ Bun Development - Detailed Guide
- api/src/index.ts
- ElysiaJS Development Skill
- common.sh
- SSR Best Practices
- BullMQ Specialist
- pages/index.vue
- apps.vue
- package.json
- api/package.json
- Data Fetching Best Practices
- Deployment
- speckit.analyze.md
- Config
- Tasks: [FEATURE NAME]
- OpenAPI Plugin
- Module Authoring
- web/package.json
- Config
- auth.service.ts
- Components Auto-imports
- Research & Architectural Decisions: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)
- send.vue
- Drizzle ORM Schema Style Guide
- app.service.ts
- ElysiaJS: Routing, Handlers & Context
- shared/src/index.ts
- Customizing components
- elysia
- Nuxt Layers
- notification.service.ts
- Conventions
- push-worker.ts
- Config
- Unit Testing
- CLI Commands
- schemas/index.ts
- Common field patterns
- Model
- AppModal.vue
- Lifecycle Hooks
- Key Directories
- Routing
- Composables Auto-imports
- Execution Steps
- Components
- Execution Steps
- Data Fetching
- Utilities
- OpenTelemetry Plugin - SKILLS.md
- Plugins
- Validation Schema - SKILLS.md
- shared/package.json
- shared-schemas.ts
- Quickstart & Validation Guide: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)
- error
- Config
- Config
- Lifecycle
- WebSocket
- Creating Modules
- Server Routes
- Component Selection
- Elysia-Specific Types
- Nuxt Configuration
- Deployment
- Built-in Components
- Feature Specification: [FEATURE NAME]
- Chat Layout
- Drizzle Integration
- State Management
- Rendering Modes
- compilerOptions
- Detailed Table Specifications
- speckit-plan/SKILL.md
- speckit-specify/SKILL.md
- speckit-tasks/SKILL.md
- HTML
- Core Principles
- Core Principles
- compilerOptions
- Tasks: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)
- compilerOptions
- React Email Integration
- Server Timing Plugin
- Eden Treaty
- Macro
- Typebox Validation (Elysia.t)
- Dashboard Layout
- Landing Page Layout
- Redis Core
- Better Auth Integration
- Cloudflare Worker Integration
- Expo Integration
- Docs Layout
- Editor Layout
- Nuxt UI
- FlarePush — Firebase Push Admin Panel
- Implementation Plan: [FEATURE]
- NotificationComposer.vue
- Specification Quality Checklist: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)
- Feature Specification: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)
- AI SDK Integration
- Next.js Integration
- Tanstack Start Integration
- Vercel Integration
- GraphQL Apollo
- GraphQL Yoga
- Fullstack Dev Server
- speckit-checklist/SKILL.md
- Data Tables
- routes/auth.ts
- AppSelector.vue
- Implementation Plan: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)
- Astro Integration - SKILLS.md
- Node.js Integration
- Nuxt Integration
- Prisma Integration
- node_modules_bun_vue_3_5_43_1fb4c65d43e298b9_node_modules_vue_index
- nuxt/SKILL.md
- speckit-clarify/SKILL.md
- speckit-implement/SKILL.md
- Auth Forms
- DeviceTable.vue
- compilerOptions
- User Scenarios & Testing *(mandatory)*
- [AGENTS.md](http://AGENTS.md) — Firebase Push Admin Panel
- Deno Integration
- SvelteKit Integration
- Key components
- Implementation Plan: UI Design Polish & Typography Refinement
- speckit-constitution/SKILL.md
- Overlays
- apiFetch
- Guard
- Navigation
- speckit-taskstoissues/SKILL.md
- Building
- [CHECKLIST TYPE] Checklist: [FEATURE NAME]
- Bearer
- Elysia Behavior Differences from TypeBox
- Body
- Error Handling
- builder.ts
- EXECUTION.md
- Dependencies & Execution Order
- Phase 4: User Story 2 - Firebase App Registry & Credential Management (Priority: P1)
- Phase 6: User Story 3 - Multi-App Notification Composition & Fan-Out Dispatch (Priority: P1)
- Phase 7: User Story 4 - Audit Trail & Delivery History (Priority: P2)
- device.service.ts
- Tasks: UI Design Polish & Typography Refinement
- 1. Typography Integration Strategy: Geist & Geist Mono
- drizzle/schema.ts
- 1. Design System Entities
- Quickstart Validation Guide: UI Design Polish & Geist Typography
- dependencies
- speckit.plan.md
- speckit.specify.md
- speckit.tasks.md
- Widget Styling Contract: UI Polish & Indentation Hierarchy
- speckit.checklist.md
- speckit.clarify.md
- speckit.implement.md
- Parameters
- speckit.constitution.md
- speckit.taskstoissues.md

## God Nodes (most connected - your core abstractions)
1. `elysia` - 23 edges
2. `ElysiaJS Development Skill` - 21 edges
3. `Config` - 20 edges
4. `Components` - 17 edges
5. `drizzle-orm` - 16 edges
6. `Module Authoring` - 16 edges
7. `appRepository` - 15 edges
8. `apiFetch()` - 15 edges
9. `Data Fetching Best Practices` - 15 edges
10. `Validation Schema - SKILLS.md` - 15 edges

## Surprising Connections (you probably didn't know these)
- `6. `deliveries`` --references--> `error()`  [INFERRED]
  specs/001-multi-app-push-mvp/data-model.md → .agents/skills/elysiajs/examples/error.ts
- `Constitution Check` --references--> `AppResponse`  [INFERRED]
  specs/002-polish-ui-design/plan.md → packages/shared/src/schemas/index.ts
- `Constitution Check` --references--> `CreateNotificationInput`  [INFERRED]
  specs/002-polish-ui-design/plan.md → packages/shared/src/schemas/index.ts
- `Deduplication` --references--> `seed()`  [INFERRED]
  .agents/skills/elysiajs/references/plugin.md → drizzle/seed.ts
- `Rules` --references--> `error()`  [INFERRED]
  .agents/skills/nuxt-ui/references/guidelines/component-selection.md → .agents/skills/elysiajs/examples/error.ts

## Import Cycles
- None detected.

## Communities (176 total, 9 thin omitted)

### Community 0 - "devices.vue"
Cohesion: 0.09
Nodes (15): apps, devices, errorMessage, handleDelete(), handleRegisterSubmit(), isLoading, isModalOpen, isSubmitting (+7 more)

### Community 1 - "speckit-analyze/SKILL.md"
Cohesion: 0.08
Nodes (25): 1. Initialize Analysis Context, 2. Load Artifacts (Progressive Disclosure), 3. Build Semantic Models, 4. Detection Passes (Token-Efficient Analysis), 5. Severity Assignment, 6. Produce Compact Analysis Report, 7. Provide Next Actions, 8. Offer Remediation (+17 more)

### Community 2 - "⚡ Bun Development - Detailed Guide"
Cohesion: 0.04
Nodes (46): 1.1 Installation, 1.2 Why Bun?, 1. Getting Started, 2.1 Create New Project, 2.2 package.json, 2.3 tsconfig.json (Bun-optimized), 2. Project Setup, 3.1 Installing Packages (+38 more)

### Community 3 - "api/src/index.ts"
Cohesion: 0.21
Nodes (9): db, pool, app, NewFirebaseApp, NewUserRecord, UserRecord, firebaseApps, users (+1 more)

### Community 4 - "ElysiaJS Development Skill"
Cohesion: 0.05
Nodes (39): Arrays, Basic Server, Basic Types, Basic Usage, Best Practice, Deduplication, Elysia Key Concept, ElysiaJS Development Skill (+31 more)

### Community 5 - "common.sh"
Cohesion: 0.13
Nodes (29): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+21 more)

### Community 6 - "SSR Best Practices"
Cohesion: 0.05
Nodes (38): Async Composable Patterns, Avoid State Leaks Between Requests, Browser-only Code, Check Rendering Context, Client-only Plugins, Common Error Messages, ✅ Correct: Composable Inside Function, ✅ Correct: Dynamic Import (+30 more)

### Community 7 - "BullMQ Specialist"
Cohesion: 0.06
Nodes (35): AI Processing Pipeline, Awaiting queue.add in request handler, Background Processing Stack, Basic Queue Setup, Bull Board Dashboard, BullMQ Specialist, Capabilities, Collaboration (+27 more)

### Community 8 - "pages/index.vue"
Cohesion: 0.08
Nodes (15): activeAppsCount, isDetailOpen, isLoading, recentNotifications, selectedNotification, totalApps, totalNotifications, errorMessage (+7 more)

### Community 9 - "apps.vue"
Cohesion: 0.14
Nodes (9): actionLoadingId, apps, appToEdit, errorMessage, handleDelete(), handleToggleStatus(), isLoading, isModalOpen (+1 more)

### Community 10 - "package.json"
Cohesion: 0.06
Nodes (32): devDependencies, drizzle-kit, drizzle-orm, eslint, postgres, prettier, @types/bun, @types/node (+24 more)

### Community 11 - "api/package.json"
Cohesion: 0.10
Nodes (18): devDependencies, @types/bun, typescript, @flare/shared, typescript, zod, main, name (+10 more)

### Community 12 - "Data Fetching Best Practices"
Cohesion: 0.06
Nodes (31): ❌ Avoid: Auto-generated Keys, Avoid Double Fetching, Avoid useAsyncData for Side Effects, Await vs Non-Await Usage, ✅ Better: Explicit Keys, Centralize API Config with createUseFetch, Choose the Right Tool, Conditional Fetching (+23 more)

### Community 13 - "Deployment"
Cohesion: 0.07
Nodes (29): Basic Dockerfile, Best Practices, Build and Run, Cloudflare Workers, Cluster Mode (Multiple CPU Cores), Compile to Binary (Recommended), Compile to JavaScript, Custom Logging (+21 more)

### Community 14 - "speckit.analyze.md"
Cohesion: 0.08
Nodes (25): 1. Initialize Analysis Context, 2. Load Artifacts (Progressive Disclosure), 3. Build Semantic Models, 4. Detection Passes (Token-Efficient Analysis), 5. Severity Assignment, 6. Produce Compact Analysis Report, 7. Provide Next Actions, 8. Offer Remediation (+17 more)

### Community 15 - "Config"
Cohesion: 0.07
Nodes (28): alg, aud, b64, Basic Usage, Config, ctr, exp, Handler (+20 more)

### Community 16 - "Tasks: [FEATURE NAME]"
Cohesion: 0.07
Nodes (26): Dependencies & Execution Order, Format: `[ID] [P?] [Story] Description`, Implementation for User Story 1, Implementation for User Story 2, Implementation for User Story 3, Implementation Strategy, Incremental Delivery, MVP First (User Story 1 Only) (+18 more)

### Community 17 - "OpenAPI Plugin"
Cohesion: 0.07
Nodes (28): Basic Usage, Caveat: Explicit Types, Config, Detail Object, documentation, Documentation Config, enabled, exclude (+20 more)

### Community 18 - "Module Authoring"
Cohesion: 0.07
Nodes (28): Access Virtual Files, Adding Runtime Assets, Basic Module with Type-safe Options, Best Practices, Components, Composables and Auto-imports, Development Workflow, Disabling Modules (+20 more)

### Community 19 - "web/package.json"
Cohesion: 0.07
Nodes (26): dependencies, @flare/shared, nuxt, @nuxt/ui, tailwindcss, devDependencies, @iconify-json/heroicons, typescript (+18 more)

### Community 20 - "Config"
Cohesion: 0.08
Nodes (25): add - Update Specific Properties, Basic Usage, Config, Cookie, Cookie Attributes, Cookie Rotation, Cookie Schema, Cookie Signature (+17 more)

### Community 21 - "auth.service.ts"
Cohesion: 0.14
Nodes (6): userRepository, authService, JwtSigner, mockJwt, LoginRequest, UserResponse

### Community 22 - "Components Auto-imports"
Cohesion: 0.08
Nodes (25): Basic Auto-imports, Client-only (`.client.vue`), Client/Server Components, Components Auto-imports, Custom Directories, Direct Imports, Disable Path Prefix, Disabling Component Auto-imports (+17 more)

### Community 23 - "Research & Architectural Decisions: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)"
Cohesion: 0.08
Nodes (25): Alternatives Considered, Alternatives Considered, Alternatives Considered, Alternatives Considered, Alternatives Considered, Decision, Decision, Decision 1: Monorepo Architecture & Workspace Boundaries (+17 more)

### Community 24 - "send.vue"
Cohesion: 0.18
Nodes (5): apps, errorMessage, isLoadingApps, isSubmitting, successNotificationId

### Community 25 - "Drizzle ORM Schema Style Guide"
Cohesion: 0.08
Nodes (24): Column Definitions, Common Patterns, Configuration, Database Enums, Database Migrations, Drizzle ORM Schema Style Guide, Example Pattern, Field Descriptions (+16 more)

### Community 26 - "app.service.ts"
Cohesion: 0.06
Nodes (13): appRepository, FirebaseAppEntity, appService, cryptoService, FirebaseAppInitializer, firebaseService, deleteApp(), AppResponse (+5 more)

### Community 27 - "ElysiaJS: Routing, Handlers & Context"
Cohesion: 0.08
Nodes (24): Affix (Bulk Remap), Assignment Patterns, Context Extension, Context Properties, Context Utilities, decorate() - Additional Context Props, derive() - Create from Existing (Transform Lifecycle), Dynamic Paths (+16 more)

### Community 28 - "shared/src/index.ts"
Cohesion: 0.13
Nodes (11): deviceRoutes, notificationRoutes, DEVICE_PLATFORMS, DevicePlatform, FCM_MULTICAST_LIMIT, NOTIFICATION_STATUSES, NotificationStatus, USER_ROLES (+3 more)

### Community 29 - "Customizing components"
Cohesion: 0.08
Nodes (24): Backgrounds, Black/white as primary, Borders, Breakpoints, `class` prop, Color shade overrides, CSS `@theme` customization, CSS variables (+16 more)

### Community 30 - "elysia"
Cohesion: 0.09
Nodes (10): app, app, loggerPlugin, app, prettyJson, myPlugin, app, app (+2 more)

### Community 31 - "Nuxt Layers"
Cohesion: 0.09
Nodes (21): As npm Package, Auto-scanned Layers, Creating a Layer, Disable Layer Modules, Example: Theme Layer, From Git Repository, From Local Directory, From npm Package (+13 more)

### Community 32 - "notification.service.ts"
Cohesion: 0.11
Nodes (7): DeliveryEntity, NotificationEntity, notificationRepository, NotificationDetailResponse, notificationService, CreateNotificationRequest, NotificationResponse

### Community 33 - "Conventions"
Cohesion: 0.09
Nodes (22): Auto-registered modules, Color mode, Composables, Content module integration, Conventions, Custom locale from scratch, Default icon overrides, defineShortcuts (+14 more)

### Community 34 - "push-worker.ts"
Cohesion: 0.21
Nodes (10): MessagingGetter, PushJobPayload, pushWorkerProcessor, startPushWorker(), createRedisConnection(), getPushQueue(), getRedisUrl(), PUSH_QUEUE_NAME (+2 more)

### Community 35 - "Config"
Cohesion: 0.10
Nodes (20): Basic Usage, Config, Constants, cron, Cron Plugin, CronConfig.catch, CronConfig.interval, CronConfig.maxRuns (+12 more)

### Community 36 - "Unit Testing"
Cohesion: 0.10
Nodes (20): Auth Module, Auth Module Test, Basic Test, Basic Test Setup, Complete Example, Eden Tests, Eden Treaty Testing, GET Request (+12 more)

### Community 37 - "CLI Commands"
Cohesion: 0.12
Nodes (15): Add Module, After Cloning, Build Module (for module authors), CLI Commands, Common Workflows, Create New Project, Development, Development (+7 more)

### Community 38 - "schemas/index.ts"
Cohesion: 0.15
Nodes (12): appRoutes, AppResponseSchema, CreateAppRequestSchema, DevicePlatformSchema, DeviceResponseSchema, NotificationResponseSchema, NotificationStatusSchema, RegisterDeviceRequest (+4 more)

### Community 39 - "Common field patterns"
Cohesion: 0.11
Nodes (18): Basic pattern, Checkbox, Common field patterns, Date, Field layout patterns, File upload, Form in a modal, Forms (+10 more)

### Community 40 - "Model"
Cohesion: 0.11
Nodes (17): 1. Abstract away Non-request dependent service, 1. Elysia instance as a controller, 2. Controller without HTTP request, 2. Request dependent service as Elysia instance, Controller, Do: Decorate only request dependent property, Do: Use Elysia's validation system, Don't: Declare a class instance as a model (+9 more)

### Community 41 - "AppModal.vue"
Cohesion: 0.19
Nodes (9): detectedProjectId, emit, errorMessage, form, handleClose(), handleSubmit(), isEdit, isSubmitting (+1 more)

### Community 42 - "Lifecycle Hooks"
Cohesion: 0.11
Nodes (17): App Hooks (Runtime), Build-time Hooks (Nuxt), Call Custom Hooks, Common App Hooks, Common Build Hooks, Custom Hooks, Define Custom Hook Types, Hook Examples (+9 more)

### Community 43 - "Key Directories"
Cohesion: 0.17
Nodes (12): `app/assets/` Directory, `app/components/`, `app/composables/`, `app/` Directory, `app/layouts/`, `app/middleware/`, `app/pages/`, `app/plugins/` (+4 more)

### Community 44 - "Routing"
Cohesion: 0.12
Nodes (16): Basic Routing, Dynamic Routes, Global Middleware, Inline Middleware, Layouts, Named Middleware, Named Views, Navigation (+8 more)

### Community 45 - "Composables Auto-imports"
Cohesion: 0.12
Nodes (16): Built-in Auto-imports, Composable Context Rules, Composables Auto-imports, Creating Composables, Custom Composables (`app/composables/`), Disabling Auto-imports, Explicit Imports, File Scanning Rules (+8 more)

### Community 46 - "Execution Steps"
Cohesion: 0.12
Nodes (15): 1. Initialize Convergence Context, 2. Load Artifacts (Progressive Disclosure), 3. Build the Intent Inventory, 4. Assess the Codebase and Classify Findings, 5. Assign Severity, 6. Present the In-Session Findings Summary, 7. Append Convergence Tasks (or report converged), 8. Provide Next Actions (Handoff) (+7 more)

### Community 47 - "Components"
Cohesion: 0.12
Nodes (17): Blog & Changelog, Chat (AI), Color Mode, Components, Content (Nuxt Content), Dashboard, Data, Editor (+9 more)

### Community 48 - "Execution Steps"
Cohesion: 0.12
Nodes (15): 1. Initialize Convergence Context, 2. Load Artifacts (Progressive Disclosure), 3. Build the Intent Inventory, 4. Assess the Codebase and Classify Findings, 5. Assign Severity, 6. Present the In-Session Findings Summary, 7. Append Convergence Tasks (or report converged), 8. Provide Next Actions (Handoff) (+7 more)

### Community 49 - "Data Fetching"
Cohesion: 0.12
Nodes (15): Caching, Computed URL, Custom Fetchers: createUseFetch / createUseAsyncData, Data Fetching, $fetch, Interceptors, Lazy Fetching, Multiple Requests (+7 more)

### Community 50 - "Utilities"
Cohesion: 0.29
Nodes (7): Analyze Bundle, Cleanup, Info, Prepare (Type Generation), Type Check, Upgrade, Utilities

### Community 51 - "OpenTelemetry Plugin - SKILLS.md"
Cohesion: 0.13
Nodes (14): Basic Usage, Config, Export to Backends, Function Naming, getCurrentSpan, Installation, Instrumentations (Advanced), OpenTelemetry Plugin - SKILLS.md (+6 more)

### Community 52 - "Plugins"
Cohesion: 0.13
Nodes (14): Config, Deduplication, Dependency, Functional Callback (not recommended), Global vs Explicit Dependency, Guard (Apply to Multiple Routes), Lazy Load, Notes (+6 more)

### Community 53 - "Validation Schema - SKILLS.md"
Cohesion: 0.13
Nodes (15): Arrays, Basic Usage, Cookie, Headers, Naming Convention, Params, Per Status, Query (+7 more)

### Community 54 - "shared/package.json"
Cohesion: 0.13
Nodes (14): dependencies, zod, devDependencies, typescript, exports, typescript, zod, main (+6 more)

### Community 55 - "shared-schemas.ts"
Cohesion: 0.13
Nodes (14): AppResponseSchema, CreateAppRequestSchema, CreateNotificationRequestSchema, DeliveryResultSchema, DevicePlatformSchema, DeviceResponseSchema, LoginRequestSchema, NotificationDetailResponseSchema (+6 more)

### Community 56 - "Quickstart & Validation Guide: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP)"
Cohesion: 0.13
Nodes (14): 1. Prerequisites & Environment Setup, 2. Infrastructure Initialization, 3. Starting the Applications, 4. End-to-End Validation Scenarios, 5. Automated Verification Commands, Environment Variables (`.env`), Purpose, Quickstart & Validation Guide: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP) (+6 more)

### Community 57 - "error"
Cohesion: 0.15
Nodes (12): CustomError, error(), Response, Common Nitro Hooks, Server Hooks (Nitro), Return Values, Adding custom brand colors, Choosing colors for components (+4 more)

### Community 58 - "Config"
Cohesion: 0.14
Nodes (13): Allow CORS by top-level domain, allowedHeaders, Basic Usage, Config, CORS, credentials, exposeHeaders, Installation (+5 more)

### Community 59 - "Config"
Cohesion: 0.14
Nodes (13): alwaysStatic, assets, Basic Usage, Config, headers, ignorePatterns, indexHTML, Installation (+5 more)

### Community 60 - "Lifecycle"
Cohesion: 0.14
Nodes (13): After Handle (`onAfterHandle`), After Response (`onAfterResponse`), Before Handle (`onBeforeHandle`), Derive, Hook Types, Lifecycle, List of events in order, Map Response (`mapResponse`) (+5 more)

### Community 61 - "WebSocket"
Cohesion: 0.14
Nodes (13): Basic WebSocket, Broadcasting, Client Usage (Browser), Compression, Eden Treaty WebSocket, Headers in WebSocket, Lifecycle Events, Query Parameters (+5 more)

### Community 62 - "Creating Modules"
Cohesion: 0.14
Nodes (13): Adding Components, Adding Composables, Adding Plugins, Adding Server Routes, Basic Module, Creating Modules, Extending Config, Local Modules (+5 more)

### Community 63 - "Server Routes"
Cohesion: 0.14
Nodes (13): API Routes, Error Handling, Headers and Cookies, HTTP Methods, Query Parameters, Request Body, Route Parameters, Server Middleware (+5 more)

### Community 64 - "Component Selection"
Cohesion: 0.14
Nodes (13): Component Selection, Feedback, Inputs, Layout containers, Markdown, Navigation, Overlays, Rules (+5 more)

### Community 65 - "Elysia-Specific Types"
Cohesion: 0.15
Nodes (13): ArrayBuffer (Buffer → ArrayBuffer), BooleanString (String → Boolean), Cookie (Cookie Jar), Elysia-Specific Types, File (Single File Upload), Files (Multiple Files), Form (FormData Validation), MaybeEmpty (Allow null + undefined) (+5 more)

### Community 66 - "Nuxt Configuration"
Cohesion: 0.15
Nodes (12): App Config, Compatibility Version, Environment Overrides, Environment-specific Vite Config, Experimental Features & Defaults, External Tool Configuration, Nuxt 4 Path Aliases, nuxt.config.ts (+4 more)

### Community 67 - "Deployment"
Cohesion: 0.15
Nodes (12): Cloudflare Pages, Deployment, Deployment Modes, Docker Deployment, GitHub Actions + Self-hosted/VPS, Netlify, Node.js Server, Preset Configuration (+4 more)

### Community 68 - "Built-in Components"
Cohesion: 0.15
Nodes (13): Built-in Components, ClientOnly, DevOnly, NuxtAnnouncer, NuxtErrorBoundary, NuxtImg and NuxtPicture, NuxtIsland, NuxtLayout (+5 more)

### Community 69 - "Feature Specification: [FEATURE NAME]"
Cohesion: 0.15
Nodes (12): Assumptions, Edge Cases, Feature Specification: [FEATURE NAME], Functional Requirements, Key Entities *(include if feature involves data)*, Measurable Outcomes, Requirements *(mandatory)*, Success Criteria *(mandatory)* (+4 more)

### Community 70 - "Chat Layout"
Cohesion: 0.15
Nodes (12): Chat in a modal, Chat Layout, Component tree, Conversation sidebar, Dark mode for syntax highlighting, Full page chat, Install dependencies, Register Comark module (+4 more)

### Community 71 - "Drizzle Integration"
Cohesion: 0.17
Nodes (11): Drizzle Integration, Drizzle Schema, drizzle-typebox, Flow, Installation, Pin TypeBox Version, Refinement, Table Singleton Pattern (+3 more)

### Community 72 - "State Management"
Cohesion: 0.17
Nodes (11): Advanced: Locale Example, Best Practices, Clearing State, Creating Shared State, ❌ Don't Define State Outside Setup, Initializing State, State Management, State Serialization (+3 more)

### Community 73 - "Rendering Modes"
Cohesion: 0.17
Nodes (11): Client-Side Rendering, Conditional Rendering, Edge-Side Rendering, Hybrid Rendering, Inline Route Rules, Prerendering, Programmatic Prerendering, Rendering Modes (+3 more)

### Community 74 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, declaration, esModuleInterop, module, moduleResolution, noImplicitAny, skipLibCheck, strict (+3 more)

### Community 75 - "Detailed Table Specifications"
Cohesion: 0.17
Nodes (11): 1. `users`, 2. `firebase_apps`, 3. `devices`, 4. `notifications`, 5. `notification_targets`, 6. `deliveries`, Data Model Specification: Multi-App Push Admin Panel (Phase 0 + Phase 1 MVP), Detailed Table Specifications (+3 more)

### Community 76 - "speckit-plan/SKILL.md"
Cohesion: 0.18
Nodes (10): Completion Report, Done When, Key rules, Mandatory Post-Execution Hooks, Outline, Phase 0: Outline & Research, Phase 1: Design & Contracts, Phases (+2 more)

### Community 77 - "speckit-specify/SKILL.md"
Cohesion: 0.18
Nodes (10): Completion Report, Done When, For AI Generation, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, Quick Guidelines, Section Requirements (+2 more)

### Community 78 - "speckit-tasks/SKILL.md"
Cohesion: 0.18
Nodes (10): Checklist Format (REQUIRED), Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Phase Structure, Pre-Execution Checks, Task Generation Rules (+2 more)

### Community 79 - "HTML"
Cohesion: 0.18
Nodes (10): autoDetect, autoDoctype, Basic Usage, Config, contentType, HTML, Installation, isHtml (+2 more)

### Community 80 - "Core Principles"
Cohesion: 0.18
Nodes (10): Core Principles, Governance, [PRINCIPLE_1_NAME], [PRINCIPLE_2_NAME], [PRINCIPLE_3_NAME], [PRINCIPLE_4_NAME], [PRINCIPLE_5_NAME], [PROJECT_NAME] Constitution (+2 more)

### Community 81 - "Core Principles"
Cohesion: 0.18
Nodes (10): Core Principles, Governance, [PRINCIPLE_1_NAME], [PRINCIPLE_2_NAME], [PRINCIPLE_3_NAME], [PRINCIPLE_4_NAME], [PRINCIPLE_5_NAME], [PROJECT_NAME] Constitution (+2 more)

### Community 82 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, noImplicitAny, skipLibCheck, strict, target (+2 more)

### Community 83 - "Tasks: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)"
Cohesion: 0.18
Nodes (11): Implementation for User Story 1, Implementation for User Story 5, Implementation Strategy (MVP First), Phase 1: Setup (Shared Infrastructure), Phase 2: Foundational (Blocking Prerequisites), Phase 3: User Story 1 - Secure Administrator Authentication (Priority: P1) 🎯 MVP Shell, Phase 5: User Story 5 - Basic Device Token Management per App (Priority: P2), Phase 8: Polish & Cross-Cutting Concerns (+3 more)

### Community 84 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, noImplicitAny, skipLibCheck, strict, target (+2 more)

### Community 85 - "React Email Integration"
Cohesion: 0.20
Nodes (9): Email Template, Installation, Nodemailer, Preview, React Email Integration, Resend, Send Email, TypeScript (+1 more)

### Community 86 - "Server Timing Plugin"
Cohesion: 0.20
Nodes (9): allow, Allow Condition, Basic Usage, Config, enabled, Installation, Pattern, Server Timing Plugin (+1 more)

### Community 87 - "Eden Treaty"
Cohesion: 0.20
Nodes (9): Common Errors & Fixes, Eden Treaty, Installation, Monorepo Path Alias, Stream/SSE, Syntax Mapping, Utility Types, WebSocket (+1 more)

### Community 88 - "Macro"
Cohesion: 0.20
Nodes (9): Basic Pattern, Deduplication, Error Handling, Extension, Macro, Named Macro for Type Inference, Property Shorthand, Resolve - Add Context Props (+1 more)

### Community 89 - "Typebox Validation (Elysia.t)"
Cohesion: 0.20
Nodes (9): Attributes (JSON Schema 7), Basic Types, Common Patterns, Notes, Optional (Field Optional), Partial (All Fields Optional), Typebox Validation (Elysia.t), Union (Multiple Types) (+1 more)

### Community 90 - "Dashboard Layout"
Cohesion: 0.20
Nodes (10): Common mistakes, Component tree, Dashboard Layout, Layout, Multi-panel (list-detail), Page, Right sidebar, When to use (+2 more)

### Community 91 - "Landing Page Layout"
Cohesion: 0.20
Nodes (10): Alternating feature sections, App shell, Blog listing, Changelog, Common mistakes, Key components, Landing page, Landing Page Layout (+2 more)

### Community 92 - "Redis Core"
Cohesion: 0.20
Nodes (7): Choose the Right Data Structure, Use Consistent Key Naming Conventions, 1. Choose the right data structure, 2. Use consistent key names, Redis Core, References, When to apply

### Community 93 - "Better Auth Integration"
Cohesion: 0.22
Nodes (8): Better Auth Integration, CORS, Custom Endpoint, Handler Mounting, Macro for Auth, OpenAPI Integration, Setup, What It Is

### Community 94 - "Cloudflare Worker Integration"
Cohesion: 0.22
Nodes (8): AoT Compilation, Binding, Cloudflare Worker Integration, Limitations, pnpm, Setup, Static Files, What It Is

### Community 95 - "Expo Integration"
Cohesion: 0.22
Nodes (8): Adapters, Deployment, Eden (End-to-End Type Safety), Expo Integration, pnpm, Prefix for Non-Root, Setup, What It Is

### Community 96 - "Docs Layout"
Cohesion: 0.22
Nodes (9): App shell, Common mistakes, Component tree, Docs Layout, How nesting works, Key components, Layout, Page (+1 more)

### Community 97 - "Editor Layout"
Cohesion: 0.22
Nodes (8): Basic editor, Component tree, Content types, Editor Layout, Key components, Toolbar modes, When to use, With document sidebar

### Community 98 - "Nuxt UI"
Cohesion: 0.22
Nodes (9): Core rules (always apply), How to use this skill, Installation, MCP Server, Nuxt, Nuxt UI, Reference files, Routing table (+1 more)

### Community 99 - "FlarePush — Firebase Push Admin Panel"
Cohesion: 0.22
Nodes (8): Environment, FlarePush — Firebase Push Admin Panel, License / ownership, Quick start, Scripts, Security (non-negotiable), Stack, Status

### Community 100 - "Implementation Plan: [FEATURE]"
Cohesion: 0.22
Nodes (8): Complexity Tracking, Constitution Check, Documentation (this feature), Implementation Plan: [FEATURE], Project Structure, Source Code (repository root), Summary, Technical Context

### Community 101 - "NotificationComposer.vue"
Cohesion: 0.22
Nodes (6): emit, form, formError, handleSubmit(), isValid, props

### Community 102 - "Specification Quality Checklist: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)"
Cohesion: 0.25
Nodes (5): Content Quality, Feature Readiness, Notes, Requirement Completeness, Specification Quality Checklist: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)

### Community 103 - "Feature Specification: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)"
Cohesion: 0.22
Nodes (9): Assumptions, Clarifications, Feature Specification: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP), Functional Requirements, Key Entities, Measurable Outcomes, Requirements *(mandatory)*, Session 2026-10-05 (+1 more)

### Community 104 - "AI SDK Integration"
Cohesion: 0.25
Nodes (7): AI SDK Integration, As Response, Fetch for Unsupported Models, Manual Streaming, Response Streaming, Server-Sent Events, What It Is

### Community 105 - "Next.js Integration"
Cohesion: 0.25
Nodes (7): Eden (End-to-End Type Safety), Next.js Integration, pnpm, Prefix for Non-Root, React Query, Setup, What It Is

### Community 106 - "Tanstack Start Integration"
Cohesion: 0.25
Nodes (7): Eden (End-to-End Type Safety), Loader Data, pnpm, React Query, Setup, Tanstack Start Integration, What It Is

### Community 107 - "Vercel Integration"
Cohesion: 0.25
Nodes (7): Bun Runtime, Node.js Runtime, pnpm, Setup, Troubleshooting, Vercel Integration, What It Is

### Community 108 - "GraphQL Apollo"
Cohesion: 0.25
Nodes (7): Basic Usage, Config, Context, enablePlayground, GraphQL Apollo, Installation, path

### Community 109 - "GraphQL Yoga"
Cohesion: 0.25
Nodes (7): Basic Usage, Config, Context, GraphQL Yoga, Installation, path, Resolver

### Community 110 - "Fullstack Dev Server"
Cohesion: 0.25
Nodes (7): Custom Prefix, Fullstack Dev Server, Path Alias, Production Build, Setup, Tailwind CSS, What It Is

### Community 112 - "speckit-checklist/SKILL.md"
Cohesion: 0.25
Nodes (7): Anti-Examples: What NOT To Do, Checklist Purpose: "Unit Tests for English", Example Checklist Types & Sample Items, Execution Steps, Post-Execution Checks, Pre-Execution Checks, User Input

### Community 113 - "Data Tables"
Cohesion: 0.25
Nodes (7): Basic table, Data Tables, Tips, With async data (Nuxt), With pagination, With row selection, With search and filters (dashboard)

### Community 114 - "routes/auth.ts"
Cohesion: 0.23
Nodes (7): authPlugin, AuthUser, AppError, errorHandlerPlugin, authRoutes, LoginRequestSchema, @elysiajs/jwt

### Community 115 - "AppSelector.vue"
Cohesion: 0.19
Nodes (10): emit, formattedDate, props, activeApps, deselectAll(), emit, isAllSelected, props (+2 more)

### Community 116 - "Implementation Plan: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP)"
Cohesion: 0.25
Nodes (8): Complexity Tracking, Constitution Check, Documentation (this feature), Implementation Plan: Multi-App Firebase Push Notification Admin Panel (Phase 0 + Phase 1 MVP), Project Structure, Source Code (repository root), Summary, Technical Context

### Community 117 - "Astro Integration - SKILLS.md"
Cohesion: 0.29
Nodes (6): Astro Integration - SKILLS.md, Benefits, pnpm, Prefix for Non-Root, Setup, What It Is

### Community 118 - "Node.js Integration"
Cohesion: 0.29
Nodes (6): Additional Setup (Recommended), Installation, Node.js Integration, pnpm, Setup, What It Is

### Community 119 - "Nuxt Integration"
Cohesion: 0.29
Nodes (6): Installation, Nuxt Integration, pnpm, Prefix, Setup, What It Is

### Community 120 - "Prisma Integration"
Cohesion: 0.29
Nodes (6): Flow, Installation, Prisma Integration, Prisma Schema, Using Generated Models, What It Is

### Community 121 - "node_modules_bun_vue_3_5_43_1fb4c65d43e298b9_node_modules_vue_index"
Cohesion: 0.15
Nodes (11): colorMode, isDark, links, { user, logout, fetchProfile }, { login, isLoading, error }, onSubmit(), state, useAuth() (+3 more)

### Community 122 - "nuxt/SKILL.md"
Cohesion: 0.17
Nodes (9): Directory Structure, File Naming Conventions, Special Files, Standard Project Structure (Nuxt 4), Advanced, Best Practices, Core, Features (+1 more)

### Community 123 - "speckit-clarify/SKILL.md"
Cohesion: 0.29
Nodes (6): Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, User Input

### Community 124 - "speckit-implement/SKILL.md"
Cohesion: 0.29
Nodes (6): Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, User Input

### Community 125 - "Auth Forms"
Cohesion: 0.29
Nodes (6): Auth Forms, Custom auth layout, Tips, UAuthForm key props, UAuthForm key slots, UAuthForm (recommended)

### Community 126 - "DeviceTable.vue"
Cohesion: 0.13
Nodes (8): columns, emit, props, columns, emit, HistoryRow, props, @nuxt/ui

### Community 127 - "compilerOptions"
Cohesion: 0.29
Nodes (6): compilerOptions, noImplicitAny, skipLibCheck, strict, extends, ./.nuxt/tsconfig.json

### Community 128 - "User Scenarios & Testing *(mandatory)*"
Cohesion: 0.29
Nodes (7): Edge Cases, User Scenarios & Testing *(mandatory)*, User Story 1 - Secure Administrator Authentication (Priority: P1), User Story 2 - Firebase App Registry & Credential Management (Priority: P1), User Story 3 - Multi-App Notification Composition & Fan-Out Dispatch (Priority: P1), User Story 4 - Audit Trail & Delivery History (Priority: P2), User Story 5 - Basic Device Token Management per App (Priority: P2)

### Community 129 - "[AGENTS.md](http://AGENTS.md) — Firebase Push Admin Panel"
Cohesion: 0.33
Nodes (5): 10. Commands, 1. Project Snapshot, 2. Tech Stack - Do Not Deviate, 3. Monorepo Structure, [AGENTS.md](http://AGENTS.md) — Firebase Push Admin Panel

### Community 130 - "Deno Integration"
Cohesion: 0.33
Nodes (5): Deno Integration, pnpm, Port Config, Setup, What It Is

### Community 131 - "SvelteKit Integration"
Cohesion: 0.33
Nodes (5): pnpm, Prefix for Non-Root, Setup, SvelteKit Integration, What It Is

### Community 132 - "Key components"
Cohesion: 0.33
Nodes (6): DashboardGroup, DashboardNavbar / DashboardToolbar, DashboardPanel, DashboardSidebar, Key components, UNavigationMenu in sidebar

### Community 133 - "Implementation Plan: UI Design Polish & Typography Refinement"
Cohesion: 0.07
Nodes (26): CreateNotificationInput, Content Quality, Feature Readiness, Notes, Requirement Completeness, Specification Quality Checklist: UI Design Polish & Typography Refinement, Complexity Tracking, Constitution Check (+18 more)

### Community 134 - "speckit-constitution/SKILL.md"
Cohesion: 0.33
Nodes (5): Outline, Post-Execution Checks, Pre-Execution Checks, Scope Guard, User Input

### Community 135 - "Overlays"
Cohesion: 0.33
Nodes (6): Command palette, Confirmation dialog, Drawer (bottom sheet), Form in a slideover, Overlays, Programmatic confirmation (useOverlay)

### Community 136 - "apiFetch"
Cohesion: 0.17
Nodes (11): deleteDevice(), DeviceListParams, fetchDevices(), registerDevice(), DispatchNotificationResponse, fetchNotificationDetail(), fetchNotifications(), NotificationDetail (+3 more)

### Community 137 - "Guard"
Cohesion: 0.40
Nodes (5): Basic Usage, Behavior, Guard, Precedence, Schema Types

### Community 138 - "Navigation"
Cohesion: 0.40
Nodes (5): Breadcrumbs, Header with mobile menu, Navigation, Sidebar navigation (dashboard), Tab navigation (within a page)

### Community 139 - "speckit-taskstoissues/SKILL.md"
Cohesion: 0.40
Nodes (4): Outline, Post-Execution Checks, Pre-Execution Checks, User Input

### Community 140 - "Building"
Cohesion: 0.50
Nodes (4): Building, Preview Production Build, Production Build, Static Generation

### Community 141 - "[CHECKLIST TYPE] Checklist: [FEATURE NAME]"
Cohesion: 0.40
Nodes (4): [Category 1], [Category 2], [CHECKLIST TYPE] Checklist: [FEATURE NAME], Notes

### Community 142 - "Bearer"
Cohesion: 0.50
Nodes (3): Basic Usage, Bearer, Installation

### Community 143 - "Elysia Behavior Differences from TypeBox"
Cohesion: 0.50
Nodes (4): 1. Optional Behavior, 2. Number → Numeric Auto-Conversion, 3. Boolean → BooleanString Auto-Conversion, Elysia Behavior Differences from TypeBox

### Community 144 - "Body"
Cohesion: 0.67
Nodes (3): Body, File (Standard Schema), File Upload

### Community 145 - "Error Handling"
Cohesion: 0.67
Nodes (3): Error Handling, Inline Error Property, onError Hook

### Community 146 - "builder.ts"
Cohesion: 0.53
Nodes (4): buildFcmMulticastPayload(), FcmMulticastMessage, FcmPayloadOptions, sanitizeFcmData()

### Community 148 - "Dependencies & Execution Order"
Cohesion: 0.67
Nodes (3): Dependencies & Execution Order, Parallel Opportunities, Phase Dependencies

### Community 149 - "Phase 4: User Story 2 - Firebase App Registry & Credential Management (Priority: P1)"
Cohesion: 0.67
Nodes (3): Implementation for User Story 2, Phase 4: User Story 2 - Firebase App Registry & Credential Management (Priority: P1), Tests for User Story 2 ⚠️

### Community 150 - "Phase 6: User Story 3 - Multi-App Notification Composition & Fan-Out Dispatch (Priority: P1)"
Cohesion: 0.67
Nodes (3): Implementation for User Story 3, Phase 6: User Story 3 - Multi-App Notification Composition & Fan-Out Dispatch (Priority: P1), Tests for User Story 3 ⚠️

### Community 151 - "Phase 7: User Story 4 - Audit Trail & Delivery History (Priority: P2)"
Cohesion: 0.67
Nodes (3): Implementation for User Story 4, Phase 7: User Story 4 - Audit Trail & Delivery History (Priority: P2), Tests for User Story 4 ⚠️

### Community 159 - "device.service.ts"
Cohesion: 0.13
Nodes (7): DeviceEntity, deviceRepository, FindDevicesFilter, deviceService, devices, DeviceResponse, RegisterDeviceInput

### Community 160 - "Tasks: UI Design Polish & Typography Refinement"
Cohesion: 0.12
Nodes (16): Dependencies & Execution Order, Implementation for User Story 1, Implementation for User Story 2, Implementation for User Story 3, Implementation Strategy, Incremental Delivery, MVP First (User Story 1 Only), Parallel Opportunities (+8 more)

### Community 161 - "1. Typography Integration Strategy: Geist & Geist Mono"
Cohesion: 0.14
Nodes (13): 1. Typography Integration Strategy: Geist & Geist Mono, 2. Indentation Hierarchy & Layout Spacing System, 3. Strict Nuxt UI & TailwindCSS Compliance (`AGENTS.md`), Decision, Decision, Decision, Findings & Evaluations, Indentation Architecture Model (+5 more)

### Community 162 - "drizzle/schema.ts"
Cohesion: 0.19
Nodes (11): DeliveryWithApp, TargetAppSummary, deliveries, deliveriesRelations, devicesRelations, firebaseAppsRelations, notifications, notificationsRelations (+3 more)

### Community 163 - "1. Design System Entities"
Cohesion: 0.20
Nodes (9): 1.1 Typography Tokens (`TypographyToken`), 1.2 Spacing & Indentation Scale (`SpacingScale`), 1.3 Nested Form Section Structure (`NestedFormLayout`), 1. Design System Entities, 2.1 NotificationComposer Layout, 2.2 AppSelector Layout, 2.3 Live Device Preview Card, 2. Component Layout Contracts (+1 more)

### Community 164 - "Quickstart Validation Guide: UI Design Polish & Geist Typography"
Cohesion: 0.22
Nodes (8): Automated Checks, Prerequisites, Quickstart Validation Guide: UI Design Polish & Geist Typography, Scenario 1: Typography Inspection (Geist Sans & Geist Mono), Scenario 2: Indentation & Breathing Room in Notification Composer, Scenario 3: Responsive Breakpoints & Theme Toggle, Setup Commands, Validation Scenarios

### Community 165 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, bullmq, drizzle-orm, elysia, @elysiajs/cors, @elysiajs/jwt, @elysiajs/swagger, firebase-admin (+4 more)

### Community 166 - "speckit.plan.md"
Cohesion: 0.18
Nodes (10): Completion Report, Done When, Key rules, Mandatory Post-Execution Hooks, Outline, Phase 0: Outline & Research, Phase 1: Design & Contracts, Phases (+2 more)

### Community 167 - "speckit.specify.md"
Cohesion: 0.18
Nodes (10): Completion Report, Done When, For AI Generation, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, Quick Guidelines, Section Requirements (+2 more)

### Community 168 - "speckit.tasks.md"
Cohesion: 0.18
Nodes (10): Checklist Format (REQUIRED), Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Phase Structure, Pre-Execution Checks, Task Generation Rules (+2 more)

### Community 169 - "Widget Styling Contract: UI Polish & Indentation Hierarchy"
Cohesion: 0.50
Nodes (3): 1. Scope & Component Matrix, 2. Structural Indentation Rules, Widget Styling Contract: UI Polish & Indentation Hierarchy

### Community 170 - "speckit.checklist.md"
Cohesion: 0.25
Nodes (7): Anti-Examples: What NOT To Do, Checklist Purpose: "Unit Tests for English", Example Checklist Types & Sample Items, Execution Steps, Post-Execution Checks, Pre-Execution Checks, User Input

### Community 171 - "speckit.clarify.md"
Cohesion: 0.29
Nodes (6): Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, User Input

### Community 172 - "speckit.implement.md"
Cohesion: 0.29
Nodes (6): Completion Report, Done When, Mandatory Post-Execution Hooks, Outline, Pre-Execution Checks, User Input

### Community 173 - "Parameters"
Cohesion: 0.33
Nodes (6): Empty body with query/headers:, Fetch options:, File upload:, No body (GET/HEAD):, Parameters, With body (POST/PUT/PATCH/DELETE):

### Community 174 - "speckit.constitution.md"
Cohesion: 0.33
Nodes (5): Outline, Post-Execution Checks, Pre-Execution Checks, Scope Guard, User Input

### Community 175 - "speckit.taskstoissues.md"
Cohesion: 0.40
Nodes (4): Outline, Post-Execution Checks, Pre-Execution Checks, User Input

## Knowledge Gaps
- **1543 isolated node(s):** `User Input`, `Pre-Execution Checks`, `Goal`, `Operating Constraints`, `1. Initialize Analysis Context` (+1538 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1690 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `error()` connect `error` to `Component Selection`, `Detailed Table Specifications`?**
  _High betweenness centrality (0.142) - this node is a cross-community bridge._
- **Why does `elysia` connect `elysia` to `api/src/index.ts`, `schemas/index.ts`, `api/package.json`, `routes/auth.ts`, `error`, `shared/src/index.ts`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **Why does `Data Fetching` connect `Data Fetching` to `error`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **What connects `User Input`, `Pre-Execution Checks`, `Goal` to the rest of the system?**
  _1543 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `devices.vue` be split into smaller, more focused modules?**
  _Cohesion score 0.09486166007905138 - nodes in this community are weakly interconnected._
- **Should `speckit-analyze/SKILL.md` be split into smaller, more focused modules?**
  _Cohesion score 0.07692307692307693 - nodes in this community are weakly interconnected._
- **Should `⚡ Bun Development - Detailed Guide` be split into smaller, more focused modules?**
  _Cohesion score 0.041666666666666664 - nodes in this community are weakly interconnected._