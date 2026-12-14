# Spec Delta

## Purpose

Gives the owner a safe place to try "what if" changes — a different monthly payment, one-off lump sums, a different paid-off money rule — and immediately see the effect on the payoff timeline without changing any saved data.

## ADDED Requirements

### Requirement: Starts from the real state
The Sandbox SHALL start from today's real debt balances, the saved income, Bills, Expenses, target, priority order, and paid-off money rule, projecting from the month after the last month with a logged payment.

#### Scenario: Sandbox opened
- **WHEN** the owner opens the Sandbox without changing anything
- **THEN** its debt-free month and total interest match the Progress page's real projection

### Requirement: Monthly payment slider
The Sandbox SHALL provide a slider and a number field for the monthly debt payment, ranging from the sum of unpaid debts' minimum payments to income − Bills − Expenses in steps of 10.00, and SHALL recompute the projection within 200 ms of a change.

#### Scenario: Higher payment
- **WHEN** the owner moves the slider from 800.00 to 1,200.00
- **THEN** the chart and results update and the debt-free month is not later than before

#### Scenario: Slider range
- **GIVEN** minimums totalling 200.00 and income − Bills − Expenses of 1,400.00
- **WHEN** the Sandbox is shown
- **THEN** the slider goes from 200.00 to 1,400.00

### Requirement: One-off extra payments
The Sandbox SHALL let the owner add, edit, and remove one-off extra payments, each with a future month, an amount > 0, and an optional label, and SHALL apply them per the payoff simulation rules.

#### Scenario: Car sale added
- **WHEN** the owner adds "Sold car", 10,000.00, in a month six months from now
- **THEN** the projection applies 10,000.00 to the top-priority debts in that month and the chart marks it with its label

### Requirement: Paid-off money toggle
The Sandbox SHALL let the owner switch between "roll into the next debt" and "release as free money" and recompute immediately.

#### Scenario: Toggle to free money
- **WHEN** the owner switches to "release as free money"
- **THEN** the chart shows free money growing each time a debt is paid off and the debt-free month is recalculated

### Requirement: Result comparison
The Sandbox SHALL show the debt-free month, months to debt-free, total interest, and each debt's payoff month, and the difference in months and interest versus the real projection.

#### Scenario: Comparison shown
- **WHEN** the sandbox scenario pays off 5 months earlier with 640.00 less interest than the real projection
- **THEN** it shows "5 months sooner" and "640.00 less interest"

### Requirement: Sandbox never saves
The Sandbox SHALL NOT change saved setup, logged payments, or the Progress page; a Reset button SHALL restore the starting values. Sandbox values MAY be kept in the browser between visits until reset.

#### Scenario: Leaving the sandbox
- **WHEN** the owner changes the slider in the Sandbox and then opens the Progress page
- **THEN** the Progress page still uses the saved target

#### Scenario: Reset
- **WHEN** the owner presses Reset
- **THEN** all sandbox inputs return to the saved values and extra payments are cleared
