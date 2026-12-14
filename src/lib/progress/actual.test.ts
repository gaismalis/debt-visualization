import { describe, expect, it } from "vitest";
import { computeActual, lastActualMonth } from "./actual";

const debt = { id: 1, startBalanceCents: 100_000, rateBp: 1200 };

describe("computeActual (6.1)", () => {
  it("month without payments: 1,000.00 at 12% becomes 1,010.00 and is flagged missed", () => {
    const r = computeActual({
      planStartMonth: "2027-01",
      throughMonth: "2027-01",
      currentMonth: "2027-03",
      debts: [debt],
      payments: [],
      corrections: [],
    });
    expect(r.months[0].debts[0]).toMatchObject({ endBalanceCents: 101_000, missed: true });
  });

  it("subtracts logged regular and extra payments after interest", () => {
    const r = computeActual({
      planStartMonth: "2027-01",
      throughMonth: "2027-01",
      currentMonth: "2027-01",
      debts: [debt],
      payments: [
        { debtId: 1, month: "2027-01", amountCents: 40_000, kind: "regular" },
        { debtId: 1, month: "2027-01", amountCents: 10_000, kind: "extra" },
      ],
      corrections: [],
    });
    expect(r.months[0].debts[0]).toMatchObject({
      interestCents: 1_000,
      regularCents: 40_000,
      extraCents: 10_000,
      endBalanceCents: 51_000,
      missed: false,
    });
  });

  it("current month without payment is not (yet) missed", () => {
    const r = computeActual({
      planStartMonth: "2027-01",
      throughMonth: "2027-01",
      currentMonth: "2027-01",
      debts: [debt],
      payments: [],
      corrections: [],
    });
    expect(r.months[0].debts[0].missed).toBe(false);
  });

  it("a correction replaces the computed balance and later months start from it", () => {
    const r = computeActual({
      planStartMonth: "2027-01",
      throughMonth: "2027-02",
      currentMonth: "2027-02",
      debts: [{ id: 1, startBalanceCents: 452_000, rateBp: 0 }],
      payments: [],
      corrections: [{ debtId: 1, month: "2027-01", balanceCents: 449_837 }],
    });
    expect(r.months[0].debts[0]).toMatchObject({
      computedEndCents: 452_000,
      endBalanceCents: 449_837,
      corrected: true,
    });
    expect(r.months[1].debts[0].startBalanceCents).toBe(449_837);
    expect(r.balances[1]).toBe(449_837);
  });

  it("records the paid-off month and clears it if the balance comes back", () => {
    const base = {
      planStartMonth: "2027-01",
      throughMonth: "2027-02",
      currentMonth: "2027-02",
      debts: [{ id: 1, startBalanceCents: 15_000, rateBp: 0 }],
      corrections: [],
    };
    const paid = computeActual({
      ...base,
      payments: [{ debtId: 1, month: "2027-02", amountCents: 15_000, kind: "regular" }],
    });
    expect(paid.paidOffMonth[1]).toBe("2027-02");
    const unpaid = computeActual({ ...base, payments: [] });
    expect(unpaid.paidOffMonth[1]).toBeNull();
  });

  it("finds the last actual month across payments and corrections", () => {
    expect(
      lastActualMonth([{ month: "2027-02" }, { month: "2027-04" }], [{ month: "2027-03" }]),
    ).toBe("2027-04");
    expect(lastActualMonth([], [])).toBeNull();
  });
});
