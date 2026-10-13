---

version: alpha

name: Hermes-agent

description: |

  Hermes Agent's design system embodies cutting-edge technological innovation

  through a bold, high-energy aesthetic anchored in an electric blue foundation.

  The visual language is strikingly futuristic—featuring ultra-condensed

  geometric typography, sharp right angles, and minimal surface embellishment.

  Decorative line-work and abstract sculptural forms are rendered in subtle blue

  tones against the primary brand surface, creating depth without ornament. The

  overall mood is confident, forward-looking, and distinctly tech-native, with

  an emphasis on clarity and raw function expressed through constrained but

  expressive typography and color blocking.

source:

  url: "[https://hermes-agent.nousresearch.com/](https://hermes-agent.nousresearch.com/)"

  pagesAnalyzed: 1

  extractedAt: 2026-10-09

  tokensMeasured: true

colors:

  primary: "#0000F2"

  link: "#000091"

  surface: "#F2F2F2"

  on-primary: "#F2F2F2"

  ink: "#F2F2F2"

typography:

  display-xxl:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 397px

    fontWeight: 300

    lineHeight: 1

    letterSpacing: -7.94px

    textTransform: uppercase

  display-xl:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 304px

    fontWeight: 400

    lineHeight: 1

    letterSpacing: 0px

    textTransform: uppercase

  display-lg:

    fontFamily: "Rules Gothic Condensed"

    fontSize: 108px

    fontWeight: 200

    lineHeight: 1

    letterSpacing: -2.16px

    textTransform: uppercase

  display-md:

    fontFamily: "Rules Gothic Condensed"

    fontSize: 80px

    fontWeight: 400

    lineHeight: 1

    letterSpacing: -1.6px

  display-sm:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 48px

    fontWeight: 500

    lineHeight: 1.1

    letterSpacing: 0px

  display-sm-uppercase:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 48px

    fontWeight: 500

    lineHeight: 1.1

    letterSpacing: 0px

    textTransform: uppercase

  heading:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 31.95px

    fontWeight: 500

    lineHeight: 0.9

    letterSpacing: 0px

    textTransform: uppercase

  body-lg:

    fontFamily: "Rules Variable"

    fontSize: 16px

    fontWeight: 400

    lineHeight: 1.6

    letterSpacing: 0px

  body-md:

    fontFamily: "Rules Variable"

    fontSize: 14.2px

    fontWeight: 400

    lineHeight: 1.5

    letterSpacing: 0px

    textTransform: uppercase

  body-sm:

    fontFamily: "Rules Condensed"

    fontSize: 14px

    fontWeight: 400

    lineHeight: 1

    letterSpacing: 1.4px

    textTransform: uppercase

  body-sm-strong:

    fontFamily: "Rules Condensed"

    fontSize: 14px

    fontWeight: 500

    lineHeight: 1

    letterSpacing: 1.4px

    textTransform: uppercase

  body-sm-tight:

    fontFamily: "Rules Condensed"

    fontSize: 14px

    fontWeight: 500

    lineHeight: 1

    letterSpacing: 0px

    textTransform: uppercase

  body-xs:

    fontFamily: "Rules Condensed"

    fontSize: 12px

    fontWeight: 400

    lineHeight: 1

    letterSpacing: 1.2px

    textTransform: uppercase

  nav:

    fontFamily: "Rules Condensed"

    fontSize: 14px

    fontWeight: 500

    lineHeight: 1.5

    letterSpacing: 1.4px

    textTransform: uppercase

  button-xl:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 32px

    fontWeight: 400

    lineHeight: 1.4

    letterSpacing: 0px

  button-lg:

    fontFamily: "Rules Gothic Compressed"

    fontSize: 14.2px

    fontWeight: 400

    lineHeight: 1.5

    letterSpacing: 0px

  caption-lg:

    fontFamily: "Rules Condensed"

    fontSize: 12px

    fontWeight: 300

    lineHeight: 1

    letterSpacing: 1.2px

    textTransform: uppercase

  caption-lg-strong:

    fontFamily: "Rules Condensed"

    fontSize: 12px

    fontWeight: 500

    lineHeight: 1

    letterSpacing: 1.2px

    textTransform: uppercase

  caption-md:

    fontFamily: "Aeonik Fono Pro TRIAL"

    fontSize: 11px

    fontWeight: 400

    lineHeight: 1.5

    letterSpacing: 0px

    textTransform: uppercase

  caption-sm:

    fontFamily: "Rules Condensed"

    fontSize: 10.65px

    fontWeight: 400

    lineHeight: 1

    letterSpacing: 1.07px

    textTransform: uppercase

  caption-xs:

    fontFamily: "Aeonik Fono Pro TRIAL"

    fontSize: 10px

    fontWeight: 400

    lineHeight: 1.5

    letterSpacing: 0px

    textTransform: uppercase

  code:

    fontFamily: "Aeonik Fono Pro TRIAL"

    fontSize: 11px

    fontWeight: 400

    lineHeight: 1.5

    letterSpacing: 0px

