# Design System: Memos 书房大画廊 · Architectural Slate Gallery

## 1. Visual Theme & Atmosphere
A quiet, architectural gallery and personal knowledge studio crafted with Swiss editorial precision and restrained warmth. The interface uses a settled cool-slate canvas (`#62666E`) that makes crisp cold-paper card surfaces (`#F9FAFB` / `#FFFFFF`) feel tactile and lifted without harsh contrast. Density stays balanced (5/10), motion is fluid and hardware-accelerated (spring-inspired deceleration), and visual variance across heterogeneous note types (bookmarks, credential ledgers, file sheets, long-form articles, quote excerpts) is driven cleanly by typography, internal structure, and subtle surface hierarchy rather than loud colors.

## 2. Color Palette & Roles
- **Slate Gallery Canvas** (`#62666E`) — Primary full-bleed viewport background; calm mid-deep architectural slate grey.
- **Smoked Slate Glass** (`rgba(68, 72, 80, 0.92)`) — Sticky top navigation chrome with backdrop blur and hairline highlights.
- **Cold Paper Surface** (`#F9FAFB`) — Default elevated card and panel fill (hover lifts to `#FFFFFF`).
- **Recessed Slot Grey** (`#F0F2F6`) — Nested wells inside cards (bookmark banners, credential ledger containers, file showcases, article covers).
- **Soft Mist Grey** (`#E5E8EF`) — Subtle control tracks and secondary pill containers.
- **Deep Charcoal Ink** (`#1B1F26`) — Primary headings, body text, and dark primary CTA fills (never pure `#000000`).
- **Secondary Slate Ink** (`#434A57`) — Supporting paragraphs, navigation labels, and sub-metadata.
- **Muted Pebble Grey** (`#5F6775`) — WCAG AA calibrated (`5.55:1` on `#F9FAFB`) timestamps, domain paths, and tertiary hints.
- **Indigo Ink Accent** (`#2D5DA1`, hover `#224982`, light chrome `#3B74C7`, soft wash `rgba(45, 93, 161, 0.085)`) — Single low-saturation primary accent used sparingly for brand mark, editorial article/quote highlights, inline links, active tab underlines, and focus rings.
- **Hairline Border** (`rgba(27, 31, 38, 0.09)` / strong `rgba(27, 31, 38, 0.18)`) — Crisp 1px structural boundaries; frosted white hairlines (`rgba(255, 255, 255, 0.14)`–`0.22`) on the slate canvas.

## 3. Typography Rules
- **Universal Family:** `'Microsoft YaHei', '微软雅黑', 'PingFang SC', 'Hiragino Sans GB', sans-serif` across display titles, body prose, UI controls, and tabular metadata.
- **Strict 3-Size Body Discipline (Zero `< 13px` text anywhere):**
  - Display Exemptions: Navbar Brand Wordmark (`22px` / weight `700` / `-0.025em` tracking) and Modal Reader H1 (`28px` / weight `700` / `1.38` line-height).
  - Step 1 (`--text-heading`): `18px` / weight `700` / line-height `1.42` / tracking `-0.015em` — All card titles, editorial headlines, and random-walk discovery headlines.
  - Step 2 (`--text-body`): `15px` / weight `400` (`600` for list/host sub-titles) / line-height `1.78` — All prose, excerpts, composer textarea, top navigation items, and filter rail labels.
  - Step 3 (`--text-sm`): `13px` / `font-variant-numeric: tabular-nums` — Minimum UI text floor for dates, category labels, counters, credential rows, file sizes, reading-time metadata, inline code, and shortcut hints.
- **Alignment & Wrapping:** `text-wrap: pretty` on headings and snippets; crisp `tabular-nums` on all counters, dates, and credential metrics.

## 4. Component Stylings
- **Sticky Navigation Chrome:** `64px` architectural glass bar (`rgba(58, 62, 70, 0.96)`) led by the dominant `22px` `Memos` brand wordmark and `#3B74C7` `M` seal; frameless top navigation items with plain typographic counters and a crisp `2px` bottom underline on the active view.
- **Asymmetric Hero Ribbon:** 62% left quick-note composer card paired with 38% right "Random Walk" discovery card using clean typographic eyebrow text (no decorative border/pill cages).
- **Connected Architectural Tab Rail:** Full-width `1px` bottom rule unifying frameless category filter tabs (`border-bottom: 2px` active indicator instead of button walls) paired with a single connected `画廊 | 清单` segmented control and borderless utility actions.
- **Heterogeneous Cards (Zero Card-in-Card Cages):** `14px` rounded corners, crisp `1px` structural hairline plus top inner specular highlight, multi-layered cool-grey elevation shadow (`0 1px 2px rgba(18,22,28,0.1), 0 10px 24px -12px rgba(18,22,28,0.22)`), lifting `-2px` on hover. Internal regions rely purely on `#F0F2F6` surface tint or `1px` dividers without nested borders:
  - *Bookmark Cards*: Borderless recessed host banner with 36px square favicon and diagonal link arrow that nudges on hover.
  - *Credential Ledgers*: Borderless `#F0F2F6` ledger block with crisp `1px` horizontal dividers and quick eye/copy icon triggers.
  - *File Sheets*: Borderless recessed showcase row with minimalist `40×40` paper icon badge (redundant tiny extension tags removed).
  - *Editorial Long-Form Cards*: Open typographic header (reading time, `18px` headline, plain-text domain source) separated from excerpt copy by a clean `1px` horizontal rule and underlined "展开全文 →" trigger.
  - *Quote Excerpts*: Left `2.5px` `#2D5DA1` typographic accent bar (replacing giant decorative quotation glyphs) with borderless inline code tint pills.
- **Reader Sheet Modal:** `840px` focused editorial modal with sticky glass header bar, borderless recessed link cards, and `65ch` comfortable reading measure.

## 5. Layout Principles
- **Container & Grid:** Centered `1520px` max-width full-canvas workspace with `32px` desktop horizontal gutters (`16px` mobile).
- **Hero Split:** CSS Grid asymmetric `minmax(0, 1.65fr) minmax(0, 1fr)` with `22px` gap; collapses cleanly to 1 column on viewports below `960px`.
- **Dual Views:** Switchable between a balanced 3-column heterogeneous gallery grid (`22px` column & row gaps, collapsing to 2 columns below `1180px` and 1 column below `720px`) and a single unified Raindrop-style compact list surface.
- **Clean Spatial Zones:** Zero overlapping absolute content; every badge, timestamp, and hover action sits in its own predictable track.

## 6. Motion & Interaction
- **Easing Curve:** `cubic-bezier(0.22, 1, 0.36, 1)` across `160ms` micro-transitions and `280ms` panel shifts.
- **Tactile Feedback:** Buttons and chips compress subtly (`transform: scale(0.98)`) on active press; cards elevate `-3px` on hover with intensified border crispness; link arrows nudge smoothly.
- **Cascade Entrance:** Staggered subtle `6px` vertical fade-in (`transform` & `opacity` only) respecting `@media (prefers-reduced-motion: reduce)`.

## 7. Anti-Patterns (Banned)
- No rainbow category stripes or multi-colored top accent bars on cards.
- No pure `#000000` black backgrounds or borders.
- No AI purple/pink/cyan neon glows or oversaturated gradients.
- No emojis used as UI icon substitutes.
- No warm beige/brown shadow or background mixing against the cool `#62666E` slate canvas.
- No layout-property animations (`width`, `height`, `top`, `left`); animate `transform` and `opacity` only.
- No horizontal scroll overflow at desktop (`1920px`) or mobile (`390px`) breakpoints.
