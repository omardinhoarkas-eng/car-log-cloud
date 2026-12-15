# Car Log Premium Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A full design-system rebuild of the Car Log SPA — "Direction A: Precision Dark" — preserving 100% of functionality, data, workflows, and API contracts, while adding analytics, notifications UX, a ⌘K command palette, motion polish, and QoL.

**Architecture:** Layered rebuild over the frozen data flow. The data layer (`src/context/data.tsx`, `src/lib/calc.ts`, `src/lib/format.ts`, `src/lib/query.ts`) and DB schema are untouched. Everything above it — design tokens (`index.css` + `tailwind.config.js`), the component kit (`ui.tsx`), the layout shell (`layout.tsx`), all eight pages, and new primitives (`Sparkline`, `StatDelta`, `Section`, `CommandPalette`) — is rebuilt on the new token foundation. Every task keeps `npx tsc --noEmit` and `npm run build` green and the app runnable.

**Tech Stack:** React 18 + TypeScript + Vite 5, Tailwind CSS v3 (`darkMode: 'class'`), Recharts (Reports + one dashboard panel), `@fontsource` for self-hosted Space Grotesk + Inter, Supabase (frozen), i18n via `t(key)` with an Arabic dictionary.

**Spec:** `docs/superpowers/specs/2026-12-13-carlog-premium-redesign-design.md` (read it first; this plan argues from it).

## Global Constraints

- **Data layer frozen:** `data.tsx`, `calc.ts`, `format.ts`, `query.ts` — behavior and exports unchanged. No DB schema changes. No new Supabase tables or functions.
- **No secrets, no fake data.** No hardcoded API keys. No mock/placeholder values presented as real data.
- **Buildable every step:** `npx tsc --noEmit` and `npm run build` stay clean after every task. The app runs after every task.
- **i18n:** every new user-facing string goes through `t(key)` where the key is the English source string, and gets an Arabic entry in `src/i18n/translations.ts` (`export const ar: Record<string,string>`). RTL is driven by `document.documentElement.dir` flip; layout uses `start`/`end` logical spacing.
- **Print preserved:** the `index.css` `@media print` block (hide `.no-print`, show `.print-only`, force white bg/black text, strip shadows, `main` padding 0) must keep working in BOTH dark and light modes. Print always renders white.
- **Eight routes preserved:** dashboard, fuel, maintenance, expenses, income, reports, vehicles, settings; `/` and `*` → dashboard. cPanel SPA hosting via `public/.htaccess` (rewrite) — untouched.
- **Not a git repo.** This project is not under git, so there are no commit steps; verification is `npx tsc --noEmit` + `npm run build` + a targeted screenshot.
- **Theme default:** on load, follow the system setting (`prefers-color-scheme`); an explicit user toggle persists to `carlog.theme` and overrides system. (`src/context/theme.tsx` already implements this — the only theme defect is the Settings-page bypass fixed in Task 10.)
- **Tokens win:** where the mockup hex values and the spec §5.1 token table disagree, the table wins.

## Review Focus

Five input classes / failure modes the spec implies but no build step auto-exercises — each is pinned to the task that owns the code:

1. **Empty data (no records yet):** every page, KPI, and the dashboard signature panel must show a clean empty/CTA state, not `NaN` or a broken chart. → Owned by Task 5 (dashboard) and Task 9 (empty states). Pin: with a fresh account (no fuel records), Dashboard KPIs render `—` and the signature panel shows a "log a fuel entry" empty state; no `NaN`, no console error from Recharts on empty data.
2. **`'all'` period with <2 fuel records:** `distanceDriven`/`avgFuelConsumptionLpm` return `0`/`null`; KPI deltas must render `—`, not a percentage of nothing. → Task 5. Pin: selecting period `all` on a car with one fuel record shows distance `—`/`0` and delta `—`, no `Infinity`/`NaN`.
3. **RTL/Arabic:** layout must not break — no clipped icons, mirrored spacing, or overflow. → Task 3 (layout) + Task 11 (strings). Pin: switch language to Arabic (`carlog.lang`), the 56px rail and header mirror correctly via logical `start`/`end`, and no horizontal overflow at 1280px.
4. **Reduced motion:** with `prefers-reduced-motion: reduce`, all entrance/chart/spring animations collapse to 0ms and nothing jitters. → Task 1 (tokens) + Task 2 (primitives). Pin: enable reduced-motion in DevTools, page load and chart draw are instant, no residual transform.
5. **Print under dark mode:** printing while the user is in dark mode must still produce a white, readable report. → Task 1 (tokens) + Task 6 (Reports). Pin: set dark, hit print preview on Reports — background white, text black, shadows gone.