rounded:

  none: 0px

spacing:

  xxs: 4px

  xs: 8px

  sm: 12px

  md: 16px

  lg: 20px

  xl: 32px

  xxl: 36px

  xxxl: 40px

  section: 52px

  band: 60px

borderWidths:

  thin: 1px

shadows:

  sm: "color(srgb 0 0 0.94902 / 0.15) 0px 1px 0px 0px"

elevationStrategy: single-tier

themes:

  derived: light   # the other theme is the site's measured palette

  light:

    bg: "#F7F7FF"

    surface: "#EDEDF5"

    surfaceRaised: "#E6E6ED"

    text: "#10101C"

    textMuted: "#71717B"

    border: "#D4D4DB"

    accent: "#0000F2"

    accentFg: "#FFFFFF"

    focusRing: "#0000F2"

    elevation: shadow

  dark:

    bg: "#0F1011"

    surface: "#F2F2F2"

    surfaceRaised: "#F3F3F3"

    text: "#F2F2F2"

    textMuted: "#A3A3A3"

    border: "#2A2B2C"

    accent: "#4545FF"

    accentFg: "#FFFFFF"

    focusRing: "#0000F2"

    elevation: "border+surface"

  contrastFailures:

    - "dark: text on surface = 1:1 (needs 4.5:1)"

gradients:

  - context: section

    kind: linear

    value: "linear-gradient(rgba(0, 0, 0, 0), rgb(0, 0, 242) 86%)"

components:

  button-text:

    textColor: "{colors.primary}"

    height: 36px

    padding: "10px 10px 10px 10px"

    fontSize: 14px

    fontFamily: "Rules Condensed"

    fontWeight: 500

    lineHeight: 1.33

    backgroundColor: "color(srgb 1 1 1 / 0.98)"

  button-text-2:

    textColor: "{[colors.ink](http://colors.ink)}"

    height: 36px

    padding: "10px 10px 10px 10px"

    fontSize: 14px

    fontFamily: "Rules Condensed"

    fontWeight: 500

    lineHeight: 1.33

    backgroundColor: "color(srgb 0.94902 0.94902 0.94902 / 0.2)"

  card:

    typography: "{typography.body-md}"

    textColor: "{[colors.ink](http://colors.ink)}"

    padding: "60px 10px 60px 10px"

    backgroundColor: "{colors.primary}"

  card-lg:

    typography: "{typography.body-md}"

    textColor: "{[colors.link](http://colors.link)}"

  badge-text:

    typography: "{typography.body-md}"

    textColor: "{[colors.link](http://colors.link)}"

    height: 18px

    padding: "0px 5.325px 0px 5.325px"

  navigation:

    typography: "{typography.body-md}"

    textColor: "{[colors.ink](http://colors.ink)}"

    padding: "35.5px 80px 17.75px 80px"

  footer:

    typography: "{typography.body-md}"

    textColor: "{[colors.link](http://colors.link)}"

    backgroundColor: "{colors.surface}"

  link:

    typography: "{typography.heading}"

    textColor: "{[colors.ink](http://colors.ink)}"

  link-sm:

    typography: "{typography.nav}"

    textColor: "{[colors.ink](http://colors.ink)}"

