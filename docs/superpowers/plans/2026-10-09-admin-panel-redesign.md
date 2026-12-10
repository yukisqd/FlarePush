# FlarePush Admin Panel Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the FlarePush Admin Panel frontend (`@flare/web`) into the sharp, electric-blue Hermes-agent aesthetic using Nuxt 4.5, Nuxt UI, and TailwindCSS.

**Architecture:** Update the global theme foundation (`app.config.ts`, `main.css`, `nuxt.config.ts`), then methodically overhaul layouts, entity UI cards, core widgets (composers, tables, selectors, modals), and page views to enforce zero-radius right angles, electric blue `#0000F2` branding, uppercase typographic hierarchy, and crisp technical data formatting without breaking FSD boundaries or test IDs.

**Tech Stack:** Nuxt 4.5, @nuxt/ui v4, TailwindCSS v4, TypeScript, Vue 3.

**Spec:** `docs/superpowers/specs/2026-10-09-admin-panel-redesign-design.md`

## Global Constraints
- Primary color: `#0000F2` (Dark mode accent: `#4545FF`)
- Strict zero border radius (`rounded: 0px` / `rounded-none`) across all cards, buttons, inputs, modals, and badges
- Uppercase typography on headings, actions, nav links, and table headers
- Monospace font for tokens, IDs, timestamps, and JSON payloads
- Preserve all existing `data-testid` and internationalization `t(...)` keys
- TypeScript strictness: `bun run typecheck` must pass at each task step

## Review Focus
1. Color contrast for light text on `#0000F2` buttons and dark mode surfaces.
2. Inadvertent rounded corners left over on child elements inside Nuxt UI components.
3. Test selector stability: all `data-testid` attributes remain attached and functional.
4. Input accessibility: form inputs remain easily readable with standard sentence casing.
5. Visual hierarchy on mobile/responsive views up to 1440px breakpoints.

---

### Task 1: Theme & Global Styling Foundation

**Files:**
- Modify: `apps/web/app/app.config.ts`
- Modify: `apps/web/app/assets/css/main.css`
- Modify: `apps/web/nuxt.config.ts`

**Interfaces:**
- Consumes: Tailwind v4 theme, Nuxt UI config
- Produces: Global CSS variables (`--color-brand-blue`, `--color-brand-surface`), sharp global radius defaults

- [ ] **Step 1: Update `app.config.ts` with brand blue and sharp defaults**
Configure `ui.colors.primary` to `blue` and ensure default component properties strip rounding.

- [ ] **Step 2: Update `main.css` with Hermes-agent theme variables and sharp utility classes**
Inject custom `--color-brand-primary: #0000F2`, `--color-brand-surface: #F2F2F2`, dark theme backgrounds, and global resets for sharp edges.

- [ ] **Step 3: Verify Nuxt build & typecheck**
Run: `cd apps/web && bun run typecheck`
Expected: Type check passed.

- [ ] **Step 4: Commit**
```bash
git add apps/web/app/app.config.ts apps/web/app/assets/css/main.css apps/web/nuxt.config.ts
git commit -m "style: configure Hermes-agent electric blue and zero-radius theme tokens"
```

---

### Task 2: Layout & Navigation Shell Redesign

**Files:**
- Modify: `apps/web/app/layouts/default.vue`
- Modify: `apps/web/app/app.vue`

**Interfaces:**
- Consumes: Global CSS tokens, `useAuth`, `useLocalePreference`
- Produces: Sharp sticky header with uppercase navigation, electric blue logo branding, redesigned language & theme controls

- [ ] **Step 1: Update `apps/web/app/layouts/default.vue`**
Apply sharp 1px border bottom (`border-b border-gray-200 dark:border-[#2A2B2C]`), uppercase navigation menu items with tight tracking, sharp electric blue logo, and zero-radius buttons/dropdowns.

- [ ] **Step 2: Verify typecheck & layout structure**
Run: `cd apps/web && bun run typecheck`
Expected: Type check passed.

- [ ] **Step 3: Commit**
```bash
git add apps/web/app/layouts/default.vue apps/web/app/app.vue
git commit -m "style: redesign navigation shell with sharp Hermes-agent aesthetic"
```

---

### Task 3: Entities & UI Cards Redesign

**Files:**
- Modify: `apps/web/src/entities/app/ui/AppCard.vue`
- Modify: `apps/web/src/entities/template/ui/TemplateRow.vue`
- Modify: `apps/web/src/entities/image/ui/ImageCard.vue`

