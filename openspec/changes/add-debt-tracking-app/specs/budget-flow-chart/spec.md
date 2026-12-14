# Spec Delta

## Purpose

Visualizes over time how the monthly income is split between Bills, Expenses, each debt, and Free money, so the owner can see debts shrinking and money flowing to the next debt or into free money as each is paid off.

## ADDED Requirements

### Requirement: Stacked bands over time
The chart SHALL plot months on the horizontal axis and money on the vertical axis, stacking per month, from top to bottom: Bills, Expenses, Free money, then one band per debt with the top-priority debt at the bottom, so the full stack height equals total monthly income.

#### Scenario: Month with three debts
- **GIVEN** income 3,000.00, Bills 1,000.00, Expenses 600.00, and debt payments of 400.00 (priority 1), 250.00 (priority 2), and 150.00 (priority 3)
- **WHEN** that month is drawn
- **THEN** from top to bottom the bands are Bills 1,000, Expenses 600, Free money 600, priority 3 150, priority 2 250, priority 1 400, totalling 3,000

### Requirement: Paid-off debt band ends
A debt's band SHALL end in the month after it is paid off, and the freed height SHALL go to the next debt's band or to Free money according to the paid-off money rule in effect.

#### Scenario: Rollover visible
- **GIVEN** rule "roll into next debt" and debt 1 paid off in month 6
- **WHEN** month 7 is drawn
- **THEN** debt 1 has no band and the next debt's band is taller by debt 1's former payment

#### Scenario: Release visible
- **GIVEN** rule "release as free money" and debt 1 paid off in month 6
- **WHEN** month 7 is drawn
- **THEN** debt 1 has no band and the Free money band is taller by debt 1's former payment

### Requirement: Overspent months
When debt payments plus Bills and Expenses exceed income in a month, the chart SHALL show the negative free money as a distinct band below the zero line, labelled as overspent.

#### Scenario: Budget exceeds income
- **GIVEN** a month with free money of -400.00
- **WHEN** that month is drawn
- **THEN** a band of height 400 appears below zero labelled "Overspent"

### Requirement: Actual versus projected months
On the Progress page the chart SHALL visually separate actual months from projected months with a "today" marker and a lighter or hatched style for projected months.

#### Scenario: Progress page chart
- **WHEN** the Progress page chart is drawn
- **THEN** months up to the last logged month are solid, later months are lighter, and a "today" marker divides them

### Requirement: One-off payment markers
The chart SHALL mark each month that includes a one-off extra payment with a labelled marker showing its amount, without adding it to the income stack.

#### Scenario: Extra payment marker
- **WHEN** a month includes a 10,000.00 extra payment labelled "Sold car"
- **THEN** that month shows a marker reading "Sold car — 10,000.00" and the stack height stays equal to income

### Requirement: Hover details
Hovering or focusing a month SHALL show that month's amount for every band, each debt's remaining balance, and whether the month is actual or projected.

#### Scenario: Hover a month
- **WHEN** the owner hovers over March 2027
- **THEN** a tooltip lists Bills, Expenses, each debt payment and remaining balance, and Free money for March 2027

### Requirement: Readable and accessible
Bands SHALL be labelled directly or via a legend, SHALL be distinguishable without relying on color alone, and the chart SHALL offer a table view with the same monthly values; amounts SHALL be shown in EUR with two decimals.

#### Scenario: Table view
- **WHEN** the owner switches the chart to table view
- **THEN** a table shows one row per month with a column per band
