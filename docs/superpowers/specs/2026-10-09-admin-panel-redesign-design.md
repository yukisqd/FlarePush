# FlarePush Admin Panel Redesign — Hermes-Agent Design Spec

## 1. Overview & Goals
Redesign the FlarePush Admin Panel frontend (`@flare/web`) following the **Hermes-Agent** design system detailed in `DESIGN.md`.

The aesthetic embodies a high-energy, cutting-edge technical interface anchored in an **electric blue foundation (`#0000F2`)**, **zero border-radius (`rounded: 0px`)**, sharp right angles, high-contrast borders, and uppercase-dominant technical typography for headings, actions, and navigation.

## 2. Color System & Theming

### Measured Palette
- **Primary / Brand Accent**: `#0000F2` (RGB `0, 0, 242`)
- **Interactive Link / Deep Blue**: `#000091`
- **Dark Mode Accent**: `#4545FF`
- **Focus Ring**: `#0000F2`

### Light Theme
- Background: `#F7F7FF`
- Surface: `#EDEDF5`
- Surface Raised: `#E6E6ED`
- Text: `#10101C`
- Text Muted: `#71717B`
- Border: `#D4D4DB`
- Accent: `#0000F2`
- Accent Foreground: `#FFFFFF`

### Dark Theme
- Background: `#0F1011`
- Surface: `#161718`
- Surface Raised: `#1F2022`
- Text: `#F2F2F2`
- Text Muted: `#A3A3A3`
- Border: `#2A2B2C`
- Accent: `#4545FF`
- Accent Foreground: `#FFFFFF`

## 3. Geometric & Structural Constraints
- **Zero Border-Radius**: All components (`UCard`, `UButton`, `UInput`, `USelectMenu`, `UBadge`, `UModal`, `UTable`, previews, image cards) render with sharp right angles (`rounded-none` / `rounded: 0px`). No pill badges or rounded containers.
- **Borders**: Sharp 1px solid borders (`thin: 1px`). Light: `#D4D4DB`, Dark: `#2A2B2C`.
- **Shadows**: Minimal elevation; single-tier subtle shadow (`0px 1px 0px 0px rgba(0, 0, 242, 0.15)`) or pure border contrast.

## 4. Typographic Hierarchy
- **Page Titles & Headings**: Uppercase, tight negative tracking, condensed weight (`uppercase tracking-tight font-bold font-sans`).
- **Navigation & Actions**: Uppercase labels for buttons, navigation links, tabs, and filters (`uppercase text-xs sm:text-sm font-semibold tracking-wider`).
- **Table Headers & Badges**: Uppercase micro-typography (`uppercase text-[11px] font-semibold tracking-wider`).
- **Technical & Identifier Data**: Monospace font (`font-mono`) for device tokens, app IDs, timestamps, and JSON payloads.
- **Readable Content**: Standard sentence case for notification title/body compositions, explanations, and long text inputs to preserve operational legibility.

## 5. Component & Slice Updates (FSD Architecture)

### 5.1 Global Configuration & CSS
- `apps/web/app/app.config.ts`:
  - Set Nuxt UI primary color to `blue`.
  - Override default component variants/defaults to enforce sharp edges and technical styling.
- `apps/web/app/assets/css/main.css`:
  - Define theme color variables and utility classes for Hermes-Agent electric blue and sharp surfaces.
  - Global reset rules ensuring strict sharp boundaries where appropriate.

### 5.2 Layout Shell (`apps/web/app/layouts/default.vue`)
- Top navigation bar: Sharp 1px border bottom, subtle backdrop blur, electric blue brand logo icon + bold uppercase title.
- Navigation links: Uppercase, electric blue active indicator bar or solid sharp fill on active route.
- Language switcher & Dark/Light mode toggle: Sharp button/select styling with uppercase hints.

### 5.3 Pages & Views
- `apps/web/app/pages/index.vue`:
  - Overview stats cards: Sharp 0px radius cards with electric blue accents, clear monospace counters, uppercase metric labels.
  - Quick action buttons styled with sharp electric blue buttons.
- `apps/web/app/pages/apps.vue`:
  - App cards and grid: Sharp outline cards with electric blue connection indicators and status chips.
- `apps/web/app/pages/notifications/send.vue`:
  - Notification composer page: Sharp split layout between form inputs and live phone/system push preview.
- `apps/web/app/pages/notifications/index.vue`:
  - History logs table: Sharp tabular view with uppercase headers and status badges.
- `apps/web/app/pages/devices.vue`, `templates.vue`, `images.vue`:
  - Filter bars, data tables, and image galleries updated to zero-radius cards and sharp action buttons.
- `apps/web/app/pages/login.vue`:
  - High-contrast electric blue login card with sharp borders and bold uppercase CTA.

### 5.4 Widgets & Feature Components
- `NotificationComposer.vue`: Sharp inputs, high-contrast target selector, and crisp push notification preview screen.
- `AppSelector.vue`: Sharp checkbox/card selection indicators with electric blue highlight on selected items.
- `HistoryTable.vue`, `DeviceTable.vue`, `ImageManagerTable.vue`: Sharp table styling with high contrast borders and clean monospace metadata rows.
- `AppModal.vue`, `TemplateModal.vue`, `NotificationDetailModal.vue`: Sharp modals with crisp headers and clean dividers.

## 6. Testing & Quality Assurance
- Run `bun run typecheck` across `apps/web` to ensure strict TypeScript compliance.
- Preserve all existing `data-testid` attributes and internationalization keys (`t(...)`).
- Verify light and dark mode color contrast across all modified pages and widgets.