states:

  button-focus-visible:

    target: button

    state: focus-visible

    opacity: 1

  button-hover:

    target: button

    state: hover

    opacity: 1

  other-hover:

    target: other

    state: hover

    opacity: 0.6

  other-active:

    target: other

    state: active

    opacity: 1

  other-focus-visible:

    target: other

    state: focus-visible

    outlineWidth: 1px

  other-disabled:

    target: other

    state: disabled

    opacity: 0.4

breakpoints:

  - width: 375

    containerWidth: 365

    gridColumns: 2

    navLinksVisible: 2

    menuToggleVisible: true

    headingPx: 80

    bodyPx: 14

    sectionPaddingX: 0

  - width: 768

    containerWidth: 758

    gridColumns: 5

    navLinksVisible: 9

    menuToggleVisible: true

    headingPx: 80

    bodyPx: 14

    sectionPaddingX: 0

  - width: 1024

    containerWidth: 1014

    gridColumns: 5

    navLinksVisible: 9

    menuToggleVisible: true

    headingPx: 84

    bodyPx: 14

    sectionPaddingX: 0

  - width: 1280

    containerWidth: 1234

    gridColumns: 5

    navLinksVisible: 9

    menuToggleVisible: true

    headingPx: 105

    bodyPx: 14

    sectionPaddingX: 0

  - width: 1440

    containerWidth: 1240

    gridColumns: 5

    navLinksVisible: 9

    menuToggleVisible: true

    headingPx: 108

    bodyPx: 14

    sectionPaddingX: 0

coverage:

  statesFound: 43

  gradientsFound: 1

  rolesUnassigned: 0

  archetypesUnnamed: 0

  archetypesDetected: 0

  responsiveMeasured: true

  stylesheetsBlocked: false

  semanticRampDeclared: false

---

# Design System Inspired by Hermes Agent

## 1. Visual Theme &amp; Atmosphere

Hermes Agent's design system embodies cutting-edge technological innovation through a bold, high-energy aesthetic anchored in an electric blue foundation. The visual language is strikingly futuristic—featuring ultra-condensed geometric typography, sharp right angles, and minimal surface embellishment. Decorative line-work and abstract sculptural forms are rendered in subtle blue tones against the primary brand surface, creating depth without ornament. The overall mood is confident, forward-looking, and distinctly tech-native, with an emphasis on clarity and raw function expressed through constrained but expressive typography and color blocking.

**Key Characteristics**

- Monochromatic blue colour story with pure white and light gray accents

- Uppercase-dominant typography with tight letter-spacing and thin weights

- No border radius—all components render with sharp, right-angled edges

- Minimal shadows; depth expressed through color and surface contrast

- Large-scale display typography with dramatic negative letter-spacing

- Linear gradients used as transitional depth devices

- High-contrast text layers for readability on brand-colored surfaces

## 2. Color Palette &amp; Roles

### Primary

- **Brand Accent** (`{colors.primary}` — `#0000F2`): Primary call-to-action fills, active states, hero background, and brand voice across surfaces. Dominant presence in navigation, buttons, and content zones.

### Link &amp; Interactive

- **Link Text** (`{[colors.link](http://colors.link)}` — `#000091`): Inline hyperlink colour; darker blue for contrast on light surfaces.

### Neutral Scale

- **Surface &amp; Ink** (`{colors.surface}` — `#F2F2F2`): Light gray used as card backgrounds, container surfaces, headings, and primary text on brand-colored surfaces. Acts as both surface material and semantic text colour depending on context.

## 3. Typography Rules

### Font Family

- **Display &amp; Heading**: Rules Gothic Condensed (fallback: Arial, sans-serif)

- **Body &amp; Navigation**: Rules Condensed (fallback: Helvetica Neue, sans-serif)

