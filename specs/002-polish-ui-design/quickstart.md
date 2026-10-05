# Quickstart Validation Guide: UI Design Polish & Geist Typography

**Feature**: `002-polish-ui-design`
**Date**: 2026-10-05

This guide provides step-by-step procedures to validate the visual polish, hierarchical indentation, and Geist typography across the FlarePush admin console.

## Prerequisites

- Node.js runtime via **Bun** (`bun --version` >= 1.2)
- Docker running for database & queue dependencies (`docker compose up -d`)
- Backend API running (`bun run dev:api` on `localhost:3001`)

## Setup Commands

```bash
# 1. Install dependencies
bun install

# 2. Run web development server
bun run dev:web
```

The web console will be accessible at: `http://localhost:3000`

---

## Validation Scenarios

### Scenario 1: Typography Inspection (Geist Sans & Geist Mono)

1. Open `http://localhost:3000` in Google Chrome, Firefox, or Safari.
2. Open Developer Tools -> Elements -> Computed Styles.
3. Inspect any page header (e.g., "Overview Dashboard" or "Firebase Applications").
   - **Expected**: Computed `font-family` starts with `"Geist", sans-serif`.
4. Navigate to `/apps` and inspect the "Firebase Project ID" badge or code element.
   - **Expected**: Computed `font-family` starts with `"Geist Mono", monospace`.
5. Navigate to `/notifications/send` and inspect the custom payload key/value input fields.
   - **Expected**: Input text displays in crisp monospaced font (`Geist Mono`).

---

### Scenario 2: Indentation & Breathing Room in Notification Composer

1. Navigate to `/notifications/send`.
2. Inspect the **Target Applications** section:
   - **Expected**: Toolbar with "Select All Active" and "Deselect All" is clearly demarcated with bottom padding and border divider; application item cards have comfortable inner padding (`p-3.5`) and distinct checkbox controls.
3. Inspect the **Custom Data Payload** section:
   - Click "Add Key" several times.
   - **Expected**: Added key-value rows render within an indented sub-panel with left accent bar (`border-l-4`) and distinct background tint (`bg-gray-50/60 dark:bg-gray-900/40`), visibly indented from the main card container.
   - Trash button is comfortably separated from inputs without wrapping or clipping.
4. Inspect the **Live Preview Pane** (right column):
   - **Expected**: Phone notification card has rounded-2xl geometry with `p-5` inner padding. Delivery fan-out information box has distinct margin separation and padded callout styling.

---

### Scenario 3: Responsive Breakpoints & Theme Toggle

1. In browser DevTools, toggle Device Emulation:
   - **Mobile (375px width)**: Form fields, nested payload rows, and preview wrap cleanly without horizontal scrollbars; card padding adjusts smoothly (`p-5` to `p-6`).
   - **Desktop (1280px+ width)**: Composer displays 7/5 two-column layout with sticky preview.
2. Toggle between Light and Dark mode using system preferences or OS theme:
   - **Expected**: Font contrast remains crisp, nested sub-panel borders and background tints maintain subtle separation without visual harshness or low-contrast text.

---

## Automated Checks

```bash
# Verify TypeScript types across the monorepo
bun run typecheck

# Verify ESLint code standards
bun run lint
```
