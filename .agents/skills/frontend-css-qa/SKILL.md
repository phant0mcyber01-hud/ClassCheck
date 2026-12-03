---
name: frontend-css-qa
description: >-
  Production frontend CSS specificity, Tailwind v3/v4 cascade safety, mobile iOS/Android
  form polish, and visual verification checklist. Load BEFORE editing CSS, Tailwind styles,
  form inputs with icons, modals, or shipping UI updates so icon overlaps and specificity
  collisions never recur.
---

# Frontend CSS Safety & Visual QA

Distilled from `anthropics/skills` (`frontend-design`), `vercel-labs/agent-skills` (`web-design-guidelines`), and real-world Tailwind + iOS Safari production bugs.

## 1. Zero-Specificity Base Rules (Tailwind CSS v3/v4 Cascade Safety)
- **NEVER write raw element+attribute selectors like `input[type="email"]`, `button.sm`, or `select` with `padding`/`margin`/`border` outside `:where(...)` when combining with Tailwind utilities.**
  - In Tailwind v3, `@layer base` does not emit native CSS `@layer`; `input[type="email"]` has specificity `(0,1,1)` which **silently overrides** Tailwind utilities like `pl-10` `(0,1,0)`, causing leading icons to overlap placeholder/input text!
- **ALWAYS wrap base form/table/button selectors in `:where(...)`** so their specificity is `(0,0,0)` and every Tailwind utility (`pl-10`, `pr-10`, `px-3`, `py-2`, `rounded-lg`, `bg-*`) wins predictably without `!important`.
- **Include EVERY input type** used in the app inside base styling: `text`, `email`, `password`, `number`, `search`, `url`, `tel`, `date`, `month`, `time`, `datetime-local`, `select`, `textarea`.
- **Never reference undefined component classes** (e.g. `.secondary` or `.ghost`) in JSX — either define them explicitly inside `@layer components` with `:where(...)` or compose pure Tailwind utility classes.

## 2. Inputs With Leading/Trailing Icons
- Leading icon (`left-3`, width `16px` = ends at `28px`) MUST pair with `pl-10` (`40px`) or `pl-11` (`44px`) on the `<input>` (leaving `>= 12px` visual breathing room).
- Trailing icon / password visibility toggle (`right-2.5` or `right-3`, clickable button `>= 28px`) MUST pair with `pr-10` or `pr-11` on the `<input>`.
- Icon overlays that are decorative MUST have `pointer-events-none` and `aria-hidden="true"`.

## 3. Mobile Safari (iPhone) & Touch Ergonomics
- On touch viewports (`@media (max-width: 767px)` or `@media (pointer: coarse)`), keep `:where(input, select, textarea)` at `font-size: 16px` so iOS Safari does NOT auto-zoom the viewport on input focus.
- Use `min-h-[100dvh]` (fallback `100vh`) instead of bare `100vh` for full-screen views and respect `env(safe-area-inset-bottom)` on fixed bottom bars and page bottom padding.
- Keep touch targets `>= 44×44px` on mobile actions (`button`, nav tabs, toggles).
- For auth/password/biometric flows on iOS: always set `autoComplete="username"` / `autoComplete="current-password"`, `inputMode="email"`, `autoCapitalize="none"`, `autoCorrect="off"`, and warn when opened inside in-app browsers (Telegram/WhatsApp WKWebView).

## 4. Accessibility & Visual Craft (Web Interface Guidelines)
- Every icon-only button MUST have an explicit `aria-label`.
- Keep visible keyboard focus rings (`:focus-visible`) on all interactive controls; never remove focus outlines without a visible replacement.
- Use `tabular-nums` (`font-variant-numeric: tabular-nums`) for timestamps, durations, distances, and counters.
- Respect `prefers-reduced-motion` for transitions and animations.

## 5. Mandatory Visual Verification Before Shipping
- Never assume Tailwind padding/layout applied cleanly from static code alone ("a picture is worth 1000 tokens").
- After building or deploying UI changes, inspect the rendered UI in a real browser (`browser` subagent or DevTools screenshot) at both desktop and mobile (`390×844`) viewports and verify:
  1. Zero overlapping icons/text in inputs and toolbars.
  2. No horizontal overflow on mobile.
  3. Contrast and focus states in both light and dark modes.
