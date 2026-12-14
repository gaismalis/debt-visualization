import { describe, expect, it } from "vitest";
import { monthlyInterest } from "./interest";
import { simulate } from "./simulate";
import type { SimDebt, SimInput } from "./types";

const debt = (over: Partial<SimDebt> & { id: number }): SimDebt => ({
  name: `Debt ${over.id}`,
  balanceCents: 100_000,
  rateBp: 0,
  minPaymentCents: 0,
  priority: over.id,
  ...over,
});

const base = (over: Partial<SimInput>): SimInput => ({
  startMonth: "2027-01",
  debts: [],
  incomeCents: 0,
  billsCents: 0,
  expensesCents: 0,
  budgetCents: 0,
  rule: "rollover",
  ...over,
});

describe("monthly interest", () => {
  it("is balance × rate / 12, rounded half-up", () => {
    expect(monthlyInterest(100_000, 1200)).toBe(1000);
    expect(monthlyInterest(100_000, 0)).toBe(0);
    expect(monthlyInterest(12_345, 1999)).toBe(206); // 205.647... -> 206
    expect(monthlyInterest(0, 2000)).toBe(0);
  });
});

describe("3.1 interest, minimums, priority", () => {
  it("12% debt: month 1 interest 10.00, payment 100.00, end 910.00", () => {
    const r = simulate(
      base({
        debts: [debt({ id: 1, balanceCents: 100_000, rateBp: 1200, minPaymentCents: 10_000 })],
        budgetCents: 10_000,
      }),
    );
    expect(r.months[0].debts[0]).toMatchObject({
      interestCents: 1000,
      paymentCents: 10_000,
      endBalanceCents: 91_000,
    });
  });

  it("interest-free debt: month 1 end balance 550.00", () => {
    const r = simulate(
      base({
        debts: [debt({ id: 1, balanceCents: 60_000, rateBp: 0, minPaymentCents: 5_000 })],
        budgetCents: 5_000,
      }),
    );
    expect(r.months[0].debts[0]).toMatchObject({ interestCents: 0, endBalanceCents: 55_000 });
  });

  it("extra goes to top priority: A gets 400.00, B gets 100.00", () => {
    const r = simulate(
      base({
        debts: [
          debt({ id: 1, balanceCents: 200_000, minPaymentCents: 5_000, priority: 1 }),
          debt({ id: 2, balanceCents: 500_000, minPaymentCents: 10_000, priority: 2 }),
        ],
        budgetCents: 50_000,
      }),
    );
    const [a, b] = r.months[0].debts;
    expect(a.paymentCents).toBe(40_000);
    expect(b.paymentCents).toBe(10_000);
  });

  it("priority, not input order, decides who gets the remainder", () => {
    const r = simulate(
      base({
        debts: [
          debt({ id: 1, balanceCents: 200_000, priority: 2 }),
          debt({ id: 2, balanceCents: 200_000, priority: 1 }),
        ],
        budgetCents: 30_000,
      }),
    );
    const byId = Object.fromEntries(r.months[0].debts.map((d) => [d.debtId, d.paymentCents]));
    expect(byId).toEqual({ 1: 0, 2: 30_000 });
  });
});

describe("3.2 spill and rollover", () => {
  it("same-month spill: 30.00 finishes the top debt, 320.00 goes to the next", () => {
    const r = simulate(
      base({
        debts: [
          debt({ id: 1, balanceCents: 8_000, minPaymentCents: 5_000 }), // needs 30.00 after its 50.00 minimum
          debt({ id: 2, balanceCents: 500_000, minPaymentCents: 0 }),
        ],
        budgetCents: 40_000, // 50 min + 350 directed to debt 1
      }),
    );
    const [a, b] = r.months[0].debts;
    expect(a.paymentCents).toBe(8_000);
    expect(a.endBalanceCents).toBe(0);
    expect(b.paymentCents).toBe(32_000);
  });

  it("rollover: after debt A is paid off, the full 500.00 goes to the remaining debts", () => {
    const r = simulate(
      base({
        debts: [
          debt({ id: 1, balanceCents: 160_000, minPaymentCents: 5_000 }),
          debt({ id: 2, balanceCents: 1_000_000, minPaymentCents: 10_000 }),
        ],
        budgetCents: 50_000,
      }),
    );
    expect(r.payoffMonth[1]).toBe("2027-04");
    const m5 = r.months[4];
    expect(m5.debts.find((d) => d.debtId === 2)!.paymentCents).toBe(50_000);
    expect(m5.debtPaymentsCents).toBe(50_000);
  });

  it("after all debts are paid, the leftover in the final month is free money", () => {
    const r = simulate(
      base({
        debts: [debt({ id: 1, balanceCents: 10_000 })],
        incomeCents: 300_000,
        billsCents: 100_000,
        expensesCents: 60_000,
        budgetCents: 80_000,
      }),
    );
    expect(r.months).toHaveLength(1);
    expect(r.months[0].freeMoneyCents).toBe(300_000 - 100_000 - 60_000 - 10_000);
  });
});

