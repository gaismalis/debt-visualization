# Proposal

## Why

I have a few debts I plan to pay off aggressively. I need one place that shows where my salary goes each month (bills, expenses, debt payments, money left over), how far I have actually got against my monthly target, and how the payoff timeline changes if I pay more or put in a one-off lump sum (for example, selling the car). The repository is empty; this change defines v1 of a personal web app for that.

## What Changes

- New personal web app (greenfield) for a single user, protected by a password.
- **Setup page**: configure monthly income sources, expense categories (user-defined, each tagged as *Bills* or *Expenses* with a monthly amount), debts (name, balance, interest rate, minimum payment), the monthly **target** amount put toward debts, and the debts' payoff **priority order**. Free money = income − bills − expenses − target, shown live.
- **Progress page (real projection)**: log the real payment made to each debt each month, plus one-off extra payments. Shows where I am this month versus the original target plan, and a chart from plan start to debt-free: past months from real payments, future months projected from today's real balances and the saved target.
- **Sandbox page (play around)**: starts from today's real state and lets me move a slider for the monthly debt payment, add one-off extra payments (month + amount), and toggle what happens to a paid-off debt's money: **roll into the next debt** or **release as free money**. Recomputes instantly and shows the debt-free date, total interest, and the difference versus the real projection. Sandbox changes never modify saved data.
- **Budget flow chart** (both pages): a stacked area chart with months on the x-axis and the full monthly income as total height, stacked into bands for Bills, Expenses, each debt, and Free money. As a debt is paid off its band ends and its share flows to the next debt or to free money.
- Payoff rules: each debt has its own interest rate (0% allowed) and minimum payment; every debt gets its minimum; the rest of the target goes to the highest-priority unpaid debt; monthly interest = balance × rate / 12.
- Recorded assumptions for v1: one currency (EUR); income and category amounts are constant month to month; a one-off extra payment goes to the highest-priority unpaid debt; if the budget is overspent, free money is shown as negative with a warning.

## Capabilities

### New Capabilities

- `access-control`: Single-user password sign-in that protects all pages and data.
- `budget-configuration`: Income sources, user-defined Bills/Expenses categories, debts, monthly target, priority order, and the live free-money figure.
- `payoff-simulation`: Month-by-month calculation of interest, minimums, priority-ordered payments, extra lump sums, and the rollover vs free-money rule.
- `progress-tracking`: Logging actual monthly payments and extra payments per debt, real balances, and the real projection compared with the original target plan.
- `payoff-sandbox`: The play-around page with payment slider, extra payments, rollover toggle, and result summary, never saved.
- `budget-flow-chart`: The stacked area chart of income split into Bills, Expenses, each debt, and Free money over time.

### Modified Capabilities

None (no existing specs).

## Impact

- New codebase: web UI, server, and a small database for one user.
- Stores personal financial data, so the app must require the password on every page and request and must not be exposed without HTTPS.
- Out of scope for v1: multiple user accounts, bank syncing, CSV import, multiple currencies, income or expenses that change over time, notifications.
