# Research: UI Design Polish, Indentation Hierarchy & Geist Typography

**Feature**: `002-polish-ui-design`
**Date**: 2026-10-05

## 1. Typography Integration Strategy: Geist & Geist Mono

### Problem Statement
The current FlarePush admin panel uses browser default sans-serif font fallbacks. For an administrative tool dealing with complex JSON payloads, multi-app configurations, and 150+ character Firebase device tokens, generic system fonts produce inconsistent visual hierarchy and poor token readability. The user requested switching typography to **Geist** (Geist Sans for primary UI and Geist Mono for code, tokens, and payloads).

### Findings & Evaluations

1. **Option A: `@nuxt/fonts` Module**
   - *How it works*: Official Nuxt module (`@nuxt/fonts`) that automatically downloads and caches web fonts locally at build time, generates font-face declarations, and exposes CSS font metrics to prevent Cumulative Layout Shift (CLS).
   - *Pros*: Zero external network dependencies in production; seamless integration with Nuxt 3/4 and Tailwind; native support for Google Fonts and local packages.
   - *Cons*: Requires adding `@nuxt/fonts` to `apps/web/package.json` and `nuxt.config.ts`.
2. **Option B: Google Fonts Link in `nuxt.config.ts` (`app.head.link`)**
   - *How it works*: Include preconnect and Google Fonts stylesheet links in `nuxt.config.ts` pointing to `https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Geist+Mono:wght@100..900&display=swap`.
   - *Pros*: Extremely lightweight, zero new npm dependencies, instantly available in all modern browsers with preconnect.
   - *Cons*: Requires internet connection to fetch font files on first load; external Google CDN request.
3. **Option C: NPM Font Packages (`geist` or `@fontsource/geist-sans` + `@fontsource/geist-mono`)**
   - *How it works*: Bundles woff2 files in node_modules and imports them into global CSS.
   - *Pros*: Fully self-hosted, offline-ready.
   - *Cons*: Adds ~15-20MB to node_modules; requires manual CSS font-face declarations.

### Decision
**Adopt Option B (Google Fonts link via `app.head.link` in `nuxt.config.ts`) with Option A fallback / Tailwind font-family extension**:
Configure `app.head.link` with preconnect to `fonts.googleapis.com` and `fonts.gstatic.com`, requesting both `Geist` (weights 300..800) and `Geist Mono` (weights 400..700). Extend Tailwind CSS theme (`tailwind.config.ts` or Nuxt UI theme configuration) so that:
- `fontFamily.sans`: `['Geist', ...defaultTheme.fontFamily.sans]`
- `fontFamily.mono`: `['"Geist Mono"', ...defaultTheme.fontFamily.mono]`

### Rationale
- Zero bundle bloat, zero risk of Bun peer-dependency conflicts with Nuxt 4 compatibility mode.
- Google Fonts serves optimized subsetted WOFF2 assets with `font-display: swap`, ensuring immediate text rendering without layout shift.
- Standardizes both UI and monospace code across Nuxt UI components.

---

## 2. Indentation Hierarchy & Layout Spacing System

### Problem Statement
The user explicitly noted: *"there aren't enough indents here"*. A detailed audit of `NotificationComposer.vue`, `AppSelector.vue`, `index.vue`, and modal dialogs revealed:
1. Flat nesting: Custom payload key-value pairs sit immediately within card borders with no visual left indentation or dedicated nested background.
2. Cramped card padding: Forms and cards use uniform low-level padding without breathing room between field groups.
3. AppSelector checkboxes and labels are tightly packed without clear hierarchical indentation between parent selection controls and child app cards.
4. Raw HTML form elements: `AppSelector.vue` used raw `<input type="checkbox">` and raw `<button>` elements instead of Nuxt UI components (`UCheckbox`, `UButton`), violating project guidelines in `AGENTS.md`.

### Indentation Architecture Model

We establish a 3-tier visual hierarchy scale:

| Tier | Component Type | Padding & Indentation Strategy | Visual Indicator |
| :--- | :--- | :--- | :--- |
| **Tier 0 (Root/Canvas)** | Page container, main layout | `px-6 py-8 sm:px-8 sm:py-10 max-w-7xl` | Neutral background (`bg-gray-50 dark:bg-gray-950`) |
| **Tier 1 (Surface/Card)** | Primary form cards, stats cards, tables | `p-6 sm:p-7 space-y-6 rounded-xl shadow-xs border` | Elevated white/dark surface with 1px border |
| **Tier 2 (Indented Sub-panel)** | Custom payload rows, target app list, nested details | `ml-4 pl-4 border-l-2 border-primary-200 dark:border-primary-900/60` or `p-4 rounded-lg bg-gray-50/75 dark:bg-gray-900/60 border` | Distinct left inset with subtle shading or accent bar |

### Decision
1. **Form Groups & Cards**: Increase default card inner padding from `p-4` to `p-6` (or `sm:p-7`), and increase vertical spacing between distinct form groups from `space-y-4` to `space-y-6`.
2. **Nested Data Rows (Payload Key-Values)**:
   - Wrap the custom data entries inside a dedicated nested container with `p-4 rounded-lg bg-gray-50/80 dark:bg-gray-900/50 border border-gray-200/80 dark:border-gray-800`.
   - Add a subtle left accent bar (`border-l-4 border-primary-500/80 pl-4`) to visibly indicate nested child status.
3. **App Selector**:
   - Refactor `AppSelector.vue` to use `<UCheckbox>` for target app toggles.
   - Separate the select-all / deselect-all control toolbar from the item grid with balanced vertical padding (`mb-3 pb-3 border-b border-gray-100 dark:border-gray-800`).
   - Give each target app item card internal padding of `p-3.5` with distinct active states.
4. **Notification Preview**:
   - Give the simulated phone card generous internal padding (`p-5`) and clear margin separation (`space-y-4`) with rounded-2xl geometry.

---

## 3. Strict Nuxt UI & TailwindCSS Compliance (`AGENTS.md`)

### Requirements Check
Per `AGENTS.md` Section 5:
- *"Use Nuxt UI components only (`UButton`, `UInput`, `USelectMenu`, `UTable`, `UModal`, `UFileUpload`, `UCheckbox`). No raw Tailwind for buttons/inputs. Tailwind for layout only."*
- *"State: useState / composables first. Pinia only for selectedApps, auth."*
- *"Strict Feature-Sliced Design. Public API per slice via index.ts."*

### Decision
- Refactor any remaining raw `<button>` and `<input type="checkbox">` in `apps/web/src/widgets/AppSelector.vue` to `<UButton>` and `<UCheckbox>`.
- Keep all layout spacing, padding, margins, flex, and grid styling strictly in Tailwind utility classes.
- Ensure all input components, labels, and badges inherit the Geist typography and sizing scale automatically.
