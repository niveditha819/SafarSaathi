# design-system.md — SafarSaathi UI Specification

> **Agent instruction:** Follow this file for every UI change. Use only the tokens defined here. If a component isn't described here, build it from the existing primitives in `src/components/ui/` and match their look. The UI must look like a polished, production SaaS product: calm, spacious and trustworthy. It must not look like a hackathon template.

---

## 1. Brand

| Item | Value |
| --- | --- |
| Name | **SafarSaathi** (one word, capital S twice) |
| Tagline | *Know when to leave. Know how to go.* |
| Voice | Friendly, brief, confident. Short sentences. No exclamation marks in UI copy, except greetings |
| Logo (until a real one exists) | Wordmark "Safar" in `ink-900` + "Saathi" in `brand-600`, 20 px/700, preceded by a 28 px rounded-square mark (`brand-600` background, white `Navigation2` lucide icon at 16 px) |

## 2. Colour tokens (Tailwind v4 `@theme` in `src/index.css`)

```css
@import "tailwindcss";

@theme {
  --font-sans: "Inter Variable", ui-sans-serif, system-ui, sans-serif;

  /* Brand — deep teal: trust, transit */
  --color-brand-50:  #effaf8;
  --color-brand-100: #d7f2ed;
  --color-brand-200: #b0e4db;
  --color-brand-500: #14a38e;
  --color-brand-600: #0f8573;
  --color-brand-700: #0d6b5e;
  --color-brand-900: #0a3f38;

  /* Accent — saffron: alerts, highlights (sparingly) */
  --color-accent-100: #fff4d6;
  --color-accent-500: #f5a524;
  --color-accent-600: #d98a0b;

  /* Ink & surfaces */
  --color-ink-900: #0f172a;
  --color-ink-700: #334155;
  --color-ink-500: #64748b;
  --color-ink-300: #cbd5e1;
  --color-surface:     #ffffff;
  --color-surface-alt: #f6f8fa;
  --color-line:        #e5e9ef;

  /* Status */
  --color-success-600: #15803d;
  --color-warning-600: #b45309;
  --color-danger-600:  #b91c1c;
  --color-info-600:    #1d4ed8;

  /* Mode colours (icons/chips only) */
  --color-mode-metro: #7c3aed;
  --color-mode-bus:   #2563eb;
  --color-mode-cab:   #0f172a;
  --color-mode-auto:  #ca8a04;
  --color-mode-bike:  #db2777;

  --radius-card: 16px;
  --radius-control: 10px;
  --shadow-card: 0 1px 2px rgb(15 23 42 / 0.04), 0 4px 16px rgb(15 23 42 / 0.06);
  --shadow-pop:  0 12px 40px rgb(15 23 42 / 0.18);
}

html { font-family: var(--font-sans); color: var(--color-ink-900); background: var(--color-surface-alt); }
:focus-visible { outline: 2px solid var(--color-brand-500); outline-offset: 2px; border-radius: 6px; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
```

**Usage rules:** brand colour is for primary actions and the recommended option. Accent (saffron) is only for time-critical things: the "Leave now" alert and the running-late banner. Status colours are only for states. Never use raw hex in components.

## 3. Typography (Inter Variable)

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| display | 40/48 (mobile 30/38) | 700 | Hero headline |
| h1 | 28/36 | 700 | Page titles |
| h2 | 20/28 | 600 | Card titles |
| h3 | 16/24 | 600 | Section labels |
| body | 15/24 | 400 | Default text |
| small | 13/20 | 500 | Meta, captions |
| mono-num | 15/24 tabular-nums | 600 | Times, ₹, minutes (`tabular-nums`) |

## 4. Spacing, layout, elevation

- 8-pt grid: Tailwind spacing 2, 4, 6, 8, 12, 16 (8–64 px).
- Content max width `max-w-6xl` (1152 px), page padding `px-4 sm:px-6 lg:px-8`.
- Cards: `bg-surface rounded-card border border-line shadow-card p-5 sm:p-6` (Tailwind v4 generates `rounded-card`, `rounded-control`, `shadow-card` and `shadow-pop` from the `@theme` tokens).
- Breakpoints: mobile-first; `sm` 640, `md` 768, `lg` 1024, `xl` 1280.
- Motion: 150–200 ms ease-out on hover/press; the modal and sheet slide-up is 220 ms. Respect reduced motion.

## 5. App shell