- **Code &amp; Captions**: Aeonik Fono Pro TRIAL (fallback: Courier New, monospace)

- **Auxiliary**: Rules Variable (fallback: system-ui, sans-serif)

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |

|------|------|------|--------|-------------|----------------|-------|

| Display XXL | Rules Gothic Compressed | 397px | 300 | 1.0 | −7.94px | Uppercase; ultra-large hero statements |

| Display XL | Rules Gothic Compressed | 304px | 400 | 1.0 | 0px | Uppercase; massive promotional text |

| Display LG | Rules Gothic Condensed | 108px | 200 | 1.0 | −2.16px | Uppercase; hero headings with negative tracking |

| Display MD | Rules Gothic Condensed | 80px | 400 | 1.0 | −1.6px | Uppercase secondary headings |

| Display SM | Rules Gothic Compressed | 48px | 500 | 1.1 | 0px | Small display caps |

| Display SM Uppercase | Rules Gothic Compressed | 48px | 500 | 1.1 | 0px | Explicit uppercase flag |

| Heading | Rules Condensed | 31.95px | 500 | 0.9 | 0px | Uppercase section headings |

| Body LG | Rules Variable | 16px | 400 | 1.6 | 0px | Primary body text; standard readability |

| Body MD | Rules Variable | 14.2px | 400 | 1.5 | 0px | Uppercase; list and secondary content |

| Body SM | Rules Condensed | 14px | 400 | 1.0 | 1.4px | Uppercase; tight small text |

| Body SM Strong | Rules Condensed | 14px | 500 | 1.0 | 1.4px | Uppercase; emphasized small text |

| Body SM Tight | Rules Condensed | 14px | 500 | 1.0 | 0px | Uppercase; condensed emphasis |

| Body XS | Rules Condensed | 12px | 400 | 1.0 | 1.2px | Uppercase; labels and micro text |

| Button LG | Rules Gothic Compressed | 14.2px | 400 | 1.5 | 0px | Interactive button labels |

| Button XL | Rules Gothic Compressed | 32px | 400 | 1.4 | 0px | Large button typography |

| Navigation | Rules Condensed | 14px | 500 | 1.5 | 1.4px | Uppercase nav links |

| Caption LG | Rules Condensed | 12px | 300 | 1.0 | 1.2px | Uppercase light captions |

| Caption LG Strong | Rules Condensed | 12px | 500 | 1.0 | 1.2px | Uppercase bold captions |

| Caption MD | Aeonik Fono Pro TRIAL | 11px | 400 | 1.5 | 0px | Uppercase monospace captions |

| Caption SM | Rules Condensed | 10.65px | 400 | 1.0 | 1.07px | Uppercase tiny captions |

| Caption XS | Aeonik Fono Pro TRIAL | 10px | 400 | 1.5 | 0px | Uppercase monospace micro text |

| Code | Aeonik Fono Pro TRIAL | 11px | 400 | 1.5 | 0px | Monospace code snippets |

### Principles

- **Uppercase Default**: The system defaults to uppercase text across nearly all roles, reinforcing a unified technical voice.

- **Negative Tracking on Display**: Large display headings employ tight, negative letter-spacing (down to −7.94px) for maximum visual impact and sophistication.

- **Condensed Proportions**: Display and heading fonts are ultra-condensed (Gothic Condensed, Gothic Compressed), maximizing letterform efficiency and modern geometry.

- **Monospace for Code**: Aeonik Fono Pro TRIAL provides consistent, readable code and caption presentation.

- **Minimal Line Height**: Most display and heading roles use line-height 1.0 for compact vertical rhythm; body text relaxes to 1.5–1.6 for legibility.

- **Letter Spacing Variance**: Uppercase body and caption roles often carry 1.2–1.4px letter-spacing for clarity and visual separation.

## 4. Component Stylings

### Buttons

**Primary Button**

- Background: `rgb(0, 0, 242)` (`{colors.primary}`)

- Text Color: `rgb(242, 242, 242)` (`{colors.surface}`)

- Padding: `{[spacing.sm](http://spacing.sm)}` (`10px`)