**Interfaces:**
- Consumes: App, Template, and Image models
- Produces: Zero-radius cards with 1px sharp borders, uppercase meta tags, electric blue status dots and actions

- [ ] **Step 1: Redesign `AppCard.vue`**
Convert container to `rounded-none border border-gray-200 dark:border-[#2A2B2C]`, uppercase title and project ID in monospace, sharp status badges.

- [ ] **Step 2: Redesign `TemplateRow.vue` & `ImageCard.vue`**
Apply sharp borders, uppercase badge indicators, and zero-radius image preview frames.

- [ ] **Step 3: Verify typecheck**
Run: `cd apps/web && bun run typecheck`
Expected: Type check passed.

- [ ] **Step 4: Commit**
```bash
git add apps/web/src/entities/
git commit -m "style: apply zero-radius and technical typography to entity cards and rows"
```

---

### Task 4: Core Widgets Redesign (Composer, Selector, Tables, Modals)

**Files:**
- Modify: `apps/web/src/widgets/AppSelector.vue`
- Modify: `apps/web/src/widgets/NotificationComposer.vue`
- Modify: `apps/web/src/widgets/HistoryTable.vue`
- Modify: `apps/web/src/widgets/DeviceTable.vue`
- Modify: `apps/web/src/widgets/ImageManagerTable.vue`
- Modify: `apps/web/src/widgets/NotificationDetailModal.vue`
- Modify: `apps/web/src/features/manage-apps/ui/AppModal.vue`
- Modify: `apps/web/src/features/manage-templates/ui/TemplateModal.vue`

**Interfaces:**
- Consumes: Entity APIs, shared zod schemas
- Produces: Sharp tabular views with uppercase column headers, sharp push preview card, zero-radius inputs and modals

- [ ] **Step 1: Redesign `NotificationComposer.vue` & `AppSelector.vue`**
Ensure sharp inputs, uppercase form headers, and sharp mobile push notification preview card with electric blue accents.

- [ ] **Step 2: Redesign tables (`HistoryTable.vue`, `DeviceTable.vue`, `ImageManagerTable.vue`)**
Enforce uppercase column headers (`uppercase tracking-wider text-xs`), monospace IDs/tokens, and sharp pagination controls.

- [ ] **Step 3: Redesign modals (`NotificationDetailModal.vue`, `AppModal.vue`, `TemplateModal.vue`)**
Enforce sharp right-angle dialog frames with clean divider lines and electric blue primary buttons.

- [ ] **Step 4: Verify typecheck**
Run: `cd apps/web && bun run typecheck`
Expected: Type check passed.

- [ ] **Step 5: Commit**
```bash
git add apps/web/src/widgets/ apps/web/src/features/
git commit -m "style: redesign core widgets, tables, and modals to Hermes-agent spec"
```

---

### Task 5: Pages Overhaul & Verification

**Files:**
- Modify: `apps/web/app/pages/index.vue`
- Modify: `apps/web/app/pages/apps.vue`
- Modify: `apps/web/app/pages/notifications/send.vue`
- Modify: `apps/web/app/pages/notifications/index.vue`
- Modify: `apps/web/app/pages/devices.vue`
- Modify: `apps/web/app/pages/templates.vue`
- Modify: `apps/web/app/pages/images.vue`
- Modify: `apps/web/app/pages/login.vue`

**Interfaces:**
- Consumes: Redesigned widgets, layout, and theme tokens
- Produces: Unified Hermes-agent admin panel across all pages

- [ ] **Step 1: Redesign `apps/web/app/pages/index.vue`**
Replace rounded stat cards with sharp 0px radius metric cards, electric blue icon containers, uppercase stat labels, and high-contrast figures.

- [ ] **Step 2: Update all other pages (`apps`, `devices`, `templates`, `images`, `notifications/*`, `login`)**
Ensure page header banners use uppercase bold tracking-tight titles, sharp action buttons, and cohesive surface backgrounds (`#F7F7FF` / dark `#0F1011`).

- [ ] **Step 3: Run comprehensive verification**
Run: `cd apps/web && bun run typecheck`
Run: `bun test`
Expected: All tests and type checks pass.

- [ ] **Step 4: Commit**
```bash
git add apps/web/app/pages/
git commit -m "style: complete Hermes-agent redesign across all admin panel pages"
```
