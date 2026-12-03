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

## 1. Exact `(0,0,1)` Base Rules (Tailwind CSS v3/v4 Cascade Safety)
- **NEVER write `input[type="email"]` or `button.sm` directly** — specificity `(0,1,1)` beats Tailwind utilities like `pl-10` `(0,1,0)`, causing leading icons to overlap placeholder/input text!
- **NEVER wrap the whole element in `:where(input[type="email"])` or `:where(button.primary)` in Tailwind v3** — specificity `(0,0,0)` LOSES to Tailwind Preflight's own `input { padding: 0; font-size: 100% }` and `button { background-color: transparent; background-image: none }` `(0,0,1)`, collapsing input padding/height and stripping button fills!
- **ALWAYS keep the element selector outside `:where(...)` — `input:where([type="text"], [type="email"], ...)` and `button:where(.primary)`:**
  - Specificity is exactly **`(0,0,1)`**: it **beats** Tailwind Preflight (`(0,0,1)` earlier in cascade) AND **yields** cleanly to every Tailwind utility (`.pl-10`, `.pr-11`, `.py-2.5`, `.bg-blue-50` at `(0,1,0)`)!
  - Wrap base pseudo-classes in `:where(...)` too (`button:where(:hover:not(:disabled))`) so base `:hover` stays `(0,0,1)` and never overrides variant backgrounds like `button:where(.primary)` on hover!
- **Include EVERY input type** used in the app inside base styling: `text`, `email`, `password`, `number`, `search`, `url`, `tel`, `date`, `month`, `time`, `datetime-local`, `select`, `textarea`.
- **Never reference undefined component classes** (e.g. `.secondary` or `.ghost`) in JSX — either define them explicitly inside `@layer components` with `button:where(.secondary)` or compose pure Tailwind utility classes.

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