- Font: `{typography.button-lg}` (14px, weight 500, Rules Condensed)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 36px

- Hover: opacity 1.0

- Active: background becomes `var(--hermes-bg-pressed)`

- Focus Visible: opacity 1.0

**Secondary Button (Text)**

- Background: `color(srgb 1 1 1 / 0.98)` (near-white with minimal opacity)

- Text Color: `rgb(0, 0, 242)` (`{colors.primary}`)

- Padding: `{[spacing.sm](http://spacing.sm)}` (`10px`)

- Font: `{typography.button-lg}` (14px, weight 500, Rules Condensed)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 36px

- Hover: opacity 1.0

- Focus Visible: opacity 1.0

**Ghost Button (Overlay)**

- Background: `color(srgb 0.94902 0.94902 0.94902 / 0.2)` (translucent gray)

- Text Color: `rgb(242, 242, 242)` (`{colors.surface}`)

- Padding: `{[spacing.sm](http://spacing.sm)}` (`10px`)

- Font: `{typography.button-lg}` (14px, weight 500, Rules Condensed)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 36px

### Cards &amp; Containers

**Card (Brand Surface)**

- Background: `rgb(0, 0, 242)` (`{colors.primary}`)

- Text Color: `rgb(242, 242, 242)` (`{colors.surface}`)

- Padding: `{[spacing.band](http://spacing.band)}` (`60px`) vertical, `{[spacing.sm](http://spacing.sm)}` (`10px`) horizontal

- Font: `{typography.body-md}` (14.2px, weight 400, Rules Variable)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Width: 340px

- Min Height: 258.672px

**Card (Light Surface)**

- Background: `rgba(0, 0, 0, 0)` (transparent)

- Text Color: `rgb(0, 0, 145)` (darker blue for contrast)

- Padding: 0px (full bleed)

- Font: `{typography.body-md}` (14.2px, weight 400, Rules Variable)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Width: 333.328px

- Min Height: 541.891px

### Badges

**Badge Text**

- Background: `rgba(0, 0, 0, 0)` (transparent)

- Text Color: `rgb(0, 0, 145)` (link blue)

- Padding: 0px left/right `{spacing.xs}` (`5.325px`)

- Font: `{typography.body-md}` (14.2px, weight 400, Rules Variable)

- Border Radius: `{rounded.none}` top-left, 1.775px top-right, 1.775px bottom-right, 0px bottom-left

- Border: None (`0px`)

- Box Shadow: None

- Height: 18px

- Width: 35.625px

### Navigation

**Navigation Bar**

- Background: `rgba(0, 0, 0, 0)` (transparent overlay)

- Text Color: `rgb(242, 242, 242)` (`{colors.surface}`)

- Padding: `{spacing.lg}` (`35.5px`) vertical, `{spacing.xl}` (`80px`) horizontal

- Font: `{typography.body-md}` (14.2px, weight 400, Rules Variable)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 144.688px

- Width: 100% (responsive)

- Nav Link Font: `{typography.nav}` (14px, weight 500, Rules Condensed, uppercase, 1.4px letter-spacing)

- Hover: opacity 0.6, color transitions to `var(--hermes-white)`

### Inputs &amp; Forms

No form input data was extracted from the analysed page. See Known Gaps.

### Links

**Large Link (Display Context)**

- Text Color: `rgb(242, 242, 242)` (`{colors.surface}`)

- Font: `{typography.heading}` (31.95px, weight 500, Rules Gothic Compressed)

- Background: `rgba(0, 0, 0, 0)` (transparent)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 62.8125px

- Width: 57px

- Hover: opacity 1.0

**Small Link (Body Context)**

- Text Color: `rgb(242, 242, 242)` (`{colors.surface}`)

- Font: `{typography.nav}` (14px, weight 500, Rules Condensed)

- Background: `rgba(0, 0, 0, 0)` (transparent)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 21px

- Width: 146.734px

- Hover: opacity varies; may transition to `color-mix(in oklab, var(--hermes-primary) 60%, transparent)`

