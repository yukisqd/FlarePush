# Feature Specification: UI Design Polish & Typography Refinement

**Feature Branch**: `002-polish-ui-design`

**Created**: 2026-10-05

**Status**: Ready for Planning

**Input**: User description: "The design needs some polishing; there aren't enough indents here. Change the font to Geist, and use Skills, Nuxt UI, and TailwindCSS."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Structured Visual Hierarchy & Generous Indents (Priority: P1)

As an administrator managing push campaigns, I want cards, panels, forms, and nested data blocks to have generous breathing room and clear visual indentation so that I can quickly scan content, distinguish parent from child settings, and navigate complex controls without feeling visual clutter.

**Why this priority**: Layout hierarchy and spacing directly determine daily usability and error prevention. When controls lack proper padding and indentation, nested options (such as custom data payloads, targeted applications, and delivery details) blur together, increasing operator fatigue and configuration mistakes.

**Independent Test**: Navigate to the Push Notification composer and Dashboard on various screen sizes (laptop, tablet, mobile). Verify that form containers, card borders, nested key-value rows, and preview widgets feature distinctive indentation and balanced inner margins.

**Acceptance Scenarios**:

1. **Given** an administrator is viewing a multi-section form (e.g., Notification Composer or App Settings), **When** they look at secondary or nested settings (such as custom payload keys or target selector groups), **Then** those nested elements are visibly indented relative to their parent containers with distinct visual grouping.
2. **Given** any dashboard card or modal dialogue is displayed, **When** rendered on screen, **Then** all interior text, icons, and buttons have consistent, comfortable margins preventing elements from touching container edges.
3. **Given** the viewport is resized across responsive breakpoints (from mobile to widescreen), **Then** section padding and indentation scale gracefully without causing unwanted horizontal scrolling or overlapping controls.

---

### User Story 2 - Modern Typography with Geist Font Family (Priority: P2)

As an administrator reading dense logs, token strings, and campaign notifications, I want all user interface text and data displays to use the modern, highly legible Geist typeface so that titles, body copy, and technical identifiers remain crisp, scannable, and comfortable to read.

**Why this priority**: Typography is the foundation of readability in administrative interfaces. Using the modern Geist font family (proportional sans-serif for UI labels and monospaced for token/key-value data) ensures high legibility, clean letter spacing, and a polished contemporary appearance across both light and dark display modes.

**Independent Test**: Inspect typography across all primary pages (Dashboard, Apps, Send Push, History, and Devices). Confirm that headings and body text render with Geist Sans, while technical identifiers (device tokens, project IDs, JSON payloads, dates) render with crisp monospaced Geist Mono.

**Acceptance Scenarios**:

1. **Given** any screen in the admin console is loaded, **When** reading navigation labels, page headings, and standard body text, **Then** text is rendered in the Geist sans-serif font family with balanced line heights and clear contrast.
2. **Given** an operator is viewing technical data (such as FCM device tokens, project credentials status, or custom payload keys/values), **When** inspected in tables or inputs, **Then** those values are presented in the Geist monospaced font family for immediate character distinction.
3. **Given** the user toggles between light and dark visual modes, **Then** the font weights and optical contrast remain sharp and legible without letter bleeding or faint rendering.

---

### User Story 3 - Polished Form Groups & Nested Item Indentation (Priority: P3)

As an administrator composing a push notification or reviewing historical deliveries, I want expandable sections, custom data key-value inputs, and metadata tables to feature dedicated indentation levels and visual dividers so that complex records are intuitive to edit and audit.

**Why this priority**: Detail inspection and repetitive data entry require clear affordances. Grouping input rows with dedicated left indentation, subtle background shading, and clear delete/add action positioning avoids confusion over which data belongs to which record.

**Independent Test**: Add multiple custom payload rows in the push composer and inspect an individual delivery record modal. Verify that nested key-value pairs are distinctly indented from card headers and that action buttons align neatly without awkward wraps.

**Acceptance Scenarios**:

1. **Given** the notification composer form, **When** an operator clicks to add custom payload data entries, **Then** the new key-value row appears within an indented sub-panel with clear column alignment and balanced spacing around input fields and delete icons.
2. **Given** the delivery detail modal or token viewer is opened, **When** viewing nested diagnostic data or error payloads, **Then** multi-line JSON or status dictionaries are displayed with distinct left padding and hierarchical indentation.

---

### Edge Cases

- **Long unhyphenated text / device tokens**: When lengthy device tokens (150+ characters) or URLs are rendered inside indented containers, the layout must wrap or truncate gracefully with copy affordances rather than breaking parent container indentation boundaries.
- **Narrow mobile viewports (<380px)**: Deeply nested indentation must adaptively compress slightly on small screens so that interactive inputs maintain adequate touch-target width without being squeezed off-screen.
- **Font loading delay / offline usage**: System must gracefully display standard system sans-serif and monospace fallbacks during font asset hydration without layout shifts or text overlaps.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST render all user interface text—including navigation, headings, form labels, card copy, and buttons—using the Geist typeface family.
- **FR-002**: The system MUST format technical strings, including device tokens, Firebase project identifiers, timestamps, and payload keys/values, using the Geist monospaced variant.
- **FR-003**: The user interface MUST enforce consistent indentation hierarchy across all pages, ensuring nested form fields, lists, and sub-panels have distinct visual offsets from their parent containers.
- **FR-004**: All cards, modals, and container panels MUST provide comfortable internal padding (minimum visual separation between borders and content) preventing cramped layouts.
- **FR-005**: Form controls (inputs, textareas, selects, multi-select checkboxes) MUST have consistent vertical rhythm and spacing between field labels, input boxes, helper hints, and validation messages.
- **FR-006**: In multi-app and custom payload composer sections, child list items MUST be visibly indented within a dedicated sub-container with balanced margins around action controls (e.g., add/remove buttons).
- **FR-007**: Data tables (apps, devices, notification history) MUST provide adequate horizontal cell padding and vertical row spacing to prevent dense text crowding and ensure comfortable row scanning.
- **FR-008**: The visual design polish and indentation levels MUST maintain full parity and accessibility across both light and dark visual themes.
- **FR-009**: The layout MUST adapt responsively across viewport widths from 375px mobile screens to wide desktop monitors without breaking indentation bounds or clipping interactive elements.

### Key Entities *(include if feature involves data)*

- **Design System Spacing Scale**: Defines standardized horizontal/vertical spacing units for container padding, section gaps, and nested child indentation levels.
- **Typography Tokens**: Defines the font family declarations, font weight hierarchy (regular, medium, semibold, bold), and sizing scale for headings, body copy, and monospace code/token elements.
- **Component Layout Shell**: The common page layout framing headers, navigation links, content canvas, cards, and modal dialogs with unified outer and inner margins.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of admin views (Dashboard, Apps, Push Composer, Notification History, Devices, Login) exhibit consistent visual indentation for sub-sections and cards without content touching container borders.
- **SC-002**: Typography verification confirms Geist font family is active across all headings, body text, and monospaced code blocks with 0% unintended fallback rendering under standard network conditions.
- **SC-003**: Form input usability: all nested input rows (e.g., custom payload key-value pairs) provide at least 16px of clear hierarchical indentation from parent group boundaries.
- **SC-004**: Zero visual clipping, overflow regressions, or unindented sub-elements across standard screen breakpoints (tested at 375px, 768px, 1024px, and 1440px widths).
- **SC-005**: Visual comfort rating: text line heights and container padding provide adequate breathing space so that density scores meet modern enterprise UI standards with minimum 36px touch/click target accessibility.

## Assumptions

- Standard web font delivery format (WOFF2) or package-based font distribution for Geist will be bundled with the web application to avoid external third-party CDN latency or privacy concerns.
- The existing Feature-Sliced Design (FSD) architecture and component separation in the web application will be preserved; styling enhancements will apply through the existing shared layout and design system wrapper layers.
- Existing business logic, API communication, and validation schemas in `@flare/shared` remain unaffected by visual and typographic polish.
- Dark mode theme color palettes remain compatible with the increased indentation and new typography without requiring a complete overhaul of brand colors.
