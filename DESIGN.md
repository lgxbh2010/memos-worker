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
- **Secondary Slate Ink** (`#4C5360`) — Supporting paragraphs, navigation labels, and sub-metadata.
- **Muted Pebble Grey** (`#7C8492`) — Timestamps, domain paths, and tertiary hints.
- **Indigo Ink Accent** (`#2D5DA1`, hover `#224982`, light chrome `#3B74C7`, soft wash `rgba(45, 93, 161, 0.095)`) — Single low-saturation primary accent used sparingly for brand mark, item count badge, editorial article/quote highlights, inline links, and focus rings.
- **Hairline Border** (`rgba(31, 35, 43, 0.09)` / strong `rgba(31, 35, 43, 0.18)`) — Crisp 1px structural boundaries; frosted white hairlines (`rgba(255, 255, 255, 0.14)`–`0.24`) on the slate canvas.

## 3. Typography Rules
- **Universal Family:** `'Microsoft YaHei', '微软雅黑', 'PingFang SC', 'Hiragino Sans GB', sans-serif` across display titles, body prose, UI controls, and tabular metadata.
- **Scale & Hierarchy:**
  - Modal Reader Title: `28px` / weight `700` / line-height `1.38` / tight tracking
  - Editorial Article Card Headline: `20px` / weight `700` / line-height `1.4`
  - Random Walk Quote Headline: `19px` / weight `600` / line-height `1.55`
  - Card & List Item Title: `16px–17.5px` / weight `600` / line-height `1.45`
  - Body Copy: `14.5px` / weight `400` / line-height `1.78` (`16.5px` / `1.95` inside 65ch reader sheet)
  - Tabular Metadata & Timestamps: `11px–12px` / `font-variant-numeric: tabular-nums`
- **Alignment & Wrapping:** `text-wrap: pretty` on headings and snippets; crisp `tabular-nums` on all counters, dates, and credential metrics.

## 4. Component Stylings
- **Sticky Navigation Chrome:** `64px` architectural glass bar with a subtle top highlight hairline, integrated `M` brand seal in `#3B74C7`, pill-shaped active nav item, recessed translucent search capsule (`⌘K`), and compact theme/utility controls.
- **Asymmetric Hero Ribbon:** 62% left quick-note composer card paired with 38% right "Random Walk" discovery card featuring a delicate indigo-tinted corner wash and bordered discovery pill.
- **Filter & View Toolbar:** Minimal translucent filter chips on slate background; active chips invert cleanly to `#F9FAFB` fill with `#1B1F26` ink. Right-aligned segmented switch (`画廊 | 清单`) inside a recessed pill track.
- **Heterogeneous Cards:** `14px` rounded corners, crisp `1px` structural hairline plus top inner specular highlight, multi-layered cool-grey elevation shadow (`0 1px 2px rgba(18,22,28,0.12), 0 10px 24px -10px rgba(18,22,28,0.24)`), lifting `-3px` on hover. Internal variants include:
  - *Bookmark Cards*: Recessed host banner with 34px favicon square and diagonal link arrow that nudges on hover.
  - *Credential Ledgers*: Unified bordered ledger box with dashed horizontal separators and quick eye/copy icon triggers.
  - *File Sheets*: Folded-corner paper icon badge (`6px 12px 6px 6px` radius) with subtle extension tag and monospace size metadata.
  - *Editorial Long-Form Cards*: Editorial cover header with reading-time kicker, domain chip, 4-line excerpt, and underlined "展开全文 →" trigger.
  - *Quote Excerpts*: Generous double-quote glyph in `#2D5DA1` with clean vertical rhythm and cool slate-indigo inline code pills.
- **Reader Sheet Modal:** `840px` focused editorial modal with sticky glass header bar and `65ch` comfortable reading measure.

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
