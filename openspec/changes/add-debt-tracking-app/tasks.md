# Tasks

## 1. Project scaffolding

- [x] 1.1 Create Next.js (App Router, TypeScript, Tailwind) app with pnpm and verify `pnpm dev` serves a page on localhost:3000
- [x] 1.2 Add ESLint, Prettier, Vitest, and Playwright configs and verify `pnpm lint` and `pnpm test` pass on the empty project
- [x] 1.3 Add Drizzle + SQLite with the schema from design D4 and a migration, and verify `pnpm db:migrate` creates `data/app.db` with all tables
- [x] 1.4 Add shadcn/ui and a shared layout with nav (Progress, Sandbox, Setup) and verify all three routes render placeholders
- [x] 1.5 Add money/rate/month helpers (cents ↔ EUR display, % ↔ basis points, `addMonths`, `monthRange`, half-up rounding) with unit tests
- [x] 1.6 Write README "Getting started" (prereqs, `.env`, migrate, dev, test, backup `data/app.db`) and verify the steps work from a fresh clone

## 2. Access control

- [x] 2.1 Add `pnpm hash-password` script producing an argon2id hash for `APP_PASSWORD_HASH`, and verify the hash verifies the original password in a unit test
- [x] 2.2 Build sign-in page + action with DB sessions and HttpOnly cookie, and verify correct/wrong password scenarios with integration tests
- [x] 2.3 Add failed-attempt rate limiting (10 per 15 min) and verify the 11th attempt is rejected even with the correct password
- [x] 2.4 Add middleware redirect and `requireSession()` guard (401 for actions/routes) plus sign-out, and verify unauthenticated and signed-out requests are refused

## 3. Payoff simulation engine

- [x] 3.1 Implement `monthlyInterest` and the `simulate` loop with minimums and priority distribution, and verify the 12% month-1 (910.00), 0% (550.00), and "extra goes to top priority" scenarios
- [x] 3.2 Add same-month spill and the rollover rule, and verify the spill and "freed money rolls over" scenarios
- [x] 3.3 Add the release rule with fixed allotments, and verify the "freed money released" scenario
- [x] 3.4 Add one-off extra payments with spill and unused amount, and verify the car-sale scenario
- [x] 3.5 Add free money per month, result aggregation, and the 600-month cap with non-covering debts named, and verify the free-money and never-ending scenarios
- [x] 3.6 Add property tests (balances never negative; higher budget never pays off later; total paid = start balances + total interest) and verify they pass

## 4. Setup page (budget configuration)

- [x] 4.1 Build income sources CRUD with Zod validation and verify the salary and negative-amount scenarios
- [x] 4.2 Build categories CRUD with Bills/Expenses group, rename, reorder, and move between groups, and verify group totals update in component tests
- [x] 4.3 Build debts CRUD (rate 0–100 incl. 0, minimum ≥ 0) with delete cascade and low-minimum warning, and verify the interest-free, out-of-range, and warning scenarios
- [x] 4.4 Add priority ordering with drag-and-drop and up/down buttons, and verify order persists after reload
- [x] 4.5 Add target (≥ sum of unpaid minimums), paid-off rule, and plan start month settings, and verify the "target below minimums" message shows 200.00
- [x] 4.6 Add the live summary (income, Bills, Expenses, target, free money with overspent warning), and verify the 600.00 and -400.00 scenarios

## 5. Budget flow chart

- [x] 5.1 Implement `buildChartSeries` producing per-month band values in sketch order (Bills, Expenses, Free money, debts lowest→top priority), and verify the 3,000 three-debt scenario sums correctly
- [x] 5.2 Build the Recharts stacked area chart with smooth curves, legend, and non-color band distinction, and verify it renders from a fixture in a component test
- [x] 5.3 Add Overspent band below zero, actual vs projected styling with today marker, and one-off payment markers, and verify each with fixture snapshots
- [x] 5.4 Add hover/focus tooltip and table view toggle, and verify the table has one row per month and a column per band

## 6. Progress tracking page

- [x] 6.1 Implement `computeActual` (interest, logged payments, corrections, missed-month flags, paid-off month) and verify the missed-month (1,010.00) and correction scenarios
- [x] 6.2 Build payment logging form (month ≤ current, Regular/Extra, note) with overpayment check, and verify the future-month and overpayment (max 150.00) scenarios
- [x] 6.3 Build payment history with debt filter, edit, and delete with confirmation, and verify balances recalculate after delete
- [x] 6.4 Add balance-correction entry per debt/month and verify later months use the corrected balance
- [x] 6.5 Compute the original target plan and this-month status card (target, logged, remaining, total debt, ahead/behind), and verify the "800.00 ahead" scenario
- [x] 6.6 Wire the real projection into the chart (actual months then projected) with projected debt-free month, and verify with an integration test using seeded data

## 7. Sandbox page

- [x] 7.1 Build Sandbox initialised from real state, and verify an unchanged Sandbox matches the Progress projection's debt-free month and interest
- [x] 7.2 Add monthly payment slider + number field (range minimums → income − Bills − Expenses, step 10.00) with recompute under 200 ms, and verify range and "higher payment" scenarios
- [x] 7.3 Add one-off extra payments list (future month, amount, label) and paid-off rule toggle, and verify the car-sale marker and toggle scenarios
- [x] 7.4 Add comparison panel (months sooner/later, interest difference, per-debt payoff months) and verify the "5 months sooner / 640.00 less" formatting
- [x] 7.5 Persist sandbox inputs in localStorage with Reset, and verify Progress still uses saved target after sandbox changes

## 8. Integration checks

- [x] 8.1 Playwright E2E: sign in → set up income, categories, two debts, target → log a payment → Progress shows updated status and chart → Sandbox add 10,000 extra shows earlier debt-free date; verify it passes
- [x] 8.2 Run axe accessibility checks on Setup, Progress, and Sandbox and verify no serious violations
- [x] 8.3 Add Dockerfile with `data/` volume and migrations on start, and verify the container serves the app and keeps data across restarts
- [x] 8.4 Run `openspec validate add-debt-tracking-app --strict` and verify each spec scenario maps to at least one passing test

## Workflow follow-up

- Decide where the app runs and document deployment in the README.
- Archive the change after review with `openspec archive add-debt-tracking-app`.
