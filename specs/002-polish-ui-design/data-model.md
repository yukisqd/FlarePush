# Data Model: UI Design System Tokens &amp; Layout Hierarchy

**Feature**: `002-polish-ui-design`
**Date**: 2026-10-05

## 1. Design System Entities

### 1.1 Typography Tokens (`TypographyToken`)

Represents the font family definitions, weights, line heights, and letter spacing tokens applied across the user interface.


| Attribute     | Type                     | Permitted Values                                                | Purpose                                                                          |
| :------------- | :------------------------ | :--------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| `familySans`  | `string[]`               | `['Geist', 'system-ui', '-apple-system', 'sans-serif']`         | Primary UI typography for navigation, titles, labels, card headers, and body     |
| `familyMono`  | `string[]`               | `['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']` | Technical strings: FCM tokens, project IDs, JSON payload keys/values, timestamps |
| `weights`     | `Record<string, number>` | `{ normal: 400, medium: 500, semibold: 600, bold: 700 }`        | Standardized weight steps across the application                                 |
| `fontDisplay` | `string`                 | `'swap'`                                                        | Avoids layout shift during web font loading                                      |


### 1.2 Spacing &amp; Indentation Scale (`SpacingScale`)

Defines standardized horizontal/vertical spacing units for container padding, section gaps, and nested child indentation levels.


| Tier       | Name               | Padding Value                        | Indentation Offset                          | Target Elements                                              |
| :---------- | :------------------ | :------------------------------------ | :------------------------------------------- | :------------------------------------------------------------ |
| **Tier 0** | Page Canvas        | `px-4 py-8 sm:px-6 sm:py-10 lg:px-8` | `mx-auto max-w-7xl`                         | Top-level view container                                     |
| **Tier 1** | Surface / Card     | `p-6 sm:p-7`                         | Neutral (aligns with grid)                  | Primary cards, statistics widgets, data tables               |
| **Tier 2** | Section Group      | `p-4 sm:p-5`                         | `pl-4 border-l-2 border-primary-500/20`     | Field groups, target app selector body, preview panel        |
| **Tier 3** | Nested Row / Child | `p-3.5`                              | `ml-4 pl-3.5 border-l-4 border-primary-500` | Custom payload key-value rows, individual app selector items |


### 1.3 Nested Form Section Structure (`NestedFormLayout`)

Defines the visual hierarchy for complex composite inputs such as the push payload editor.

```mermaid
classDiagram
    class FormContainer {
        +string title
        +string description
        +string padding (p-6)
    }

    class FormGroup {
        +string groupLabel
        +string verticalSpacing (space-y-6)
    }

    class IndentedSubPanel {
        +string background (bg-gray-50/80 dark:bg-gray-900/50)
        +string border (border-l-4 border-primary-500)
        +string padding (p-4)
    }

    class NestedDataRow {
        +string keyInput
        +string valueInput
        +Button actionButton
        +string alignment (flex items-center gap-3)
    }

    FormContainer --> FormGroup : contains
    FormGroup --> IndentedSubPanel : embeds
    IndentedSubPanel --> NestedDataRow : repeats 1..N
```

---

## 2. Component Layout Contracts

### 2.1 NotificationComposer Layout

- **Container**: `grid grid-cols-1 lg:grid-cols-12 gap-8` (Left 7 columns for form, Right 5 columns for live preview).
- **Form Card Padding**: `p-6 sm:p-7` with `space-y-6` between form groups.
- **Custom Payload Sub-panel**:
  - Container: `rounded-xl p-5 bg-gray-50/60 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-800`.
  - Header: Flex with title, helper description, and `<UButton size="xs" color="primary" variant="soft">` action.
  - Rows: `space-y-3 pl-3 border-l-2 border-primary-400 dark:border-primary-600`.
  - Input Fields: Monospace font for both key and value, clear placeholder styling, and red trash `<UButton>` for deletion.

### 2.2 AppSelector Layout

- **Toolbar**: Header with label and `<UButton>` links for "Select All Active" and "Deselect All", separated by a subtle divider.
- **Grid**: `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3`.
- **Card Items**: `p-3.5 rounded-lg border transition-all`, containing `<UCheckbox>` with app name and monospaced project ID.

### 2.3 Live Device Preview Card

- **Device Shell**: `rounded-2xl p-5 border border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-800/80 shadow-sm`.
- **Header**: App icon, name in Geist medium, and relative timestamp.
- **Body**: Title in Geist semibold, message body with 1.5 line height.
- **Image**: Rounded-lg overflow-hidden border container with max-height 12rem (192px).
- **Fan-out Info Box**: Indented informational card with `p-4 rounded-xl bg-primary-50/50 dark:bg-primary-950/30 border border-primary-200/50 dark:border-primary-800/50 text-xs`.