describe("3.3 release rule", () => {
  it("freed allotment becomes free money; other debts keep theirs", () => {
    const input = base({
      debts: [
        debt({ id: 1, balanceCents: 160_000, minPaymentCents: 5_000 }),
        debt({ id: 2, balanceCents: 1_000_000, minPaymentCents: 10_000 }),
      ],
      incomeCents: 300_000,
      billsCents: 100_000,
      expensesCents: 60_000,
      budgetCents: 50_000,
      rule: "release",
    });
    const r = simulate(input);
    const m1 = r.months[0];
    expect(m1.debts.map((d) => d.paymentCents)).toEqual([40_000, 10_000]);
    expect(r.payoffMonth[1]).toBe("2027-04");
    const m5 = r.months[4];
    expect(m5.debts.find((d) => d.debtId === 2)!.paymentCents).toBe(10_000);
    expect(m5.freeMoneyCents - m1.freeMoneyCents).toBe(40_000);
  });

  it("leftover in the payoff month is free money, not spilled", () => {
    const r = simulate(
      base({
        debts: [
          debt({ id: 1, balanceCents: 50_000 }), // allotment 400 (all budget minus B's min)
          debt({ id: 2, balanceCents: 500_000, minPaymentCents: 10_000 }),
        ],
        budgetCents: 50_000,
        rule: "release",
      }),
    );
    // month 1: A pays 400 (allotment), month 2: A owes 100 -> pays 100, B still 100.
    const m2 = r.months[1];
    expect(m2.debts.map((d) => d.paymentCents)).toEqual([10_000, 10_000]);
  });
});

describe("3.4 one-off extra payments", () => {
  it("car sale: 6,000.00 clears the top debt, 4,000.00 goes to the next", () => {
    const r = simulate(
      base({
        debts: [
          // After 3 regular months of 100.00, balance is 6,000.00.
          debt({ id: 1, balanceCents: 630_000, minPaymentCents: 10_000 }),
          debt({ id: 2, balanceCents: 2_000_000, minPaymentCents: 0 }),
        ],
        budgetCents: 10_000,
        extras: [{ month: "2027-03", amountCents: 1_000_000, label: "Sold car" }],
      }),
    );
    const m3 = r.months[2];
    const [a, b] = m3.debts;
    expect(a.extraCents).toBe(600_000);
    expect(a.endBalanceCents).toBe(0);
    expect(b.extraCents).toBe(400_000);
    expect(m3.extraLabels).toEqual([{ label: "Sold car", amountCents: 1_000_000 }]);
  });

  it("reports the unused part when the extra exceeds all balances", () => {
    const r = simulate(
      base({
        debts: [debt({ id: 1, balanceCents: 100_000 })],
        extras: [{ month: "2027-01", amountCents: 150_000 }],
      }),
    );
    expect(r.months[0].extraAppliedCents).toBe(100_000);
    expect(r.months[0].extraUnusedCents).toBe(50_000);
  });

  it("extras do not reduce free money", () => {
    const r = simulate(
      base({
        debts: [debt({ id: 1, balanceCents: 1_000_000 })],
        incomeCents: 300_000,
        budgetCents: 50_000,
        extras: [{ month: "2027-01", amountCents: 100_000 }],
      }),
    );
    expect(r.months[0].freeMoneyCents).toBe(250_000);
  });
});