### Footer

**Footer Container**

- Background: `rgb(242, 242, 242)` (`{colors.surface}`)

- Text Color: `rgb(0, 0, 145)` (darker blue for contrast on light)

- Padding: 0px (full bleed)

- Font: `{typography.body-md}` (14.2px, weight 400, Rules Variable)

- Border Radius: `{rounded.none}` (0px)

- Border: None

- Box Shadow: None

- Height: 349.875px

- Width: 100%

## 5. Layout Principles

### Spacing System

The system uses an arithmetic scale anchored at `{spacing.xxs}` (`4px`):

- `{spacing.xxs}` = 4px — micro padding, internal button spacing

- `{spacing.xs}` = 8px — small gaps, tight containers

- `{[spacing.sm](http://spacing.sm)}` = 12px — standard button padding, component margins

- `{[spacing.md](http://spacing.md)}` = 16px — general content spacing

- `{spacing.lg}` = 20px — section dividers, generous margins

- `{spacing.xl}` = 32px — navigation/footer side padding, major blocks

- `{spacing.xxl}` = 36px — section padding

- `{spacing.xxxl}` = 40px — large block spacing

- `{spacing.section}` = 52px — section vertical rhythm

- `{[spacing.band](http://spacing.band)}` = 60px — card internal padding, hero sections

### Grid &amp; Container

- **Content Column Width**: Scales from 365px (375px viewport) to 1240px (1440px viewport), accounting for responsive padding.

- **Container Max Width**: 1240px at desktop (1440px viewport); maintains 100% width on smaller viewports with strategic padding adjustments.

- **Grid Columns**: 2 columns at mobile (375px), expanding to 5+ columns at tablet and desktop (768px+).

- **Horizontal Padding**: Consistent 0px outer padding at all measured breakpoints; spacing is achieved through container sizing and internal component padding.

### Whitespace Philosophy

The design system embraces vertical rhythm through layered spacing scales. Large display typography is given expansive breathing room via generous line-height (1.0) and negative letter-spacing. Sections are separated by `{spacing.section}` (`52px`) or `{[spacing.band](http://spacing.band)}` (`60px`) to create distinct visual blocks. Cards and containers use internal padding from `{[spacing.sm](http://spacing.sm)}` to `{[spacing.band](http://spacing.band)}` depending on content density, prioritizing clarity over compact layouts.

### Border Radius Scale

- `{rounded.none}` = 0px — Applied uniformly across all interactive and container components (buttons, cards, badges, images, navigation). The system is strictly angular; no rounded corners.

### Border Widths

- **Thin** = 1px — Badge borders and subtle dividers.

## 6. Depth &amp; Elevation

| Level | Treatment | Use |

|-------|-----------|-----|

| Flat / Base | No shadow (`rgba(0, 0, 0, 0) 0px 0px 0px 0px`) | Default surfaces, most components |

| Micro | `rgba(0, 0, 0, 0.15) 0px 1px 0px 0px` | Subtle hairline lift on contained elements |

| Inset Focus | `rgb(0, 0, 242) 0px 0px 0px 0.5px inset` | Focus state ring around interactive elements |

**Shadow Philosophy**

The design system minimizes depth through shadows. Instead, elevation is achieved through **color blocking**—layering surfaces of different hues (brand blue against white/gray). Where shadows exist, they are nearly imperceptible, rendered as single-pixel dividers or barely-visible inset borders. This flat, color-first approach reinforces the modern, tech-native aesthetic and ensures readability across all contexts.

### Opacity Levels

- 90% (`0.90`) — Slightly transparent, near-full visibility

- 80% (`0.80`) — Muted but prominent; hover or active state transparency

- 60% (`0.60`) — Hover opacity for secondary interactive elements

- 40% (`0.40`) — Disabled or low-emphasis content

- 15% (`0.15`) — Minimal shadow/tint overlay

- 2% (`0.02`) — Imperceptible tint for fine detail

### Z-index / Layering

- **Base** = 1–2 — Default document flow and standard components

