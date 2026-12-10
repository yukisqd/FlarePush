# FlarePush Design System — "Quiet Console"

Minimal, dark-first, functional. One accent color, hairline borders, and no decoration that doesn't carry information. Built on Nuxt UI semantic tokens, so the whole look is controlled from two files:

- `apps/web/app/assets/css/main.css`: surface/border/primary CSS variables, utilities
- `apps/web/app/app.config.ts`: Nuxt UI color aliases and component defaults

> Replaces the earlier Hermes-derived spec (zero radius, all-caps, electric blue). That look borrowed a third-party brand, so it was retired.

## Principles

1. **Tokens, never hex.** Components use `bg-default | bg-muted | bg-elevated | bg-accented`, `text-highlighted | text-toned | text-default | text-muted | text-dimmed`, `border-default`, and `text-primary / bg-primary / text-success / text-error / text-warning`. Raw hex or `gray-*` / `red-*` classes in components are a bug.
2. **One accent.** Indigo marks the primary action, the active nav item, selection and links. Status colors (success/error/warning/info) are for status only.
3. **Sentence case.** No `uppercase` / `tracking-wider` labels. Hierarchy comes from size, weight (400/500/600) and color.
4. **Flat surfaces.** A panel is `bg-elevated` with a 1px `border-default` and `rounded-xl`, which is the `.surface` utility or `UCard`. No stacked borders and no heavy shadows (`shadow-sm` at most, for floating previews).
5. **Numbers are mono.** Counts, IDs, timestamps and sizes use `font-mono tabular-nums`.

## Color

| Token | Light | Dark |
|---|---|---|
| `--ui-bg` (page) | zinc-50 | `#09090b` |
| `--ui-bg-muted` (sidebar, wells) | zinc-100 | `#111113` |
| `--ui-bg-elevated` (cards, menus) | `#ffffff` | `#131316` |
| `--ui-bg-accented` | zinc-200 | `#1c1c20` |
| `--ui-border` | zinc-200 | `#232328` |
| `--ui-primary` | indigo-600 (white text ≥ 4.5:1) | indigo-400 (dark text) |

Neutral palette: `zinc`. Status tints use `bg-{status}/10` + `text-{status}` + `border-{status}/25`.

## Typography

- Sans: **Geist** (weights 400/500/600). Mono: **Geist Mono**.
- Page title `text-2xl font-semibold tracking-tight text-highlighted`, with the subtitle in `text-sm text-muted`.
- Section title `text-sm font-semibold text-highlighted`.
- Body `text-sm`; helper/meta `text-xs text-muted`. Nothing below 12px.

## Shape & spacing

- `--ui-radius: 0.375rem`. Controls are `rounded-md`, panels `rounded-xl`, the brand mark `rounded-lg`.
- Main content is `max-w-6xl`, `px-4 → sm:px-6 → lg:px-10`, `py-6 → lg:py-10`. Vertical rhythm between sections is `space-y-6` / `space-y-8`.

## Layout

- **App shell:** one `<header>` landmark. Below `lg` it is a sticky top bar (brand + menu button opening a left `USlideover`). From `lg` up it is a fixed 240px sidebar on `bg-muted` holding the grouped nav (messaging: Dashboard, Send, History; resources: Apps, Devices, Templates, Images) plus language, theme and account at the bottom.
- **Dashboard:** a KPI strip (one surface split by dividers) followed by recent sends.
- **Composer:** 8/4 grid from `lg`; the preview column is sticky.
- Form controls are full-width by default (`app.config.ts`); toolbar filters narrow them with a width class.

## Components

- Buttons: `solid primary` for the single main action per view, `outline`/`ghost neutral` for secondary, `ghost error` for destructive icons. Status badges are `variant="subtle"` at `size="sm"` (never `xs`).
- Status indicators on cards use a 6px dot + label (`bg-success` / dimmed) rather than a badge.
- Empty states: dashed `border-default` panel with a 56px `bg-primary/10` icon tile, a title, a hint and one CTA.
- Brand mark: `src/shared/ui/BrandMark.vue` (SVG, decorative, always next to the product name). No emoji as icons; use Heroicons.

## Motion & accessibility

- Transitions are 150ms color/opacity only; `prefers-reduced-motion` disables them globally.
- Visible focus rings come from the Nuxt UI defaults (don't remove them). A skip link targets `#main-content`.
- Never pass `''` to a Nuxt UI `error` prop: Vue casts an empty string to `true` for `[Boolean, String]` props, which marks the field invalid. Use `x || undefined`.
