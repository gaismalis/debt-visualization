import { describe, expect, it } from "vitest";
import { simulate } from "@/lib/sim/simulate";
import { type ChartMonth, bandsFor, chartMonthsFromSim, niceTicks, stackRows } from "./series";

const debts = [
  { id: 1, name: "P1", priority: 1 },
  { id: 2, name: "P2", priority: 2 },
  { id: 3, name: "P3", priority: 3 },
];

const month = (over: Partial<ChartMonth>): ChartMonth => ({
  month: "2027-03",
  kind: "actual",
  billsCents: 100_000,
  expensesCents: 60_000,
  freeMoneyCents: 60_000,
  debtPayments: { 1: 40_000, 2: 25_000, 3: 15_000 },
  debtBalances: { 1: 1, 2: 1, 3: 1 },
  extras: [],
  ...over,
});

describe("bands", () => {
  it("stack bottom-up: top priority first, then free money, expenses, bills", () => {
    expect(bandsFor(debts).map((b) => b.key)).toEqual([
      "debt_1",
      "debt_2",
      "debt_3",
      "free",
      "expenses",
      "bills",
    ]);
  });
  it("colors follow the debt, not its priority", () => {
    const reordered = [
      { id: 1, name: "P1", priority: 3 },
      { id: 2, name: "P2", priority: 1 },
      { id: 3, name: "P3", priority: 2 },
    ];
    const color = (list: typeof debts) =>
      Object.fromEntries(bandsFor(list).map((b) => [b.key, b.colorVar]));
    expect(color(reordered).debt_1).toBe(color(debts).debt_1);
    expect(bandsFor(reordered)[0].key).toBe("debt_2");
  });
  it("folds debts beyond six colour slots into Other debts", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      name: `D${i + 1}`,
      priority: i + 1,
    }));
    const keys = bandsFor(many).map((b) => b.key);
    expect(keys).toContain("debt_other");
    expect(keys.filter((k) => k.startsWith("debt_"))).toHaveLength(7);
  });
});

describe("stackRows", () => {
  it("3,000 income: bands 1000 / 600 / 600 / 150 / 250 / 400 sum to income", () => {
    const [row] = stackRows([month({})], debts);
    expect(row).toMatchObject({
      bills: 1000,
      expenses: 600,
      free: 600,
      debt_3: 150,
      debt_2: 250,
      debt_1: 400,
    });
    expect(Number(row.overspent)).toBeCloseTo(0, 6);
    const total = ["bills", "expenses", "free", "debt_1", "debt_2", "debt_3"].reduce(
      (s, k) => s + Number(row[k]),
      0,
    );
    expect(total).toBe(3000);
  });
  it("negative free money becomes an overspent band below zero", () => {
    const [row] = stackRows([month({ freeMoneyCents: -40_000 })], debts);
    expect(row.free).toBe(0);
    expect(row.overspent).toBe(-400);
  });
});

describe("chartMonthsFromSim", () => {
  const ctx = { incomeCents: 300_000, billsCents: 100_000, expensesCents: 60_000 };
  const sim = simulate({
    startMonth: "2027-01",
    debts: [
      { id: 1, name: "A", balanceCents: 100_000, rateBp: 0, minPaymentCents: 5_000, priority: 1 },
      { id: 2, name: "B", balanceCents: 200_000, rateBp: 0, minPaymentCents: 5_000, priority: 2 },
    ],
    ...ctx,
    budgetCents: 80_000,
    rule: "rollover",
  });

  it("after all debts are paid, free money is 1,400.00 (income 3,000, bills 1,000, expenses 600)", () => {
    const months = chartMonthsFromSim(sim, ctx, "projected");
    const after = months.find((m) => m.month > sim.debtFreeMonth!)!;
    expect(after.freeMoneyCents).toBe(140_000);
    expect(Object.values(after.debtPayments).every((v) => v === 0)).toBe(true);
  });

  it("rollover: the paid-off debt's band ends and the next debt's band grows by its payment", () => {
    const months = chartMonthsFromSim(sim, ctx, "projected");
    const payoff = sim.payoffMonth[1]!;
    const i = months.findIndex((m) => m.month === payoff);
    const before = months[i - 1];
    const after = months[i + 1];
    expect(after.debtPayments[1]).toBe(0);
    expect(after.debtPayments[2]).toBe(before.debtPayments[2] + before.debtPayments[1]);
  });

  it("release: the paid-off debt's payment shows up as free money", () => {
    const rel = simulate({
      startMonth: "2027-01",
      debts: [
        { id: 1, name: "A", balanceCents: 100_000, rateBp: 0, minPaymentCents: 5_000, priority: 1 },
        { id: 2, name: "B", balanceCents: 200_000, rateBp: 0, minPaymentCents: 5_000, priority: 2 },
      ],
      ...ctx,
      budgetCents: 80_000,
      rule: "release",
    });
    const months = chartMonthsFromSim(rel, ctx, "projected");
    const i = months.findIndex((m) => m.month === rel.payoffMonth[1]);
    const before = months[i - 1];
    const after = months[i + 1];
    expect(after.debtPayments[1]).toBe(0);
    expect(after.freeMoneyCents - before.freeMoneyCents).toBe(before.debtPayments[1]);
  });

  it("all rows stack to the income height", () => {
    const rows = stackRows(chartMonthsFromSim(sim, ctx, "projected"), [
      { id: 1, name: "A", priority: 1 },
      { id: 2, name: "B", priority: 2 },
    ]);
    for (const r of rows) {
      const total = ["bills", "expenses", "free", "debt_1", "debt_2"].reduce(
        (s, k) => s + Number(r[k]),
        0,
      );
      expect(total).toBeCloseTo(3000, 5);
    }
  });
});

describe("niceTicks", () => {
  it("produces round steps including zero", () => {
    expect(niceTicks(0, 3000)).toEqual([0, 1000, 2000, 3000]);
    expect(niceTicks(-400, 3400)).toEqual([-1000, 0, 1000, 2000, 3000, 4000]);
  });
});
