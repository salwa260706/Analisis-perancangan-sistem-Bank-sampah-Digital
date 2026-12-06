---
name: Bank Sampah Digital
colors:
  surface: '#f9f9ff'
  surface-dim: '#d3daea'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eefe'
  surface-container-high: '#e2e8f8'
  surface-container-highest: '#dce2f3'
  on-surface: '#151c27'
  on-surface-variant: '#414844'
  inverse-surface: '#2a313d'
  inverse-on-surface: '#ebf1ff'
  outline: '#717973'
  outline-variant: '#c1c8c2'
  surface-tint: '#3f6653'
  primary: '#012d1d'
  on-primary: '#ffffff'
  primary-container: '#1b4332'
  on-primary-container: '#86af99'
  inverse-primary: '#a5d0b9'
  secondary: '#006a63'
  on-secondary: '#ffffff'
  secondary-container: '#99efe5'
  on-secondary-container: '#006f67'
  tertiary: '#332300'
  on-tertiary: '#ffffff'
  tertiary-container: '#4e3800'
  on-tertiary-container: '#d19e14'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c1ecd4'
  primary-fixed-dim: '#a5d0b9'
  on-primary-fixed: '#002114'
  on-primary-fixed-variant: '#274e3d'
  secondary-fixed: '#9cf2e8'
  secondary-fixed-dim: '#80d5cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#00504a'
  tertiary-fixed: '#ffdfa0'
  tertiary-fixed-dim: '#f6be39'
  on-tertiary-fixed: '#261a00'
  on-tertiary-fixed-variant: '#5c4300'
  background: '#f9f9ff'
  on-background: '#151c27'
  surface-variant: '#dce2f3'
  page-bg: '#F9FAFB'
  card-surface: '#FFFFFF'
  text-primary: '#111827'
  text-secondary: '#6B7280'
  border-subtle: '#E5E7EB'
  danger: '#DC2626'
  status-approved-bg: '#DCFCE7'
  status-approved-text: '#166534'
  status-pending-bg: '#FEF9C3'
  status-pending-text: '#854D0E'
  status-rejected-bg: '#FEE2E2'
  status-rejected-text: '#991B1B'
  status-processing-bg: '#DBEAFE'
  status-processing-text: '#1D4ED8'
  status-inactive-bg: '#F1F5F9'
  status-inactive-text: '#475569'
typography:
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  caption:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system supports **Bank Sampah Digital**, a community-oriented digital waste-bank web application in Bahasa Indonesia for administrators, field officers (*Petugas*), and members (*Nasabah*). It balances financial clarity with environmental stewardship, evoking trust, transparency, and approachable neighborhood utility.

The visual direction blends **Minimalism** with **Corporate / Modern** structure: generous whitespace on a warm light-gray canvas (`#F9FAFB`), crisp white cards (`#FFFFFF`), a grounded deep-green navigation anchor (`#1B4332`), and disciplined teal (`#0F766E`) and gold (`#D4A017`) accents. Data-dense views—such as deposit logs, weight-to-rupiah calculations, and monthly trends—remain scannable and calm without visual clutter.

## Colors

The palette is anchored in **light mode** for high legibility in bright community centers and mobile devices.

- **Primary (`#1B4332`):** Deep forest green used for the 220px desktop sidebar, primary action buttons, and active navigation states.
- **Secondary (`#0F766E`):** Accent teal used for interactive links, chart series, secondary highlights, and focus rings.
- **Tertiary (`#D4A017`):** Warm highlight gold reserved for savings milestones, top-performing waste categories, and subtle emphasis.
- **Neutrals:** Warm light-gray (`#F9FAFB`) forms the page canvas, pure white (`#FFFFFF`) elevates cards and the 64px sticky header, `#111827` provides high-contrast primary text, `#6B7280` handles secondary labels, and `#E5E7EB` defines subtle 1px borders.
- **Semantic & Status:** Danger (`#DC2626`) is reserved for destructive actions and validation errors. Transaction and account statuses use high-contrast pill pairs:
  - *Aktif / Disetujui*: `#DCFCE7` background / `#166534` text
  - *Menunggu*: `#FEF9C3` background / `#854D0E` text
  - *Ditolak / Dibatalkan*: `#FEE2E2` background / `#991B1B` text
  - *Diproses*: `#DBEAFE` background / `#1D4ED8` text
  - *Nonaktif*: `#F1F5F9` background / `#475569` text

