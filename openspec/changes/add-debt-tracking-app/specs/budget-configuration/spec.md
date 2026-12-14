# Spec Delta

## Purpose

Lets the owner describe their monthly money picture — income, bills, expenses, debts, the monthly debt target, and payoff order — and see how much free money is left.

## ADDED Requirements

### Requirement: Income sources
The system SHALL allow the owner to add, edit, and delete income sources, each with a name (1–100 characters) and a monthly amount ≥ 0 with at most 2 decimals; total income is their sum.

#### Scenario: Salary added
- **WHEN** the owner adds income "Salary" of 3,000.00
- **THEN** it is listed and total monthly income becomes 3,000.00

#### Scenario: Negative amount rejected
- **WHEN** the owner enters an income amount of -100
- **THEN** it is not saved and a validation error is shown

### Requirement: User-defined categories
The system SHALL allow the owner to add, rename, edit, reorder, and delete spending categories, each with a name (1–100 characters), a group of either Bills or Expenses, and a monthly amount ≥ 0 with at most 2 decimals.

#### Scenario: Category added
- **WHEN** the owner adds category "Rent" in group Bills with amount 700.00
- **THEN** it appears under Bills and the Bills total increases by 700.00

#### Scenario: Category moved between groups
- **WHEN** the owner changes category "Phone" from Expenses to Bills
- **THEN** its amount moves from the Expenses total to the Bills total

#### Scenario: Category deleted
- **WHEN** the owner deletes a category and confirms
- **THEN** it is removed and the group total decreases by its amount

### Requirement: Debts
The system SHALL allow the owner to add, edit, and delete debts, each with a name (1–100 characters), balance at plan start > 0, annual interest rate from 0 to 100 percent (0 allowed, at most 2 decimals), and minimum monthly payment ≥ 0 with at most 2 decimals.

#### Scenario: Interest-free debt
- **WHEN** the owner adds debt "Phone installment" with balance 600.00, interest rate 0, minimum payment 50.00
- **THEN** it is saved and is projected without any interest

#### Scenario: Interest rate out of range
- **WHEN** the owner enters an interest rate of 120
- **THEN** the debt is not saved and a validation error is shown

#### Scenario: Debt deleted
- **WHEN** the owner deletes a debt and confirms
- **THEN** the debt and all its logged payments are removed

### Requirement: Payoff priority order
The system SHALL keep the debts in an owner-defined priority order, changeable by drag-and-drop or move up/down controls; a new debt is added at the bottom.

#### Scenario: Reordering debts
- **WHEN** the owner moves "Car loan" above "Credit card"
- **THEN** projections direct money above minimums to "Car loan" first

### Requirement: Minimum payment below interest warning
The system SHALL warn, without blocking save, when a debt's minimum payment is not more than one month of interest on its balance.

#### Scenario: Minimum too low
- **WHEN** the owner saves a debt with balance 10,000.00, rate 24, minimum 150.00
- **THEN** it is saved and a warning says the balance will not go down at the minimum payment alone

### Requirement: Monthly debt target
The system SHALL allow the owner to set a monthly target amount for debt payments with at most 2 decimals, and SHALL reject a target lower than the sum of the minimum payments of unpaid debts.

#### Scenario: Target set
- **GIVEN** unpaid debts with minimums 50.00 and 150.00
- **WHEN** the owner sets the target to 800.00
- **THEN** it is saved

#### Scenario: Target below minimums
- **GIVEN** unpaid debts with minimums 50.00 and 150.00
- **WHEN** the owner sets the target to 150.00
- **THEN** it is not saved and the message states the minimum allowed is 200.00

### Requirement: Paid-off money rule
The system SHALL store the owner's rule for money freed when a debt is paid off: roll into the next debt (default) or release as free money; the Progress page projection uses this rule.

#### Scenario: Rule changed
- **WHEN** the owner switches the rule to "release as free money"
- **THEN** the Progress page projection is recalculated with that rule

### Requirement: Plan start month
The system SHALL store a plan start month (default: the month of first setup); debt balances entered in setup are the balances at the start of that month.

#### Scenario: Plan start set
- **WHEN** the owner sets the plan start to 2027-01
- **THEN** the Progress page timeline starts at January 2027

### Requirement: Live free money
The setup page SHALL show, updating as values change, total income, Bills total, Expenses total, debt target, and free money = income − Bills − Expenses − target.

#### Scenario: Free money computed
- **GIVEN** income 3,000.00, Bills 1,000.00, Expenses 600.00, target 800.00
- **WHEN** the setup page is shown
- **THEN** free money is 600.00

#### Scenario: Overspent budget
- **GIVEN** income 2,000.00, Bills 1,000.00, Expenses 600.00, target 800.00
- **WHEN** the setup page is shown
- **THEN** free money is shown as -400.00 with a warning that the budget exceeds income