```
┌──────────────────────────────────────────────────────────────┐
│ TopNav (sticky, 64px, white/80 + backdrop-blur, bottom line) │
├──────────────────────────────────────────────────────────────┤
│ HeaderHero (photo background, overlay, page-specific copy)   │
├──────────────────────────────────────────────────────────────┤
│ Page content (max-w-6xl, overlaps hero by -48px on lg)       │
├──────────────────────────────────────────────────────────────┤
│ Footer (small, ink-500)                                      │
└──────────────────────────────────────────────────────────────┘
Mobile (<md): TopNav collapses to logo + menu button; a bottom tab bar
(Home · Compare · History · Settings) is fixed at the bottom, 64px, safe-area aware.
```

### 5.1 TopNav

- Left: logo (links to `/`).
- Centre/left (md+): nav links **Home**, **Compare**, **History**, **Settings**. The active link is `text-brand-700` with a 2 px underline in `brand-600`.
- Right: a `DemoBadge` pill ("Demo mode", `accent-100` background, `accent-600` text) when `health.demoMode` is true; a bell icon button (with a dot if there is a pending late message); an avatar circle with initials.
- Height 64 px; `sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-line`.

### 5.2 HeaderHero — the header section with the photo ⭐

This is the large header band under the TopNav on every page. **The photo will be supplied later.** Build it so that replacing the photo is a one-file swap.

**Photo contract**
- Path: `frontend/public/images/header.jpg` (recommended 2400×1000 px, landscape, under 400 KB, WebP or JPG).
- Referenced **only** through `src/config/brand.ts`:
  ```ts
  export const BRAND = {
    name: "SafarSaathi",
    tagline: "Know when to leave. Know how to go.",
    headerImage: "/images/header.jpg",          // ← swap the photo here
    headerImageAlt: "Bengaluru commute at morning rush hour",
    headerFocalPoint: "center 40%",              // CSS object-position
  } as const;
  ```
