// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SetupView } from "./setup-view";

vi.mock("./actions", () => {
  const ok = vi.fn(async () => ({ ok: true }));
  return {
    saveIncomeAction: ok,
    deleteIncomeAction: ok,
    saveCategoryAction: ok,
    deleteCategoryAction: ok,
    reorderCategoriesAction: ok,
    saveDebtAction: ok,
    deleteDebtAction: ok,
    reorderDebtsAction: ok,
    saveSettingsAction: ok,
  };
});

afterEach(cleanup);

const props = {
  settings: {
    id: 1,
    planStartMonth: "2027-01",
    targetCents: 80_000,
    paidOffRule: "rollover" as const,
    currency: "EUR",
  },
  income: [{ id: 1, name: "Salary", amountCents: 300_000, sortOrder: 0 }],
  categories: [
    { id: 1, name: "Rent", group: "bills" as const, amountCents: 70_000, sortOrder: 0 },
    { id: 2, name: "Utilities", group: "bills" as const, amountCents: 30_000, sortOrder: 1 },
    { id: 3, name: "Phone", group: "expenses" as const, amountCents: 60_000, sortOrder: 2 },
  ],
  debts: [
    {
      id: 1,
      name: "Card",
      startBalanceCents: 250_000,
      rateBp: 1999,
      minPaymentCents: 7_500,
      priority: 1,
    },
  ],
  unpaidMinimumsCents: 7_500,
};

describe("SetupView", () => {
  it("shows totals and free money 600.00", () => {
    render(<SetupView {...props} />);
    expect(screen.getByTestId("summary-bills")).toHaveTextContent("€1,000.00");
    expect(screen.getByTestId("summary-expenses")).toHaveTextContent("€600.00");
    expect(screen.getByTestId("summary-free-money")).toHaveTextContent("€600.00");
  });

  it("updates group totals live while typing, before saving", async () => {
    const user = userEvent.setup();
    render(<SetupView {...props} />);
    const section = screen.getByRole("region", { name: "Bills and expenses" });
    const rent = within(section).getAllByLabelText("Monthly amount")[0];
    await user.clear(rent);
    await user.type(rent, "900");
    expect(screen.getByTestId("summary-bills")).toHaveTextContent("€1,200.00");
    expect(screen.getByTestId("summary-free-money")).toHaveTextContent("€400.00");
  });

  it("moving a category to another group moves its amount between totals", async () => {
    const user = userEvent.setup();
    render(<SetupView {...props} />);
    const section = screen.getByRole("region", { name: "Bills and expenses" });
    const phoneGroup = within(section).getAllByLabelText("Group")[2];
    await user.selectOptions(phoneGroup, "bills");
    expect(screen.getByTestId("summary-bills")).toHaveTextContent("€1,600.00");
    expect(screen.getByTestId("summary-expenses")).toHaveTextContent("€0.00");
  });

  it("shows the overspent warning with negative free money", async () => {
    const user = userEvent.setup();
    render(<SetupView {...props} />);
    const salary = within(screen.getByRole("region", { name: "Income" })).getAllByLabelText(
      "Monthly amount",
    )[0];
    await user.clear(salary);
    await user.type(salary, "2000");
    expect(screen.getByTestId("summary-free-money")).toHaveTextContent("-€400.00");
    expect(screen.getByRole("alert")).toHaveTextContent("exceeds your income");
  });

  it("warns live when a debt's minimum does not cover interest", async () => {
    const user = userEvent.setup();
    render(<SetupView {...props} />);
    const debts = screen.getByRole("region", { name: "Debts" });
    const balance = within(debts).getAllByLabelText("Balance at plan start")[0];
    await user.clear(balance);
    await user.type(balance, "10000");
    const rate = within(debts).getAllByLabelText("Interest rate")[0];
    await user.clear(rate);
    await user.type(rate, "24");
    const min = within(debts).getAllByLabelText("Minimum payment")[0];
    await user.clear(min);
    await user.type(min, "150");
    expect(within(debts).getByText(/will not go down/)).toBeVisible();
  });
});
