# Spec Delta

## Purpose

Records what was really paid toward each debt and shows real progress: where things stand this month, how that compares with the original target plan, and the projection from the real balances to debt-free.

## ADDED Requirements

### Requirement: Log a payment
The system SHALL allow the owner to log a payment for a debt with a month (from plan start up to the current month), an amount > 0 with at most 2 decimals, a type of Regular or Extra, and an optional note up to 200 characters.

#### Scenario: Regular payment logged
- **WHEN** the owner logs a Regular payment of 400.00 to "Credit card" for the current month
- **THEN** it is saved and the debt's real balance for this month decreases by 400.00

#### Scenario: Future month rejected
- **WHEN** the owner logs a payment for next month
- **THEN** it is not saved and a validation error is shown

#### Scenario: Extra payment logged
- **WHEN** the owner logs an Extra payment of 10,000.00 with note "Sold car"
- **THEN** it is saved and shown as a one-off payment, separate from regular monthly payments

### Requirement: Edit and delete logged payments
The system SHALL allow the owner to edit or delete any logged payment, with confirmation for delete, and SHALL recalculate real balances and projections afterwards.

#### Scenario: Payment deleted
- **WHEN** the owner deletes a 400.00 payment and confirms
- **THEN** the debt's real balance from that month onward is 400.00 higher plus the interest that amount now accrues

### Requirement: Real balances
The system SHALL compute each debt's real balance month by month from plan start: previous balance + that month's interest (same rule as the payoff simulation) − payments logged for that month.

#### Scenario: Month without payments
- **GIVEN** a past month with no payment logged for a 12% debt with balance 1,000.00
- **WHEN** real balances are computed
- **THEN** the balance after that month is 1,010.00 and the month is flagged as missed for that debt

### Requirement: Balance correction
The system SHALL allow the owner to enter a debt's actual balance for a month (for example, from a bank statement), which replaces the computed real balance for that month and is the starting point for later months.

#### Scenario: Bank balance differs
- **GIVEN** a computed real balance of 4,520.00 for this month
- **WHEN** the owner enters an actual balance of 4,498.37
- **THEN** 4,498.37 is used for this month and all later calculations

### Requirement: Overpayment prevented
The system SHALL reject a payment larger than the debt's real balance for that month and state the maximum allowed amount.

#### Scenario: Payment exceeds balance
- **GIVEN** a debt with a real balance of 150.00 this month
- **WHEN** the owner logs a payment of 200.00
- **THEN** it is not saved and the message states the maximum is 150.00

### Requirement: Paid-off debts
The system SHALL mark a debt paid off when its real balance reaches 0 and exclude it from later minimums and projections.

#### Scenario: Debt reaches zero
- **WHEN** a logged payment brings a debt's real balance to 0
- **THEN** the debt is shown as paid off with the month it was paid off

### Requirement: Original target plan
The system SHALL compute an original plan by running the payoff simulation from plan start with the starting balances, the saved target, and the saved paid-off money rule, without extra payments.

#### Scenario: Original plan available
- **WHEN** the Progress page is shown
- **THEN** the original plan's balance for each month is available for comparison

### Requirement: This month status
The Progress page SHALL show for the current month: the target, the amount logged so far, the amount still to pay to reach the target, total real debt remaining, and how far ahead or behind the original plan total debt is.

#### Scenario: Ahead of plan
- **GIVEN** the original plan expects 8,000.00 total debt at the end of this month and the real total is 7,200.00
- **WHEN** the Progress page is shown
- **THEN** it states the owner is 800.00 ahead of plan

### Requirement: Real projection
The Progress page SHALL show months up to the last month with a logged payment as actual, and SHALL project later months with the payoff simulation from the real balances, saved target, and saved rule, showing the projected debt-free month.

#### Scenario: Projection from real data
- **GIVEN** payments are logged through the current month
- **WHEN** the Progress page is shown
- **THEN** the chart shows actual months up to the current month and projected months after it, and states the projected debt-free month

### Requirement: Payment history
The system SHALL list logged payments newest first, filterable by debt, showing month, debt, type, amount, and note.

#### Scenario: Filter by debt
- **WHEN** the owner filters the history by "Car loan"
- **THEN** only payments for "Car loan" are listed
