# Spec Delta

## Purpose

Defines one consistent month-by-month calculation of interest, payments, balances, and free money, used by both the Progress page projection and the Sandbox.

## ADDED Requirements

### Requirement: Monthly interest
For each month and each unpaid debt, the simulation SHALL add interest of balance × annual rate / 12 / 100, rounded half-up to the cent, before that month's payments; a 0% debt accrues no interest.

#### Scenario: Interest on a 12% debt
- **GIVEN** a debt with balance 1,000.00, rate 12, minimum 100.00, and a target of 100.00
- **WHEN** month 1 is simulated
- **THEN** interest is 10.00, payment is 100.00, and the ending balance is 910.00

#### Scenario: Interest-free debt
- **GIVEN** a debt with balance 600.00, rate 0, minimum 50.00, and a target of 50.00
- **WHEN** month 1 is simulated
- **THEN** interest is 0.00 and the ending balance is 550.00

### Requirement: Minimums first, remainder by priority
Each month the simulation SHALL pay every unpaid debt its minimum (capped at its balance), then direct the rest of that month's debt budget to unpaid debts in priority order, moving to the next debt when one reaches 0 within the same month.

#### Scenario: Extra goes to top priority
- **GIVEN** debts A (priority 1, balance 2,000.00, min 50.00) and B (priority 2, balance 5,000.00, min 100.00), rate 0, target 500.00
- **WHEN** month 1 is simulated
- **THEN** A receives 400.00 and B receives 100.00

#### Scenario: Same-month spill
- **GIVEN** the top-priority debt needs only 30.00 more after its minimum but 350.00 is directed to it
- **WHEN** that month is simulated
- **THEN** 30.00 pays it off and 320.00 goes to the next debt in priority order that month

### Requirement: Roll-into-next-debt rule
When the paid-off money rule is "roll into the next debt", the monthly debt budget SHALL stay equal to the target until all debts are paid; after that the whole target becomes free money.

#### Scenario: Freed money rolls over
- **GIVEN** rule "roll into next debt", target 500.00, and debt A is paid off in month 4
- **WHEN** month 5 is simulated
- **THEN** the full 500.00 goes to the remaining debts

### Requirement: Release-as-free-money rule
When the rule is "release as free money", each debt's monthly payment in month 1 SHALL become its fixed allotment; when a debt is paid off, its allotment (and any leftover in its payoff month) SHALL become free money and the other debts keep their allotments.

#### Scenario: Freed money released
- **GIVEN** rule "release as free money", debt A with allotment 400.00 and debt B with allotment 100.00, and A is paid off in month 4
- **WHEN** month 5 is simulated
- **THEN** B receives 100.00 and free money increases by 400.00 compared with month 1

### Requirement: One-off extra payments
The simulation SHALL apply each one-off extra payment (month and amount > 0) in its month after regular payments, to unpaid debts in priority order with same-month spill; any amount beyond all remaining balances is reported as unused.

#### Scenario: Car sale lump sum
- **GIVEN** an extra payment of 10,000.00 in month 3 and a top-priority debt with balance 6,000.00 after regular month-3 payments
- **WHEN** month 3 is simulated
- **THEN** 6,000.00 pays that debt off and 4,000.00 goes to the next debt

### Requirement: Monthly free money
For every month the simulation SHALL report free money = total income − Bills − Expenses − debt payments made from the monthly budget; one-off extra payments do not reduce free money.

#### Scenario: Free money after all debts paid
- **GIVEN** income 3,000.00, Bills 1,000.00, Expenses 600.00, target 800.00, and all debts paid off
- **WHEN** the next month is simulated
- **THEN** free money is 1,400.00

### Requirement: Simulation results
The simulation SHALL return, per month, each debt's interest, payment, and ending balance plus free money, and overall the debt-free month, months to debt-free, total interest, total paid, and each debt's payoff month.

#### Scenario: Results available
- **WHEN** a simulation completes
- **THEN** all listed per-month and overall values are present and each debt's balance never goes below 0

### Requirement: Never-ending projection
The simulation SHALL stop after 600 months and report that the debts are not paid off with the current budget, naming debts whose payments do not cover their interest.

#### Scenario: Payment never covers interest
- **GIVEN** a single debt with balance 10,000.00, rate 24, minimum 150.00, and a target of 150.00
- **WHEN** the simulation runs
- **THEN** it reports the debt will not be paid off and names that debt
