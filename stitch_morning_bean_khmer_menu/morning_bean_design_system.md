---
name: "Morning Bean"
description: "Warm, tactile specialty coffee shop design system built for fast one-handed mobile QR menu ordering in Khmer."
---

## Overview

Morning Bean is a neighborhood specialty coffee shop where customers scan a table or counter QR code to browse drinks and build an order in seconds with one hand. The interface is warm, unhurried, and tactile—pairing roasted-espresso browns with soft morning-cream surfaces so drink photography and Khmer typography remain effortless to scan at a glance.

The design system follows a **Warm Minimalist** approach: generous negative space, subtle tonal surface layering instead of heavy borders, rounded organic corners, and immediate visual hierarchy centered on the product grid and one-tap add actions.

## Colors

The palette is anchored in roasted espresso brown (`primary`) paired with warm oat-cream surfaces (`surface`, `surface-container-lowest`) and muted mocha neutrals (`secondary`, `on-surface-variant`). A cool-teal `tertiary` is reserved for subtle secondary accents if needed, while `error` is strictly for destructive or error states.

- **Primary (`#502C12`):** Roasted espresso brown used for the floating order bar, active category chips, and primary `+` add buttons.
- **Surfaces (`#FFF8F5` / `#FFFFFF`):** Soft morning cream background with crisp white product cards (`surface-container-lowest`) and warm sand-tinted input/chip containers (`surface-container`).

```yaml
colors:
  success-container: "#DCFCE7"
  on-success-container: "#166534"
  telegram: "#1B7BB9"
  on-telegram: "#FFFFFF"
  khqr-red: "#D12026"
  on-khqr-red: "#FFFFFF"
  light:
    primary: "#502C12"
    on-primary: "#FFFFFF"
    primary-container: "#6B4226"
    on-primary-container: "#E9B08C"
    secondary: "#71594B"
    on-secondary: "#FFFFFF"
    secondary-container: "#FDDCCA"
    on-secondary-container: "#785F51"
    tertiary: "#003C40"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#1F5358"
    on-tertiary-container: "#93C5CB"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F5"
    on-background: "#1F1B18"
    surface: "#FFF8F5"
    surface-dim: "#E2D8D3"
    surface-bright: "#FFF8F5"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FCF1ED"
    surface-container: "#F6ECE7"
    surface-container-high: "#F1E6E1"
    surface-container-highest: "#EBE0DC"
    on-surface: "#1F1B18"
    surface-variant: "#F2DFD5"
    on-surface-variant: "#51443D"
    outline: "#83746C"
    outline-variant: "#D5C3B9"
    inverse-surface: "#352F2C"
    inverse-on-surface: "#F9EFEA"
    inverse-primary: "#F4BA96"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#F4BA96"
    on-primary: "#4B270D"
    primary-container: "#6B4226"
    on-primary-container: "#E9B08C"
    secondary: "#DFC0AF"
    on-secondary: "#3F2C20"
    secondary-container: "#584235"
    on-secondary-container: "#CDAF9E"
    tertiary: "#9DCFD5"
    on-tertiary: "#00363B"
    tertiary-container: "#1F5358"
    on-tertiary-container: "#93C5CB"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#171210"
    on-background: "#EBE0DC"
    surface: "#171210"
    surface-dim: "#171210"
    surface-bright: "#3E3835"
    surface-container-lowest: "#110D0B"
    surface-container-low: "#1F1B18"
    surface-container: "#231F1C"
    surface-container-high: "#2E2926"
    surface-container-highest: "#393431"
    on-surface: "#EBE0DC"
    surface-variant: "#51443D"
    on-surface-variant: "#D5C3B9"
    outline: "#9E8D85"
    outline-variant: "#51443D"
    inverse-surface: "#EBE0DC"
    inverse-on-surface: "#352F2C"
    inverse-primary: "#805437"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

Typography pairs **Instrument Sans** for the Latin shop wordmark and numeric prices with **Kantumruy Pro** for all Khmer headings, drink names, category chips, and UI copy—ensuring tall Khmer vowel marks and subscripts have generous vertical room without clipping. **Source Code Pro** is available for monospace metadata if needed.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Kantumruy Pro"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Kantumruy Pro"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Kantumruy Pro"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Kantumruy Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Kantumruy Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Kantumruy Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Kantumruy Pro"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

A **Fluid Mobile Grid** built on a 4px/8px rhythm: `16px` (`page-margin`) horizontal outer padding, `12px` (`gutter-md`) gap between 2-column product cards, and generous `96px` bottom clearance so the floating order bar never obscures the last row of drinks. Interactive targets (chips, icon buttons, `+` add buttons) maintain at least `40px–44px` touch comfort for one-handed thumb reach.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 20px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on **Tonal Layers** and soft ambient warmth rather than heavy drop shadows:
- Base page background sits on `surface` (`#FFF8F5`).
- Product cards sit on `surface-container-lowest` (`#FFFFFF`) with a subtle `outline-variant` hairline or soft ambient shadow.
- Search bar and inactive category chips sit on `surface-container` (`#F6ECE7`).
- The floating bottom order bar uses `primary` (`#502C12`) with a soft, warm espresso-tinted ambient shadow (`0 8px 24px rgba(80, 44, 18, 0.24)`) to float cleanly above the scrolling menu.

## Shapes

Soft, approachable, organic corners:
- Product cards use `lg` (`16px`), with inner square drink photos stepped down to `md` (`12px`).
- Search bar and floating order bar use `xl` (`20px`) or `full` (`9999px`).
- Category chips, heart icon buttons, and `+` add buttons use `full` (`9999px`) pills and circles.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and tactile—ideal for quick one-handed ordering:
- Button taps (`+`, heart, category chip) respond within `100ms` with subtle scale and color transitions.
- Floating order bar enters smoothly over `220ms` when items are added.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, friendly, concise Khmer everyday café language—no formal jargon, no login prompts, no order-tracking clutter.
- **Dual currency:** Always display USD followed by Cambodian Riel separated by a middle dot (`$1.50 · 6,000៛`) using `tabular-nums` so prices align cleanly.
- **Counts:** Use Khmer numerals or clear concise counts matching the user's phrasing (e.g., `ការកុម្ម៉ង់របស់ខ្ញុំ · ៣ មុខ`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