- The component preloads the image. If it fails to load (or doesn't exist yet) it shows the fallback gradient `bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500` with a subtle SVG route-line pattern at 10% opacity. **A broken-image icon must never appear.**
- Overlay for legibility: `bg-gradient-to-r from-ink-900/75 via-ink-900/45 to-ink-900/10`, so text always passes AA contrast on any photo.

**Layout**
- Height: `min-h-[280px] md:min-h-[340px]` (Dashboard: `md:min-h-[380px]`). Full-bleed; content inside `max-w-6xl`.
- Image: `<img>` absolutely positioned, `object-cover`, `object-position` from `headerFocalPoint`, `loading="eager"`, `fetchpriority="high"`, `alt` from config. Decorative duplicates use `alt=""`.
- Content (white text, left-aligned):
  - eyebrow (small, uppercase, tracking-wide, `brand-100`): e.g. "THURSDAY, 27 NOV · BENGALURU · 24°C 🌧"
  - title (display): page-specific (see §7)
  - subtitle (body, `white/85`, max 56ch)
  - optional actions slot (primary + secondary buttons)
- Props: `HeaderHero({ eyebrow, title, subtitle, actions, size = "md" | "lg" })`.

### 5.3 Footer
One line, centred: "SafarSaathi · Team 4 BIT · wHACKiest 2026 · We never sell your location data." in small `ink-500`.

## 6. Components

| Component | Spec |
| --- | --- |
| **Button** | Variants: `primary` (brand-600 bg, white, hover brand-700), `secondary` (white, border line, ink-900), `ghost`, `danger`, `accent` (only for "I'm leaving now"). Sizes sm 36 px, md 44 px, lg 52 px. `rounded-control`. Has a loading spinner state; disabled at 50% opacity |
| **Card** | See §4. Optional `header` (h2 + action) and `footer` |
| **Badge** | Pill, 12 px/600, variants: neutral, brand, success, warning, danger, accent |
| **ModeIcon** | 40 px rounded-xl tile tinted with the mode colour at 12% opacity, icon in the mode colour. Icons (lucide): METRO `TrainFront`, BUS `Bus`, CAB `CarTaxiFront`, AUTO `Car` (label "Auto"), BIKE_TAXI `Bike` |
| **LeaveAtBadge** | Large time, e.g. "9:05", as mono-num 32 px/700 with an "AM" suffix in small, plus "Leave in 23 min" countdown chip (brand / accent when < 10 min) |
| **TripCard** (hero card on Dashboard) | Top row: event title + time + location (MapPin). Middle: ModeIcon (lg) + "Take the **Metro**" (h2) + LeaveAtBadge on the right. Then the explanation sentence in a `brand-50` callout with a Sparkles icon and a 🔊 "Play" ghost button. Bottom: 3 stat chips: ETA "38 min", Cost "₹45", Rain "70%". Actions: primary "I'm leaving now", secondary "See all options" |
| **OptionRow** | Grid: ModeIcon · name + price source badge ("Live price" / "Estimated" / "Timetable") · ETA · ₹ · walk min · score bar (thin, brand). The recommended row gets a `brand-50` background, a 2 px brand left border and a "Best" badge. Excluded options are dimmed to 55% opacity with their reason ("Hidden: raining") |
| **WeatherChip** | CloudRain/Sun icon + "70% rain" |
| **Skeleton** | Animated `bg-line` blocks matching the final layout |
| **EmptyState** | Icon in a 48 px circle, title, one-line hint, optional action |
| **ErrorState** | `danger-600` icon, message, "Try again" button |
| **Toggle / Input / Select / Slider** | 44 px height, labelled, helper text, error text in danger-600 |
| **Toast** | Bottom-right (desktop) / top (mobile), auto-dismiss 4 s, `role="status"` |
| **LeaveNowModal** | Centered modal (mobile: full-screen sheet), accent top bar, big "Time to leave", mode + "38 min · ₹45", buttons "I'm leaving" (accent) / "Snooze 5 min" (secondary), auto-plays voice if enabled |
| **LateMessageSheet** | Bottom sheet; warning banner "You're about 10 min late"; To / Subject (read-only) / Body (editable textarea); buttons **Approve & send** (primary), Edit, Cancel (ghost). Below the buttons: "Nothing is sent until you approve." |

## 7. Pages

| Route | Hero copy | Content |
| --- | --- | --- |
| `/` Dashboard | eyebrow = date · city · weather; title = "Good morning, {name}"; subtitle = "Your next plan: {event} at {time}." Actions: none | TripCard (overlapping the hero on lg), right column (lg): "Today" timeline of the next 3 events (title, time, chosen mode), and a "Your rules" summary card. Below: a "How we decided" collapsible card listing reason codes as friendly sentences |
| `/compare` | title "Compare every way to go"; subtitle "Metro, bus, cab, auto and bike taxi — side by side." | Card with an OptionRow list sorted by score; a filter row of chips (All / Cheapest / Fastest); "Add cab screenshot" upload button (dropzone) |
| `/history` | title "Your trips" | Timeline list of HistoryItem grouped by day; empty state "No trips yet" |
| `/settings` | title "Your travel rules" | Sections: Budget (slider ₹50–₹1000), Preferred modes (chip multi-select), Avoid modes, Buffer minutes (0–20), Max walk (5–20), Rain: avoid bike taxi (toggle), Voice alerts (toggle), Home label. Sticky save bar appears when the form is dirty |
| `/onboarding` | title "Meet SafarSaathi"; subtitle tagline | 3-step stepper: Connect calendar → Set home → Set budget & modes. In demo mode it shows "Use demo account" |
| `*` | title "Page not found" | EmptyState with a link home |

## 8. Copy guidelines

- Times: `9:05 AM` (12-hour, no leading zero). Durations: `38 min`. Money: `₹45`, `₹1,200` (Indian grouping via `Intl.NumberFormat('en-IN')`).
- Explanation sentences come from the backend; never rewrite them in the frontend.
- Mode labels: Metro, Bus, Cab, Auto, Bike taxi.

## 9. Accessibility checklist

- All interactive elements are reachable by keyboard; modal and sheet trap focus and close on Esc.
- `aria-live="polite"` on the TripCard explanation and the countdown.
- Icon-only buttons have `aria-label`.
- Colour is never the only signal (the Best row also has a badge and text).
- Lighthouse Accessibility ≥ 95, Best Practices ≥ 95.

## 10. Replacing the header photo later (prompt for Antigravity)

```
Read @context.md and @design-system.md. I have added a new header photo at
frontend/public/images/<FILENAME>. Update ONLY src/config/brand.ts: set headerImage to
"/images/<FILENAME>", set headerImageAlt to "<DESCRIPTION>", and adjust headerFocalPoint
so the main subject stays visible behind the left-aligned text (try "center 40%" first).
Do not change any component. Run the app, check the hero on mobile (375px) and desktop
(1440px), confirm the text is readable and that there is no layout shift, then report.
```
