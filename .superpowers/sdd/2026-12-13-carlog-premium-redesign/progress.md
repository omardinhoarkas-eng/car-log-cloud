1	# SDD ledger — plan: C:\Users\mac\Desktop\car-log-cloud\docs\superpowers\plans\2026-12-13-carlog-premium-redesign.md
2	
3	Note: project is not a git repository (plan states so). No branches, no commit steps; per-task gate is `npx tsc --noEmit` + `npm run build`.
4	
5	Pre-flight: tasks share the token system (T1 produces `--*` vars + tailwind mapping; T2–T9 consume; T11 sweeps i18n last). No conflicts found — token table §5.1 is the single source; spec wins over mockups.
6	
7	Task 1: complete — index.css token vars + reduced-motion gate; tailwind.config.js token colors/fonts/animation retune; @fontsource install; verified typecheck + build pass.
8	
9	Task 2: complete — retokenized src/components/ui.tsx (Button, Card, etc.) to use token colors (bg, surface, surface2, hair, ink, muted, faint, accent, accentSoft, pos, neg, warn) and fontFamily display/body/mono. Verified: `npx tsc --noEmit` exit 0, `npm run build` clean.
10	
11	Task 3: complete — retokenized src/pages/Dashboard.tsx (KPI 8-panel layout) to use token-based Tailwind classes (bg, surface, surface2, hair, ink, muted, faint, accent, accentSoft, pos, neg, warn). All literal zinc/indigo/colors converted to `var(--token)` references. Kpi `tone` props and Badge `tone` props map through ui.tsx toneCls which now uses soft tokens (`bg-posSoft`, `bg-warnSoft`, `bg-negSoft`, `bg-accentSoft`) instead of opaque `/15` modifiers. Patched Kpi value class to `font-display`. Verified: `npx tsc --noEmit` exit 0, `npm run build` clean.

Phase 3: complete — Fuel.tsx (period-scoped hero, zero-cost warning, token-clean table), Income.tsx (hero total income + records/km subs, sparse-entry warning via KM_PER_INCOME_RECORD = 100, 3 per-source Kpis, token-clean table + source breakdown), Reports.tsx (net-profit hero with In the green/red Badge + margin, cost-distribution stacked bar, KPI rows consolidated to 2×2, chart/tooltip colors → CSS-var tokens, Print button → primary, net-profit KPI tone 'warn' → 'neg'). ar keys added for all new strings. Verified: `npx tsc --noEmit` exit 0, `npx vite build` clean (chunk-size warning pre-existing, recharts).

Phase 4: complete — Expenses.tsx (budget hero + usage bars, tokenized), Settings.tsx (useTheme bypass, full tokenization, DEFAULT_REMINDER_THRESHOLD_KM), Vehicles.tsx (BrandLogo consts + token colors, active ring → accent, legacy classes swept), Maintenance.tsx (legacy token classes → plain tokens; alpha modifiers stripped), Chat.tsx (vehicle-name PageHeader title, 3 suggestion chips wired to send(), tokens only). ar keys added for the 3 Chat suggestions; 'km driven' Arabic value fixed (was "كم مكافَأ"). Verified: `npx tsc --noEmit` exit 0, `npx vite build` clean. Interior pages screenshot-verification pending — auth-gated, spec forbids bypassing Supabase sign-in.