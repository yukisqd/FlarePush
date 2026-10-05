# Implementation Plan: UI Design Polish & Typography Refinement

**Branch**: `002-polish-ui-design` | **Date**: 2026-10-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-polish-ui-design/spec.md`

## Summary

Refine the FlarePush admin panel user interface by introducing the **Geist** font family (Geist Sans for UI and Geist Mono for code/tokens), expanding visual breathing room, establishing a strict 3-tier indentation hierarchy for nested controls (such as the push notification payload editor and target app selector), and standardizing all form controls to Nuxt UI components in accordance with `AGENTS.md`.

## Technical Context

**Language/Version**: TypeScript 5.7+, Bun 1.2+ (monorepo runtime)

**Primary Dependencies**: Nuxt 4.5 (`nuxt` ^3.15.4 / future compat 4), `@nuxt/ui` (^2.21.0), `@nuxtjs/tailwindcss` (^6.13.1), Google Fonts (`Geist` weights 300..800, `Geist Mono` weights 400..700)

**Storage**: N/A (Client-side presentation layer; database and API unchanged)

**Testing**: `vue-tsc --noEmit` (typecheck), `bun run lint` (ESLint), manual and browser DevTools computed typography and responsive layout verification

**Target Platform**: Modern evergreen desktop and mobile browsers (responsive widths 375px to 1440px+)

**Project Type**: Monorepo Web Application Frontend (`apps/web`)

**Performance Goals**: Zero Cumulative Layout Shift (CLS < 0.05) with `font-display: swap`, sub-100ms layout paint, 60fps scrolling and responsive resizing

**Constraints**: Strict Feature-Sliced Design (FSD) architecture; Nuxt UI components only (`UButton`, `UInput`, `UCheckbox`, `UCard`, `UBadge`); Tailwind for layout and spacing only; full light and dark mode parity

**Scale/Scope**: 5 admin views (`/`, `/apps`, `/notifications/send`, `/notifications`, `/devices`), 5 core widgets (`AppSelector`, `NotificationComposer`, `DeviceTable`, `HistoryTable`, `NotificationDetailModal`), and common layout (`default.vue`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Gate | Requirement | Evaluation | Status |
| :--- | :--- | :--- | :--- |
| **I. Library-First & FSD** | Keep shared UI tokens and components in clean slices (`shared`, `entities`, `widgets`, `features`). | Spacing scale and font configs extend Tailwind and Nuxt UI without violating slice boundaries. | **PASS** |
| **II. Component Contracts** | Clean props & emits contracts for all Vue widgets without leaking SQL or business logic. | Widgets maintain existing typed input/output signatures (`CreateNotificationInput`, `AppResponse`). | **PASS** |
| **III. Testability & Quality** | Verified with type checking, linting, and responsive UI validation scenarios. | Fully verifiable via `vue-tsc`, `eslint`, and `quickstart.md` scenarios. | **PASS** |
| **IV. Integration / Parity** | No API regressions or backend contract mismatches. | Changes are purely visual and layout-focused; zero backend changes required. | **PASS** |
| **V. Simplicity & YAGNI** | Avoid heavyweight runtime font managers when standard preconnect + CSS variables suffice. | Leverages Google Fonts preconnect + Tailwind font-family extension. No unnecessary runtime dependencies. | **PASS** |

*Post-Design Check*: All gates pass without violation.

## Project Structure

### Documentation (this feature)

```text
specs/002-polish-ui-design/
├── spec.md                  # Feature specification
├── plan.md                  # Implementation plan (this file)
├── research.md              # Phase 0: Typography & indentation research
├── data-model.md            # Phase 1: Tokens, spacing scale, & layout models
├── quickstart.md            # Phase 1: Verification & validation guide
├── contracts/               # Phase 1: Design tokens & widget styling contracts
│   ├── theme-tokens.json
│   └── widget-styling-contract.md
├── checklists/              # Quality checklist
│   └── requirements.md
└── tasks.md                 # Phase 2: Output of /speckit-tasks
```

### Source Code (repository root)

```text
apps/web/
├── app/
│   ├── app.vue                               # Root app template + font base classes
│   └── layouts/
│       └── default.vue                       # Header & canvas layout padding + breathing room
├── nuxt.config.ts                            # Google Fonts preconnect & theme font registration
├── tailwind.config.ts                        # Tailwind theme extension for Geist and Geist Mono
├── pages/
│   ├── index.vue                             # Dashboard layout, stats cards spacing
│   ├── apps.vue                              # Applications grid, card margins
│   └── notifications/
│       ├── index.vue                         # History view padding
│       └── send.vue                          # Push composer page wrapper
└── src/
    ├── entities/
    │   └── app/
    │       └── ui/
    │           └── AppCard.vue               # App card padding, Geist monospace project ID
    └── widgets/
        ├── AppSelector.vue                   # Nuxt UI checkboxes, toolbar dividers, item padding
        ├── NotificationComposer.vue          # Indented custom payload sub-panel, preview card
        └── NotificationDetailModal.vue       # Dialog padding, payload code formatting
```

**Structure Decision**: Monorepo web package (`apps/web`) following Feature-Sliced Design. All font configuration lives in `nuxt.config.ts` and `tailwind.config.ts`; layout shell in `app/layouts/default.vue`; component indentation refinements in `src/widgets/` and `src/entities/`.

## Complexity Tracking

> **No Constitution violations detected.** Design follows standard Nuxt UI + Tailwind conventions without adding architectural overhead.

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| *None* | N/A | N/A |
