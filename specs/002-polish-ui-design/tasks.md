# Tasks: UI Design Polish & Typography Refinement

**Feature**: `002-polish-ui-design`
**Input Documents**: `specs/002-polish-ui-design/spec.md`, `specs/002-polish-ui-design/plan.md`, `specs/002-polish-ui-design/data-model.md`, `specs/002-polish-ui-design/contracts/`, `specs/002-polish-ui-design/quickstart.md`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Configure Geist web fonts and Tailwind typography extension.

- [X] T001 Add Google Fonts preconnect and stylesheet links for Geist and Geist Mono in `apps/web/nuxt.config.ts`
- [X] T002 [P] Create or update Tailwind font family configuration for sans (`Geist`) and mono (`Geist Mono`) in `apps/web/tailwind.config.ts`
- [X] T003 [P] Set default antialiasing and base font class on root layout container in `apps/web/app/app.vue`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Establish canvas layout padding and global spacing baseline before updating individual screens and widgets.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Update default page canvas margins and header padding (Tier 0: `px-6 py-8 sm:px-8 sm:py-10 max-w-7xl mx-auto`) in `apps/web/app/layouts/default.vue`
- [X] T005 [P] Verify typography tokens and spacing scale alignment against schema in `specs/002-polish-ui-design/contracts/theme-tokens.json`

**Checkpoint**: Core layout shell and typography tokens ready — user story implementation can begin.

---

## Phase 3: User Story 1 - Structured Visual Hierarchy & Generous Indents (Priority: P1) 🎯 MVP

**Goal**: Deliver generous breathing room, comfortable card padding (Tier 1: `p-6 sm:p-7`), and clear visual hierarchy across all main dashboard cards and grids.

**Independent Test**: Load the Dashboard (`/`) and Applications (`/apps`) pages; verify cards feature balanced inner margins without text touching card borders, and responsive grid layouts adapt cleanly across viewports.

### Implementation for User Story 1

- [X] T006 [P] [US1] Increase stats cards padding to `p-6` and expand grid gap to `gap-6` in `apps/web/pages/index.vue`
- [X] T007 [P] [US1] Refactor application cards container padding and action spacing in `apps/web/src/entities/app/ui/AppCard.vue`
- [X] T008 [P] [US1] Expand header margins, empty state padding (`py-16 px-6`), and grid spacing in `apps/web/pages/apps.vue`
- [X] T009 [US1] Enhance table container padding and pagination margins in `apps/web/pages/notifications/index.vue`
- [X] T010 [US1] Adjust device table container padding and filter row spacing in `apps/web/pages/devices.vue`

**Checkpoint**: User Story 1 complete — all main pages have generous card padding and clear visual hierarchy.

---

## Phase 4: User Story 2 - Modern Typography with Geist Font Family (Priority: P2)

**Goal**: Standardize typography across all headers, navigation, labels, and technical data (tokens, IDs, JSON keys) to Geist Sans and Geist Mono.

**Independent Test**: Inspect computed styles in browser DevTools across navigation, cards, tables, and modal dialogs; confirm Geist Sans for UI text and Geist Mono for project IDs, device tokens, and payload keys.

### Implementation for User Story 2

- [X] T011 [P] [US2] Update navigation links, logo brand title, and user profile label typography in `apps/web/app/layouts/default.vue`
- [X] T012 [P] [US2] Format Firebase Project ID badges and timestamp typography with `font-mono` in `apps/web/src/entities/app/ui/AppCard.vue`
- [X] T013 [P] [US2] Format FCM device token cells and platform badges with `font-mono` in `apps/web/src/widgets/DeviceTable.vue`
- [X] T014 [US2] Apply Geist Sans heading weights and Geist Mono notification IDs in `apps/web/src/widgets/HistoryTable.vue`

**Checkpoint**: User Stories 1 AND 2 complete — typography is uniform, modern, and distinct between UI copy and technical strings.

---

## Phase 5: User Story 3 - Polished Form Groups & Nested Item Indentation (Priority: P3)

**Goal**: Implement dedicated indented sub-panels for nested items (custom payload key-values, app selector checkboxes, notification previews, and delivery detail modals) using Nuxt UI components.

**Independent Test**: Navigate to `/notifications/send`, add custom payload keys, toggle target apps, inspect live preview, and open notification detail modal; verify indented sub-panels (`border-l-4 border-primary-500`, `p-5`) and strict Nuxt UI component usage.

### Implementation for User Story 3

- [X] T015 [P] [US3] Refactor target app selection items to use `<UCheckbox>` and `<UButton>` with toolbar divider in `apps/web/src/widgets/AppSelector.vue`
- [X] T016 [US3] Wrap custom payload key-value entries in an indented sub-panel (`border-l-4 border-primary-500`, `p-5`, `bg-gray-50/60 dark:bg-gray-900/40`) with `font-mono` inputs in `apps/web/src/widgets/NotificationComposer.vue`
- [X] T017 [US3] Polish live notification phone preview card (`rounded-2xl`, `p-5`) and indented delivery fan-out callout in `apps/web/src/widgets/NotificationComposer.vue`
- [X] T018 [US3] Enhance notification detail modal with `p-6` body padding, indented target delivery list, and monospaced JSON viewer in `apps/web/src/widgets/NotificationDetailModal.vue`

**Checkpoint**: All user stories complete — complex nested forms and inspectors possess clear, intuitive indentation levels.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Validation, linting, type checks, and responsive design verification across viewports.

- [X] T019 [P] Run type checking across web workspace via `bun run --cwd apps/web typecheck`
- [X] T020 [P] Run linter across monorepo via `bun run lint`
- [X] T021 Execute end-to-end visual and responsive validation scenarios according to `specs/002-polish-ui-design/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Can start immediately — no prerequisites.
- **Foundational (Phase 2)**: Depends on Phase 1 completion (blocks all User Stories).
- **User Story 1 (P1)**: Depends on Phase 2 completion — unlocks baseline page breathing room.
- **User Story 2 (P2)**: Depends on Phase 2 completion — can proceed in parallel or after US1.
- **User Story 3 (P3)**: Depends on Phase 2 completion — refactors composite form widgets.
- **Polish (Phase 6)**: Depends on all desired user story phases being implemented.

### Parallel Opportunities

- Within Phase 1: `T002` and `T003` can run in parallel.
- Within User Story 1: `T006`, `T007`, and `T008` can run in parallel.
- Within User Story 2: `T011`, `T012`, and `T013` can run in parallel.
- Within User Story 3: `T015` and `T018` can run in parallel.
- Polish phase: `T019` and `T020` can run in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Setup (`T001` - `T003`)
2. Complete Foundational layout (`T004` - `T005`)
3. Complete User Story 1 (`T006` - `T010`)
4. Validate breathing room on Dashboard and Apps page

### Incremental Delivery
1. Foundation & Font Setup (Phases 1 & 2)
2. MVP: Spacing & Card Padding (Phase 3)
3. Typography: Geist Sans & Geist Mono (Phase 4)
4. Nested Indentation & Nuxt UI Refactoring: Composer & App Selector (Phase 5)
5. Quality Gate: Typecheck, Lint, and Quickstart Verification (Phase 6)
