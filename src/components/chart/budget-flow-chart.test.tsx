// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { fixtureDebts, fixtureMonths } from "@/test/chart-fixture";
import { BudgetFlowChart, MonthTooltip } from "./budget-flow-chart";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function renderChart() {
  const months = fixtureMonths();
  const view = render(
    <BudgetFlowChart
      title="Budget flow"
      months={months}
      debts={fixtureDebts}
      width={900}
      height={400}
    />,
  );
  return { months, ...view };
}

describe("BudgetFlowChart", () => {
  it("renders one stacked area per band plus overspent, with a legend", () => {
    const { container } = renderChart();
    expect(container.querySelectorAll(".recharts-area")).toHaveLength(3 + 3 + 1);
    const legend = screen.getByRole("list", { name: "Legend" });
    expect(
      within(legend)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["Bills", "Expenses", "Free money", "Phone", "Car loan", "Credit card", "Overspent"]);
  });

  it("marks today, styles projected months, and labels one-off payments", () => {
    const { container } = renderChart();
    expect(container.querySelector(".recharts-reference-area")).not.toBeNull();
    expect(screen.getByText("Projected")).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Sold car — €3,000.00")).toBeInTheDocument();
  });

  it("table view has one row per month and a column per band", async () => {
    const { months } = renderChart();
    await userEvent.setup().click(screen.getByRole("button", { name: "table" }));
    const table = screen.getByRole("table");
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    expect(headers).toEqual([
      "Month",
      "Type",
      "Bills",
      "Expenses",
      "Credit card",
      "Car loan",
      "Phone",
      "Free money",
      "One-off",
    ]);
    expect(within(table).getAllByRole("row")).toHaveLength(months.length + 1);
    expect(within(table).getByText("-€400.00")).toBeInTheDocument();
  });

  it("tooltip lists every band, remaining balances, and actual/projected", () => {
    const m = fixtureMonths()[4];
    render(<MonthTooltip month={m} debts={fixtureDebts} />);
    expect(screen.getByText("Projected")).toBeInTheDocument();
    for (const label of ["Bills", "Expenses", "Credit card", "Car loan", "Phone", "Free money"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getAllByText(/^left €/)).toHaveLength(3);
  });

  it("shows an empty state with no months", () => {
    render(<BudgetFlowChart title="x" months={[]} debts={[]} width={600} height={300} />);
    expect(screen.getByText("Nothing to show yet.")).toBeInTheDocument();
  });
});

describe("BudgetFlowChart without overspending", () => {
  it("does not list Overspent in the legend", () => {
    const months = fixtureMonths().map((m) => ({
      ...m,
      freeMoneyCents: Math.max(0, m.freeMoneyCents),
    }));
    render(
      <BudgetFlowChart title="x" months={months} debts={fixtureDebts} width={900} height={400} />,
    );
    expect(
      within(screen.getByRole("list", { name: "Legend" })).queryByText("Overspent"),
    ).toBeNull();
  });
});