## Typography

**Plus Jakarta Sans** drives page titles, metric figures, and section headings with a friendly, geometric presence, while **Inter** handles body copy, form inputs, table cells, and captions for crisp legibility at small sizes.

- **Hierarchy:** Page titles use `headline-lg` (32px) on desktop and `headline-lg-mobile` (24px) on mobile. Section and card headers use `headline-sm` (20px) or `title-lg` (18px). Body text defaults to `body-md` (14px) in tables and forms, and `body-lg` (16px) for narrative content.
- **Tabular Figures:** Apply `font-variant-numeric: tabular-nums` to all currency values (`Rp`), waste weights (`kg`), and dates so columns align cleanly in transaction tables and summary cards.

## Layout & Spacing

The application uses a **12-column fluid grid** with `24px` (`1.5rem`) gutters and `24px` (`1.5rem`) outer canvas margins.

- **Desktop Admin Shell (`≥1024px`):** A fixed `220px` deep-green (`#1B4332`) left sidebar paired with a `64px` sticky light header (`#FFFFFF` with `1px solid #E5E7EB` bottom border). The main content area scrolls independently on the `#F9FAFB` canvas.
- **Tablet (`768px–1023px`):** The sidebar collapses into a slide-over drawer triggered from the `64px` header. Summary metric cards arrange in a 2×2 grid.
- **Mobile (`<768px`):** Outer margins tighten to `16px` (`1rem`), metric cards stack in a single column, and wide transaction tables scroll horizontally or condense into stacked transaction cards.

## Elevation & Depth

This design system uses **subtle ambient shadows paired with crisp 1px borders** to separate white surfaces from the warm light-gray canvas without heavy visual weight.

- **Cards & Containers:** White (`#FFFFFF`) surface, `1px solid #E5E7EB` border, and `0 2px 8px rgba(0, 0, 0, 0.06)` shadow.
- **Sticky Header:** Flat `#FFFFFF` surface with a `1px solid #E5E7EB` bottom border.
- **Modals & Drawers:** Elevated above the canvas with `0 12px 32px rgba(17, 24, 39, 0.12)` and a `rgba(17, 24, 39, 0.4)` backdrop scrim.

## Shapes

A **Rounded** shape language softens financial and administrative workflows, making the interface approachable for community members.

- **Cards & Panels:** `12px` (`0.75rem`) border radius.
- **Buttons, Inputs & Selects:** `8px` (`0.5rem`) border radius.
- **Status Badges & Filter Chips:** Full pill (`9999px`) border radius.

## Components

- **Buttons:** `36px–40px` height, `8px` radius, `14px` (`0.875rem`) horizontal padding, `600` weight. Primary buttons use `#1B4332` with white text; secondary buttons use `#FFFFFF` with `1px solid #E5E7EB` and `#111827` text; danger actions use `#DC2626`.
- **Inputs & Selects:** `40px` height, `8px` radius, `#FFFFFF` background, `1px solid #E5E7EB` border, and `#111827` text. Focus state applies a `2px` ring in `#0F766E` (`rgba(15, 118, 110, 0.2)`).
- **Cards:** `#FFFFFF` surface, `12px` radius, `1px solid #E5E7EB` border, `0 2px 8px rgba(0, 0, 0, 0.06)` shadow, and `20px–24px` internal padding.
- **Status Badge Pills:** Pill-shaped (`9999px`), `12px` medium text, `4px 10px` padding, using the semantic color pairs (*Aktif/Disetujui*, *Menunggu*, *Ditolak/Dibatalkan*, *Diproses*, *Nonaktif*).
- **Metric Summary Cards:** Display a clear label (`12px` `#6B7280`), prominent value (`24px–28px` Plus Jakarta Sans `700` `#111827` with `tabular-nums`), and explicit unit (`Rp` or `kg`) so currency and weight are never confused.
- **Data Tables:** Full-width inside a card container, `12px` uppercase `#6B7280` headers on `#F9FAFB`, `48px` minimum row height, `1px solid #E5E7EB` row dividers, and inline action/export controls (CSV/PDF).
- **Checkboxes & Radio Buttons:** `18px` size, `4px` radius for checkboxes, `#1B4332` checked fill, and visible `#0F766E` focus ring.