---

## File Structure

**Modified (rebuild on new tokens):**
- `src/index.css` — `:root` (dark) + `[data-theme="light"]`/`.light` token vars; font-face setup; motion tokens; reduced-motion gate; print block (kept).
- `tailwind.config.js` — `theme.extend.colors` → `var(--token)` mapping; `animation`/`keyframes` retune to spec §5.4; `fontFamily` (display/mono/body); spring already present.
- `src/components/ui.tsx` — retokenize (API unchanged); add `Sparkline`, `StatDelta`, `Section`, `CommandPalette`.
- `src/components/layout.tsx` — 56px icon rail + slim per-page header + ⌘K trigger + vehicle chip + mobile bottom tab bar.
- `src/pages/*.tsx` (Dashboard, Vehicles, Fuel, Maintenance, Expenses, Income, Reports, Settings, Auth) — restyle on tokens; Dashboard also gains analytics (Task 5); Reports gains donut+trend (Task 6).
- `src/components/Reminders.tsx` — restyle banner + add dashboard "Reminders" surface logic (Task 7).
- `src/i18n/translations.ts` — Arabic entries for every new string (Task 11).
- `src/pages/Settings.tsx` — theme control → `useTheme()` (Task 10).

**Created:**
- `src/components/primitives.tsx` — `Sparkline`, `StatDelta`, `Section` (kept in `ui.tsx`'s module if simpler, but a separate file is cleaner; import from `./ui` or `./primitives` consistently).
- `src/components/CommandPalette.tsx` — ⌘K palette (fuzzy filter of 8 views + quick-add + vehicle list).

**Untouched (invariant):** `src/context/data.tsx`, `src/lib/calc.ts`, `src/lib/format.ts`, `src/lib/query.ts`, `src/context/auth.tsx`, `src/lib/supabase.ts`, `src/lib/types.ts`, `src/context/theme.tsx`, `public/.htaccess`, `package.json` deps (fonts added as devDependencies only).

**Interfaces shared across tasks:**

```ts
// Task 1 → all: token classes available as Tailwind utilities:
//   bg-bg, bg-surface, bg-surface-2, border-hair, text-text, text-muted,
//   text-faint, bg-accent, text-accent, bg-accent-soft, text-pos, text-neg, text-warn
//   font classes: font-display (Space Grotesk), font-body (Inter), font-mono
//   animate-* : animate-fade-in, animate-slide-up, animate-scale-in, animate-chart-draw,
//   animate-bar-grow, animate-toast-in, animate-shimmer, animate-pulse-soft

// Task 2 → Tasks 3-10: new primitives from `./components/ui` (or `./components/primitives`):
export function Sparkline({ values, width?, height?, color?, strokeDashAnim? }: {
  values: number[]; width?: number; height?: number; color?: string; strokeDashAnim?: boolean
}): JSX.Element   // inline SVG polyline; flat/empty (values.length < 2) renders a quiet baseline, no NaN

export function StatDelta({ value, invert?, unit?, children? }: {
  value: number | null; invert?: boolean; unit?: string; children?: React.ReactNode
}): JSX.Element   // ▲/▼ + color via text-pos/text-neg; value === null → renders '—'

export function Section({ title, defaultOpen?, children }: {
  title: string; defaultOpen?: boolean; children: React.ReactNode
}): JSX.Element   // hairline-divided card group (Settings)

// Task 8: CommandPalette
export function CommandPalette({ open, onClose, onNavigate, onQuickAdd, onVehicle, vehicles }: {
  open: boolean; onClose(): void; onNavigate(path: string): void;
  onQuickAdd(kind: 'fuel'|'maintenance'|'expense'|'income'): void;
  onVehicle(v: Vehicle): void; vehicles: Vehicle[]
}): JSX.Element
```

---

## Task 1: Design Token Foundation

**Files:**
- Modify: `src/index.css`
- Modify: `tailwind.config.js`
- Create: `package.json` deps — add `@fontsource/space-grotesk` + `@fontsource/inter` (devDependencies), import in `src/main.tsx` or `index.css`.

**Interfaces:**
- Produces: the Tailwind color/font/animation utilities listed in the shared block above. Everything later consumes these; do not hardcode hex in components from now on.

- [ ] **Step 1: Add `:root` (dark) + light token vars in `src/index.css`** using the spec §5.1 table exactly (`--bg #0b0d11 / #f6f7f9`; `--surface #0e1015 / #ffffff`; `--surface-2 #12151b / #f2f3f6`; `--hair #1e232b / #e6e8ee`; `--text #e7eaf0 / #161a20`; `--muted #8a92a3 / #5c6472`; `--faint #565e6f / #9aa2b1`; `--accent #4f8df7 / #2f6fe6`; `--pos #3ecf8f / #17a566`; `--neg #ff7a6b / #e2503f`; `--warn #f5b84e / #c98a1a`; plus the state-pill bg/text pairs for overdue/due/ok). Keep the existing `@media print` block intact; ensure the print override forces `--bg:#fff; --text:#000` so print is white in dark mode.
- [ ] **Step 2: Map tokens into `tailwind.config.js` `theme.extend.colors`** (`bg`, `surface`, `surface2`, `hair`, `ink`, `muted`, `faint`, `accent`, `accentSoft`, `pos`, `neg`, `warn`) each → `var(--token)`. Set `theme.extend.fontFamily` = `{ display: ['Space Grotesk', …], body: ['Inter', …], mono: […monospace] }`.
- [ ] **Step 3: Retune motion to spec §5.4 in `tailwind.config.js`** — `slide-up` 4px/200ms ease-out; `chart-draw`/`bar-grow` single forward 500ms ease-out; `scale-in` spring from 0.96 (200ms); `toast-in` spring overshoot (150ms); add a staggered `fade-in` usable at 0/40/80/120ms via per-element `animationDelay` (keep keyframe name). Add a global `@media (prefers-reduced-motion: reduce)` block in `index.css` that sets `* { animation-duration: 0ms !important; transition-duration: 0ms !important; }`.
- [ ] **Step 4: Add fonts** — `npm i -D @fontsource/space-grotesk @fontsource/inter` and import the needed weights (`400/500/700` Space Grotesk, `400/500/600` Inter) in `src/main.tsx` (or `index.css` `@import`). Confirm no web-font flash: apply `font-body` to `body`, `tabular-nums` on numeric KPIs.
- [ ] **Step 5: Verify** — Run `npx tsc --noEmit` and `npm run build` (both clean). Then screenshot the app in **dark** and **light** (toggle `carlog.theme`), confirm the token classes render the intended palette and the reduced-motion gate + print-white still work.

## Task 2: Component Kit — Retokenize + New Primitives

**Files:**
- Modify: `src/components/ui.tsx` (retokenize; API/variants unchanged)
- Create: `src/components/primitives.tsx` (`Sparkline`, `StatDelta`, `Section`) — re-export through `ui.tsx` so importers keep `./components/ui`.

**Interfaces:**
- Consumes: Task 1 token utilities.
- Produces: the exact signatures in the shared block (`Sparkline`, `StatDelta`, `Section`). Existing exports (`Button, Card, CardHeader, Input, Textarea, Select, Field, Toggle, Switch, Tabs, Badge, EmptyState, Modal, ConfirmDialog, ToastProvider/useToast, Kpi, PageHeader, ExportButtons, LoadingBlock`) keep their names and props.

- [ ] **Step 1: Retokenize `ui.tsx`** — replace scattered `zinc-*/indigo-*/emerald-*/rose-*` literals with `bg-surface`, `border-hair`, `text-muted`, `bg-accent`, `text-neg`, `text-pos` etc. `Card` = hairline border + `--surface`, no soft shadow, optional `inset` (`--surface-2`). `Button.primary` = `bg-accent`, focus ring `ring-accent/40`, `danger` = `bg-neg`. `Badge` tones → the state pills from spec §5.1. `Kpi` gains an optional `sparkline` slot.
- [ ] **Step 2: Add micro-interactions** per spec §5.4 — `Button` gets `active:scale-[0.98]` 100ms; `Modal` backdrop fade 150ms + card `scale-in` spring from 0.96 (200ms); toast slides in with spring, exits quick fade+slide; optimistic row insert flash `bg-accent-soft` fading over 600ms (expose a `flashKey`/`justAdded` prop on `Card` or a `RowFlash` helper).
- [ ] **Step 3: Implement `Sparkline`, `StatDelta`, `Section` in `primitives.tsx`** to the shared signatures. `Sparkline`: inline SVG polyline; `values.length < 2` → quiet baseline (no NaN); optional `strokeDashAnim` runs `stroke-dasharray`/`stroke-dashoffset` once (gated by reduced-motion). `StatDelta`: `value === null` → `—`; color `text-pos`/`text-neg` (flip with `invert`).
- [ ] **Step 4: Verify** — `npx tsc --noEmit` + `npm run build` clean. Render a scratch page (or use existing pages that use `ui.tsx`) and screenshot a `Card`, `Button`, `Badge` pill, and a `Sparkline` fed 0, 1, and 3 values — the last two must not break. Confirm reduced-motion disables the sparkline dash animation.

## Task 3: Layout Shell — 56px Rail, Header, Mobile Bar

**Files:**
- Modify: `src/components/layout.tsx`

**Interfaces:**
- Consumes: Task 1/2 tokens + `useData()`, `useTheme()`, `useI18n()`.
- Produces: a consistent shell wrapping all 8 routes: 56px icon rail (icons 1:1 with current NAV), slim per-page header (title + ⌘K trigger + vehicle chip), and on mobile a top bar + bottom tab bar (4 primary + "More").

- [ ] **Step 1: Build the desktop rail** — 56px wide, `bg-surface`, hairline divider, icon-only with tooltip (`title`/`aria-label`). One radial glow behind the active item only. Rail icons mirror the existing 8-NAV set exactly.
- [ ] **Step 2: Build the slim header** — page title, a ⌘K button (opens Task 8 palette; wire the trigger now, the palette lands in Task 8), and a current-vehicle chip (from `useData`). Use `start`/`end` logical spacing throughout so RTL flips cleanly.
- [ ] **Step 3: Build the mobile shell** — top bar (title + vehicle chip + ⌘K) + bottom tab bar (4 primary: Dashboard, Fuel, Maintenance, More; "More" opens a sheet with the remaining 4 routes).
- [ ] **Step 4: Keep 8 routes + catch-all** — `App.tsx` routing unchanged; only the shell changes. Confirm `/` and `*` still land on dashboard.
- [ ] **Step 5: Verify** — `npx tsc --noEmit` + `npm run build`. Screenshot at 1440px (desktop rail) and 390px (mobile bar). **RTL check:** set Arabic, confirm rail/header mirror and no overflow (Review Focus #3).

## Task 4: Page Restyle Pass + Auth

**Files:**
- Modify: `src/pages/Vehicles.tsx`, `src/pages/Fuel.tsx`, `src/pages/Maintenance.tsx`, `src/pages/Expenses.tsx`, `src/pages/Income.tsx`, `src/pages/Auth.tsx`, `src/components/AddVehicleModal.tsx`, `src/index.css` (`.field`/`.card` retokenize)

**Interfaces:**
- Consumes: Task 1/2/3 (tokens, kit, shell). Data flows unchanged.
- Produces: all list/record pages visually on the new system; `Auth` = rail-less centered card on `--bg` with one glow.

- [ ] **Step 1: Retokenize `.field`/`.card` in `index.css`** to `--surface`/`--hair`/`--text`/`--accent`.
- [ ] **Step 2: Restyle each data page** (Fuel, Maintenance, Expenses, Income, Vehicles) to the shell + `Card`/`Badge`/`EmptyState` from Task 2. Forms keep `Field` error display. No logic changes.
- [ ] **Step 3: Restyle `Auth.tsx`** — centered card on `--bg`, single radial glow, no rail. Login/registration behavior unchanged.
- [ ] **Step 4: Verify** — `npx tsc --noEmit` + `npm run build`. Screenshot one data page (Fuel) in light and dark; confirm no leftover `indigo`/`zinc` literals, and the print block still forces white.

## Task 5: Dashboard Analytics (Absorption)

**Files:**
- Modify: `src/pages/Dashboard.tsx`

**Interfaces:**
- Consumes:
  - `computeAggregates(fuel, maintenance, expenses: {date:string;amount:number}[], income, period: PeriodKey): PeriodAggregates` — `PeriodAggregates { distanceKm; totalFuel; totalMaintenance; totalManualExpenses; totalExpenses; totalIncome; netProfit; profitMargin; costPerKm; incomePerKm; avgFuelLpm; fuelRecords }`
  - `distanceDriven(fuel, from): number`, `avgFuelConsumptionLpm(fuel, from): number|null`
  - `periodStartIso(period: PeriodKey, today?): string`
  - `formatCurrency(n, currency, opts?)`, `displayDistance(km, unit)`, `unitLabel(unit)`, `StatDelta`, `Sparkline`
- Produces: the signature dashboard (below). Nothing is deleted — the current 8 KPIs are **absorbed** into 4 KPIs + two panels; P&L figures move to a cashflow panel; cost/km + L/100km move to an efficiency panel; "how calculated?" footnotes are kept.

- [ ] **Step 1: KPI row (4 KPIs)** — distance driven (period), net profit, cost/km, avg fuel L/100km. Compute via `computeAggregates` + `avgFuelConsumptionLpm` + `distanceDriven` (all from `periodStartIso(period)`). Each KPI: `Kpi` with `tabular-nums` value, 400ms count-up/crossfade on load or period change, a `Sparkline`, and a `StatDelta` vs the prior period — **for `'all'`, render delta `—`** (Review Focus #2).
- [ ] **Step 2: Signature cashflow/efficiency panel** — ONE bold element: a Recharts area/line for cashflow (income vs expenses over the period) with a 500ms forward draw (`animate-chart-draw`/`bar-grow`). This is the single "boldness" spend; keep everything around it quiet.
- [ ] **Step 3: Absorb old KPIs + footnotes** — move P&L numbers into the cashflow panel; cost/km + L/100km into the efficiency panel; keep the "how calculated?" footnotes (i18n'd).
- [ ] **Step 4: Service-status list** — from `scheduleStatus(...)` per vehicle schedule, render pills (ok/due/overdue) from spec §5.1. Each row: label, `dueLabel`, remaining km/days, and a jump link to Maintenance.
- [ ] **Step 5: Empty/CTA state** — if `fuelRecords === 0` (or a fresh account), show a quiet empty state with a "log a fuel entry" CTA, not `NaN`/a broken chart (Review Focus #1). Guard the Recharts panel: render the empty state instead when there is no in-period data.
- [ ] **Step 6: Verify** — `npx tsc --noEmit` + `npm run build`. Screenshot the dashboard with real data, with `'all'` selected (deltas `—`), and on a fresh account (empty state). Confirm no console errors from Recharts on empty series.

## Task 6: Reports — Restyle + Donut + Consumption Trend

**Files:**
- Modify: `src/pages/Reports.tsx`

**Interfaces:**
- Consumes: the existing period selector (`'1m'|'3m'|'6m'|'1y'|'all'`, default `3m` — keep it, restyle-only), `computeAggregates`, Recharts, Task 2 kit.
- Produces: restyled Reports + a cost-breakdown donut + a consumption-trend chart. No new data requirements.

- [ ] **Step 1: Restyle the existing Reports** onto the token system (cards, period selector, `Kpi`), keeping every existing chart/figure.
- [ ] **Step 2: Cost-breakdown donut** — a Recharts `Pie` (donut) splitting total cost into fuel / maintenance / manual expenses for the selected period (sums from `PeriodAggregates`).
- [ ] **Step 3: Consumption trend** — a line of L/100km across records in the period (use `recordConsumptionLpm` / `avgFuelConsumptionLpm`), 500ms draw, gated by reduced-motion.
- [ ] **Step 4: Verify** — `npx tsc --noEmit` + `npm run build`. Screenshot Reports in dark; confirm donut + trend render with data and a clean empty state without. **Print check:** print preview under dark mode must be white (Review Focus #5).

## Task 7: Notifications — Reminders Surface + Banner + Native

**Files:**
- Modify: `src/components/Reminders.tsx`
- Modify: `src/pages/Dashboard.tsx` (add a "Reminders" card)

**Interfaces:**
- Consumes: the same `scheduleStatus` + approaching/overdue computation the existing banner uses (no DB write).
- Produces: a Dashboard "Reminders" card listing approaching/overdue items with a jump-to-maintenance link, plus local-only snooze/acknowledge (in-memory or `carlog.*` localStorage, **no DB write**), a restyled global banner, and a native `Notification` opt-in.

- [ ] **Step 1: Dashboard Reminders card** — list approaching/overdue service + reminder items, each with a jump link to Maintenance and a local-only snooze/acknowledge control (no DB writes).
- [ ] **Step 2: Restyle the `Reminders.tsx` banner** onto tokens; keep the exact items/trigger logic.
- [ ] **Step 3: Native `Notification`** — add a permission-request toggle; fire a native notification for overdue items when the tab is not focused. Gracefully no-op where unsupported.
- [ ] **Step 4: Verify** — `npx tsc --noEmit` + `npm run build`. Screenshot the Reminders card with an overdue item present; confirm snooze/acknowledge is local-only (check `localStorage` for new keys, confirm no Supabase write in the call stack).

## Task 8: ⌘K Command Palette

**Files:**
- Create: `src/components/CommandPalette.tsx`
- Modify: `src/components/layout.tsx` (wire the header ⌘K trigger to open/close it; `Ctrl/Cmd+K` listener; `Esc` closes)
- Modify: the per-page add-modals as needed to expose a reusable "quick-add" entry point (reuse existing modals, do not fork them).

**Interfaces:**
- Consumes: Task 2 `Modal`-style spring open/close; `useData` for `vehicles`; the 8 routes; the existing per-page add modals.
- Produces: `CommandPalette` to the shared signature — fuzzy-filter 8 views + quick-add (fuel/maintenance/expense/income, reusing per-page modals) + vehicle list. **Nav/accelerator only.** Motion: backdrop fade 100ms + card drop-and-scale (`translate-y-[-8px]→0`, `scale-[0.98]→1.0`, 150ms), spring-eased, reduced-motion gated.

- [ ] **Step 1: Implement `CommandPalette`** per the shared signature. Fuzzy match over the 8 view labels + quick-add verbs + `vehicles` names. Keyboard-first (arrows + Enter, Esc to close); a search box.
- [ ] **Step 2: Wire the trigger** — header ⌘K button + global `Ctrl/Cmd+K` keydown + `Esc`. Selecting a view navigates; selecting quick-add opens the corresponding per-page modal; selecting a vehicle focuses/opens it.
- [ ] **Step 3: Verify** — `npx tsc --noEmit` + `npm run build`. Manually: open via Ctrl/Cmd+K, filter, navigate to a view, run a quick-add, pick a vehicle, Esc closes. Confirm the open animation is spring + reduced-motion collapses it.

## Task 9: QoL — Empty States + Inline Validation + Exports

**Files:**
- Modify: each data page (`Fuel`, `Maintenance`, `Expenses`, `Income`, `Vehicles`) + the add/edit forms; keep `ExportButtons`/Export All.

**Interfaces:**
- Consumes: Task 2 `EmptyState` + `Field` (with its error display).
- Produces: consistent empty/CTA states on every list; inline validation on add/edit forms (reusing `Field`'s error slot); exports preserved.

- [ ] **Step 1: Empty states** — every list that can be empty shows `EmptyState` with a CTA (Review Focus #1). No bare blank tables.
- [ ] **Step 2: Inline validation** — add/edit forms validate on change/blur and surface messages through `Field`'s error slot; block save with a clear reason. Reuse `Field`, don't build a new validator.
- [ ] **Step 3: Exports** — confirm `ExportButtons`/Export All still work on the new shell; restyle only.
- [ ] **Step 4: Verify** — `npx tsc --noEmit` + `npm run build`. Screenshot an empty list and a form with an invalid field; confirm the CTA and the inline error render.

## Task 10: Settings — ThemeControl via `useTheme()`

**Files:**
- Modify: `src/pages/Settings.tsx` (the bypass at `Settings.tsx:91-95` → `useTheme()`)

**Interfaces:**
- Consumes: `useTheme(): { theme: 'light'|'dark'; toggle(): void; setTheme(t: 'light'|'dark'): void }` from `src/context/theme.tsx` (already implements system-follow on load + `carlog.theme` persistence).
- Produces: the Settings theme control driving the context, so it can't desync from `theme.tsx`.

- [ ] **Step 1: Replace the bypass** — remove the direct `document.documentElement.classList.toggle('dark')` + `localStorage.setItem('carlog.theme', …)` block; call `setTheme`/`toggle` from `useTheme()` instead. Restyle the Settings page onto `Section` (hairline-divided groups) from Task 2.
- [ ] **Step 2: Verify** — `npx tsc --noEmit` + `npm run build`. Toggle theme from Settings, reload the app, confirm the persisted choice is honored and a fresh visit follows the system setting.

## Task 11: i18n — Arabic Entries for Every New String

**Files:**
- Modify: `src/i18n/translations.ts`

**Interfaces:**
- Consumes: every new user-facing string introduced in Tasks 1–10 (KPI labels, panel titles, footnotes, empty-state copy, Reminders labels, ⌘K verbs, validation messages, Section titles).
- Produces: Arabic entries for all of them; unknown keys fall back to the English key (existing behavior), so no missing-key crashes.

- [ ] **Step 1: Sweep for new `t(key)` calls** — grep the modified files for `t(` and any new literal user-facing strings; list the keys.
- [ ] **Step 2: Add Arabic entries** to the `ar` map in `src/i18n/translations.ts` for each key (key = the English source string).
- [ ] **Step 3: Verify** — `npx tsc --noEmit` + `npm run build`. Switch to Arabic and screenshot the dashboard + Reports + the ⌘K palette; confirm no English-only strings leaked and RTL holds (Review Focus #3).

---

## Self-Review

Run after writing; fix inline. Checklist:
1. **Spec coverage** — every spec section (tokens §5.1, type §5.2, layout §5.3, motion §5.4, kit §6, features §7.1–7.4, theme fix §8) maps to a task. (Analytics §7.1 → T5; notifications §7.2 → T7; ⌘K §7.3 → T8; QoL §7.4 + §8 → T9/T10.)
2. **Step scan** — each step is one action with a checkable result; no "handle edge cases"/TBD lines.
3. **Type consistency** — `Sparkline`/`StatDelta`/`Section`/`CommandPalette` signatures are identical wherever referenced; `computeAggregates`/`scheduleStatus`/`useTheme` names match the real files.
4. **Review Focus** — the five failure modes are each pinned to an owning task's verification step.
5. **Proportion** — plan length is comparable to the spec (not a code transcript); bodies are signatures + one-line approach, not full implementations.

**Execution note:** this project is **not a git repo**, so there are no commit steps. Verification per task is `npx tsc --noEmit` + `npm run build` + the targeted screenshot. Recommend the **Native** execution method (implement task-by-task in this session, then one fresh whole-branch reviewer), because the tasks are tightly coupled through the shared token system and each step must keep the app buildable.