- **Dropdown** = 10–50 — Menu layers and overlaid content

- **Sticky** = 100–110 — Fixed headers, persistent navigation, and modals

- **Topmost** = 110+ — Highest z-index for modals and critical overlays

## 7. Do's and Don'ts

### Do

- **Use uppercase text** across navigation, labels, buttons, and captions to reinforce the unified tech voice.

- **Employ sharp, 0px border-radius** on all interactive elements—no rounded corners anywhere in the system.

- **Leverage colour blocking** for depth instead of shadows; layer blue, white, and gray surfaces for visual hierarchy.

- **Apply negative letter-spacing to large display text** (−2.16px and tighter) to maximize impact and sophistication.

- **Respect the spacing scale rigorously**: use `{[spacing.sm](http://spacing.sm)}`, `{[spacing.md](http://spacing.md)}`, `{spacing.lg}` for padding and margins rather than arbitrary values.

- **Prioritize Rules Condensed and Rules Gothic Compressed fonts** for display and body text; they define the system's visual identity.

- **Maintain high contrast** between text and background, especially on brand-blue surfaces, using `{colors.surface}` (`#F2F2F2`) for legibility.

- **Use linear gradients** (e.g., `linear-gradient(rgba(0, 0, 0, 0), rgb(0, 0, 242) 86%)`) as transitional visual devices between sections.

### Don't

- **Never introduce rounded corners.** All components, cards, buttons, badges, and images render with `{rounded.none}` (0px).

- **Don't add drop shadows** to create depth; use color and surface changes instead.

- **Avoid mixing font families randomly.** Reserve Aeonik Fono Pro TRIAL for code and captions only; use Rules variants for all other roles.

- **Don't use lowercase text** in navigation, labels, or buttons; maintain uppercase across these roles.

- **Don't introduce new colours** beyond the primary blue (`#0000F2`), link blue (`#000091`), white, and light gray (`#F2F2F2`).

- **Don't override the typographic hierarchy** with custom sizes; stick to the defined scale (display-lg, heading, body-lg, etc.).

- **Avoid excessive padding** on small components; buttons and badges use `{[spacing.sm](http://spacing.sm)}` (`10px`), not `{spacing.lg}` or higher.

- **Don't use semantic status colours** (error red, success green, warning yellow) unless explicitly measured in extraction; the system does not expose these roles.

## 8. Responsive Behavior

### Breakpoints

| Viewport | Content Width | Grid Columns | Nav Links | Menu Toggle | Display Heading | Body Font | Section Padding X |

|----------|---------------|--------------|-----------|------------|-----------------|-----------|------------------|

| 375px | 365px | 2 | 2 visible | Yes | 80px | 14px | 0px |

| 768px | 758px | 5 | 9 visible | Yes | 80px | 14px | 0px |

| 1024px | 1014px | 5 | 9 visible | Yes | 84px | 14px | 0px |

| 1280px | 1234px | 5 | 9 visible | Yes | 105px | 14px | 0px |

| 1440px | 1240px | 5 | 9 visible | Yes | 108px | 14px | 0px |

**Breakpoint Logic**

- **Mobile (375px)**: Minimum viable layout; 2-column grid, limited navigation, heading at 80px.

- **Tablet (768px)**: Expanded navigation to 9 links, grid grows to 5 columns, heading remains 80px.

- **Desktop (1024px–1440px)**: Heading size scales gradually from 84px to 108px; content column expands to 1240px maximum.

- **Menu Toggle**: Visible at all measured breakpoints; no full-width collapse observed.

### Touch Targets

Interactive elements (buttons, links, navigation items) maintain a minimum touch target of 36px height and 10px padding on all sides, ensuring accessibility across touch and pointer devices.

### Collapsing Strategy

- **Typography**: Display headings scale proportionally across breakpoints (80px → 108px), while body text remains stable at 14px.

- **Grid**: Content shifts from 2-column (mobile) to 5-column (tablet and above) layouts.