describe("3.5 free money, results, cap", () => {
  it("in the debt-free month, unspent budget is already free money", () => {
    // Months after debt-free (free money 1,400.00) are covered in chart-series tests.
    const r = simulate(
      base({
        debts: [debt({ id: 1, balanceCents: 80_000 })],
        incomeCents: 300_000,
        billsCents: 100_000,
        expensesCents: 60_000,
        budgetCents: 80_000,
      }),
    );
    expect(r.debtFreeMonth).toBe("2027-01");
    expect(r.months[0].freeMoneyCents).toBe(60_000);
  });

  it("returns overall results", () => {
    const r = simulate(
      base({
        debts: [
          debt({ id: 1, balanceCents: 100_000, rateBp: 1200, minPaymentCents: 5_000 }),
          debt({ id: 2, balanceCents: 300_000, rateBp: 2000, minPaymentCents: 10_000 }),
        ],
        budgetCents: 50_000,
      }),
    );
    expect(r.notPaidOff).toBe(false);
    expect(r.debtFreeMonth).not.toBeNull();
    expect(r.monthsToDebtFree).toBe(r.months.length);
    expect(r.payoffMonth[1]).not.toBeNull();
    expect(r.payoffMonth[2]).toBe(r.debtFreeMonth);
    expect(r.totalPaidCents).toBe(400_000 + r.totalInterestCents);
  });

  it("stops at 600 months and names the debt whose payment never covers interest", () => {
    const r = simulate(
      base({
        debts: [debt({ id: 7, balanceCents: 1_000_000, rateBp: 2400, minPaymentCents: 15_000 })],
        budgetCents: 15_000,
      }),
    );
    expect(r.months).toHaveLength(600);
    expect(r.notPaidOff).toBe(true);
    expect(r.debtFreeMonth).toBeNull();
    expect(r.nonCoveringDebtIds).toEqual([7]);
  });

  it("no debts: nothing to simulate", () => {
    const r = simulate(base({}));
    expect(r.months).toEqual([]);
    expect(r.notPaidOff).toBe(false);
  });
});

// 3.6 Property tests with a small seeded generator (no extra dependency).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function randomInput(r: () => number): SimInput {
  const n = 1 + Math.floor(r() * 4);
  const debts: SimDebt[] = Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `D${i + 1}`,
    balanceCents: 10_000 + Math.floor(r() * 3_000_000),
    rateBp: r() < 0.25 ? 0 : Math.floor(r() * 3000),
    minPaymentCents: 1_000 + Math.floor(r() * 20_000),
    priority: Math.floor(r() * 10),
  }));
  const mins = debts.reduce((s, d) => s + d.minPaymentCents, 0);
  return base({
    debts,
    incomeCents: 400_000,
    budgetCents: mins + Math.floor(r() * 150_000),
    rule: r() < 0.5 ? "rollover" : "release",
    extras: r() < 0.5 ? [{ month: "2027-06", amountCents: Math.floor(r() * 500_000) + 1 }] : [],
  });
}

describe("3.6 properties", () => {
  const r = rng(42);
  const cases = Array.from({ length: 200 }, () => randomInput(r));

  it("balances never go negative", () => {
    for (const input of cases) {
      for (const m of simulate(input).months) {
        for (const d of m.debts) expect(d.endBalanceCents).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("a higher budget never pays off later (rollover)", () => {
    for (const input of cases) {
      const a = simulate({ ...input, rule: "rollover" });
      const b = simulate({ ...input, rule: "rollover", budgetCents: input.budgetCents + 20_000 });
      const am = a.monthsToDebtFree ?? Infinity;
      const bm = b.monthsToDebtFree ?? Infinity;
      expect(bm).toBeLessThanOrEqual(am);
    }
  });

  it("total paid = start balances + total interest when debt-free", () => {
    for (const input of cases) {
      const res = simulate(input);
      if (res.notPaidOff) continue;
      const start = input.debts.reduce((s, d) => s + d.balanceCents, 0);
      expect(res.totalPaidCents).toBe(start + res.totalInterestCents);
    }
  });
});
