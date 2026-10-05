# Widget Styling Contract: UI Polish & Indentation Hierarchy

**Feature**: `002-polish-ui-design`
**Date**: 2026-10-05

## 1. Scope & Component Matrix

| Widget / Component | Path | Indentation & Spacing Contract | Typography Contract | Component Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Default Layout** | `apps/web/app/layouts/default.vue` | Header: `h-16 px-6 sm:px-8 max-w-7xl mx-auto`. Main canvas: `py-8 sm:py-10 px-6 sm:px-8 space-y-8`. | Logo & nav links: Geist sans-serif, `font-medium`. | `<UHorizontalNavigation>`, `<UButton>` |
| **NotificationComposer** | `apps/web/src/widgets/NotificationComposer.vue` | Form cards: `p-6 sm:p-7 space-y-6`. Custom payload sub-panel: `p-5 rounded-xl border-l-4 border-primary-500 bg-gray-50/60 dark:bg-gray-900/40 ml-1`. | Title/body: Geist sans-serif. Payload key/values: Geist mono. | `<UCard>`, `<UFormGroup>`, `<UInput>`, `<UTextarea>`, `<UButton>` |
| **AppSelector** | `apps/web/src/widgets/AppSelector.vue` | Toolbar: `pb-3 mb-3 border-b border-gray-100 dark:border-gray-800`. Grid: `gap-3`. Items: `p-3.5 rounded-lg`. | App name: Geist semibold. Firebase Project ID: Geist mono `text-[11px]`. | `<UCheckbox>`, `<UButton>`, `<UBadge>` (NO raw `<input>` or raw `<button>`) |
| **Live Preview Card** | `apps/web/src/widgets/NotificationComposer.vue` (preview pane) | Outer container: `sticky top-6 space-y-5`. Phone simulation: `p-5 rounded-2xl shadow-sm border space-y-3`. | Header label: Geist medium. Title: Geist semibold. Fanout info: Geist sans-serif. | `<UIcon>`, `<UBadge>` |
| **AppCard** | `apps/web/src/entities/app/ui/AppCard.vue` | Card header: `p-4 sm:p-5`. Body: `p-5 space-y-4`. Footer: `p-4 sm:p-5 flex justify-between`. | App title: Geist semibold. Project ID: Geist mono badge/code. | `<UCard>`, `<UBadge>`, `<UButton>` |
| **NotificationDetailModal** | `apps/web/src/widgets/NotificationDetailModal.vue` | Modal dialog body: `p-6 space-y-6`. Target deliveries list: `pl-4 border-l-2 border-primary-500/30 space-y-3`. | Payload inspection: Geist mono in `<pre><code>`. | `<UModal>`, `<UCard>`, `<UButton>`, `<UBadge>` |

---

## 2. Structural Indentation Rules

1. **Card Internal Padding**: Must never fall below 20px (`p-5` minimum, `p-6 sm:p-7` standard) for primary cards.
2. **Sub-panel Inset**: Any secondary repeating structure (e.g., custom payload rows) must feature an explicit left margin/padding offset of at least 16px (`pl-4` / `ml-3` or `border-l-4`) and distinct background shading.
3. **Typography Standard**:
   - Headers and interactive labels must inherit `font-sans` (Geist).
   - All hashes, IDs, token strings, and JSON key-values must use `font-mono` (Geist Mono).
4. **Action Placement**: Delete / remove actions for nested rows must be aligned to the right edge with adequate click targets (minimum 32x32px).