- **Navigation**: Link count remains visible (2–9 links) at all breakpoints; hamburger menu toggle appears simultaneously but does not hide the nav at measured sizes.

- **Padding**: Horizontal section padding stays at 0px across all breakpoints; internal container widths adjust to maintain responsive balance.

## 9. Agent Prompt Guide

### Quick Color Reference

- **Primary CTA &amp; Brand Accent**: Brand Blue (`{colors.primary}` — `#0000F2`)

- **Link Text**: Link Blue (`{[colors.link](http://colors.link)}` — `#000091`)

- **Surface &amp; Light Text**: Light Gray (`{colors.surface}` — `#F2F2F2`)

- **Backgrounds**: Brand Blue (`#0000F2`) for hero/brand zones; Light Gray (`#F2F2F2`) for footers and secondary surfaces

- **Heading Text**: Light Gray (`#F2F2F2`) on brand surfaces; darker blue (`#000091`) on light surfaces

- **Body Text**: Light Gray (`#F2F2F2`) on brand surfaces; inherit from surface role on light backgrounds

### Iteration Guide

1. **Always use uppercase text** in navigation, buttons, labels, and captions—never fall back to title case or sentence case.

2. **Set border-radius to 0px** across all components; no rounded or pill-shaped elements.

3. **Apply negative letter-spacing to display sizes**: −2.16px for 108px headings, −1.6px for 80px headings, −7.94px for 397px display text.

4. **Layer colors for depth**, not shadows: stack blue on white/gray; use `color-mix()` or opacity shifts for hover/active states.

5. **Respect the spacing scale rigorously**: use `{[spacing.sm](http://spacing.sm)}` (12px), `{[spacing.md](http://spacing.md)}` (16px), `{spacing.lg}` (20px), `{spacing.xl}` (32px), `{[spacing.band](http://spacing.band)}` (60px) for all padding and margins.

6. **Use Rules Gothic Condensed for display (108px–80px headings)** and Rules Condensed for body (14px navigation, labels).

7. **Reserve Aeonik Fono Pro TRIAL for code and captions only**; never use it for body or navigation text.

8. **Maintain high contrast**: `#F2F2F2` text on `#0000F2` backgrounds; `#000091` text on `#F2F2F2` backgrounds.

9. **Apply opacity-based hover states**: 0.6–0.8 opacity reduction for interactive elements; avoid color shifts on hover unless explicitly extracted.

10. **Line-height 1.0 for display/headings; 1.5–1.6 for body text** to balance compactness with readability.

## 10. Known Gaps

- **Interaction States**: The extraction captured some :hover, :focus-visible, :active, and :disabled states, but coverage is partial. Form inputs (checkboxes, radio buttons, text fields) were not measured, so their styles are unknown.

- **Semantic Status Colours**: No error, success, warning, or info colour roles were found in the extracted data. The system does not declare a semantic status ramp.

- **Dark Mode / Theme Variants**: Only one theme was measured (primary blue + light gray). No dark mode or secondary theme was extracted; if the site supports theme switching, it was not captured.

- **Advanced Component States**: Loading states, skeleton screens, tooltips, modals, and popovers were not present in the analysed page. Their styling is not covered.

- **Micro-interactions**: Animation timing, transitions, and keyframe specifications were not extracted. Hover and active state CSS is available but animation duration/easing is unknown.

- **Accessibility Tokens**: Focus ring styling and ARIA attribute handling exist in the extracted stylesheets but are not comprehensively documented here. See the :focus-visible rules for partial details.

- **Coverage**: Only the homepage was analysed. Surfaces behind authentication, documentation pages, and other views may use different or additional styles.

- **Gradient Variants**: Only one linear gradient was extracted: `linear-gradient(rgba(0, 0, 0, 0), rgb(0, 0, 242) 86%)`. Other gradients or background patterns may exist elsewhere in the product.

- **Icon Sizing &amp; Styling**: Icons are present in navigation and buttons but no explicit sizing or colour overrides were measured.

- **Form Elements**: Text inputs, textareas, select dropdowns, and checkboxes have no extracted styling data.