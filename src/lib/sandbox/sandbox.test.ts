import { describe, expect, it } from "vitest";
import { listDebts, saveCategory, saveDebt, saveIncome, saveSettings } from "@/lib/budget/service";
import { loadProgress, savePayment } from "@/lib/progress/service";
import type { SimInput } from "@/lib/sim/types";
import { testDb } from "@/test/db";
import {
  compare,
  defaultInputs,
  describeComparison,
  loadInputs,
  runSandbox,
  sliderRange,
  validateExtra,
} from "./sandbox";

const base: SimInput = {
  startMonth: "2027-03",
  debts: [
    { id: 1, name: "A", balanceCents: 200_000, rateBp: 1500, minPaymentCents: 5_000, priority: 1 },
    { id: 2, name: "B", balanceCents: 800_000, rateBp: 800, minPaymentCents: 15_000, priority: 2 },
  ],
  incomeCents: 300_000,
  billsCents: 100_000,
  expensesCents: 60_000,
  budgetCents: 80_000,
  rule: "rollover",
};

describe("sandbox (7.x)", () => {
  it("unchanged sandbox equals the Progress page's real projection", () => {
    const FEB = new Date(2027, 1, 15);
    const db = testDb();
    saveSettings(db, { targetCents: "800", paidOffRule: "rollover", planStartMonth: "2027-01" }, 0);
    saveIncome(db, { name: "Salary", amountCents: "3000" });
    saveCategory(db, { name: "Rent", group: "bills", amountCents: "1000" });
    saveDebt(db, {
      name: "Card",
      startBalanceCents: "2500",
      rateBp: "19.99",
      minPaymentCents: "75",
    });
    saveDebt(db, { name: "Car", startBalanceCents: "8000", rateBp: "7.5", minPaymentCents: "200" });
    savePayment(
      db,
      {
        debtId: String(listDebts(db)[0].id),
        month: "2027-01",
        amountCents: "600",
        kind: "regular",
      },
      undefined,
      FEB,
    );
    const s = loadProgress(db, FEB);
    const r = runSandbox(s.projectionInput, defaultInputs(s.projectionInput));
    expect(r.debtFreeMonth).toBe(s.projection.debtFreeMonth);
    expect(r.totalInterestCents).toBe(s.projection.totalInterestCents);
  });

  it("slider runs from unpaid minimums to income − bills − expenses (200.00 → 1,400.00)", () => {
    expect(sliderRange(base)).toEqual({ min: 20_000, max: 140_000, step: 1_000 });
    const paidOff = { ...base, debts: [{ ...base.debts[0], balanceCents: 0 }, base.debts[1]] };
    expect(sliderRange(paidOff).min).toBe(15_000);
  });

  it("a higher payment is never later", () => {
    const a = runSandbox(base, defaultInputs(base));
    const b = runSandbox(base, { ...defaultInputs(base), budgetCents: 120_000 });
    expect(b.monthsToDebtFree!).toBeLessThanOrEqual(a.monthsToDebtFree!);
  });

  it("applies extras with their label", () => {
    const r = runSandbox(base, {
      ...defaultInputs(base),
      extras: [{ id: "x", month: "2027-09", amountCents: 1_000_000, label: "Sold car" }],
    });
    const sep = r.months.find((m) => m.month === "2027-09")!;
    expect(sep.extraLabels).toEqual([{ label: "Sold car", amountCents: 1_000_000 }]);
  });

  it("release toggle grows free money when a debt is paid off", () => {
    const r = runSandbox(base, { ...defaultInputs(base), rule: "release" });
    const first = r.months[0].freeMoneyCents;
    expect(r.months[r.months.length - 1].freeMoneyCents).toBeGreaterThan(first);
  });

  it("describes the comparison: 5 months sooner, 640.00 less interest", () => {
    expect(describeComparison({ monthsDiff: 5, interestDiffCents: 64_000 })).toEqual({
      months: "5 months sooner",
      interest: "€640.00 less interest",
    });
    expect(describeComparison({ monthsDiff: -1, interestDiffCents: -100 })).toEqual({
      months: "1 month later",
      interest: "€1.00 more interest",
    });
    const real = runSandbox(base, defaultInputs(base));
    const faster = runSandbox(base, { ...defaultInputs(base), budgetCents: 140_000 });
    const c = compare(real, faster);
    expect(c.monthsDiff).toBeGreaterThan(0);
    expect(c.interestDiffCents).toBeGreaterThan(0);
  });

  it("validates extras: future month, amount > 0", () => {
    expect(validateExtra({ month: "2027-02", amount: 100, label: "" }, "2027-03")).toHaveProperty(
      "month",
    );
    expect(validateExtra({ month: "2027-04", amount: 0, label: "" }, "2027-03")).toHaveProperty(
      "amountCents",
    );
    expect(validateExtra({ month: "2027-04", amount: 1, label: "Car" }, "2027-03")).toEqual({});
  });

  it("loads persisted inputs and falls back on bad data", () => {
    const fallback = defaultInputs(base);
    const store = (v: string | null) => ({ getItem: () => v });
    expect(loadInputs(store(null), fallback)).toBe(fallback);
    expect(loadInputs(store("{bad"), fallback)).toBe(fallback);
    const saved = {
      budgetCents: 99_000,
      rule: "release",
      extras: [{ id: "1", month: "2027-05", amountCents: 5 }],
    };
    expect(loadInputs(store(JSON.stringify(saved)), fallback)).toEqual(saved);
  });
});

describe("sandbox performance (7.2)", () => {
  it("recomputes a worst case (6 debts, 600 months, chart series) well under 200 ms", async () => {
    const { chartMonthsFromSim, stackRows } = await import("@/lib/chart/series");
    const slow: SimInput = {
      ...base,
      debts: Array.from({ length: 6 }, (_, i) => ({
        id: i + 1,
        name: `D${i}`,
        balanceCents: 5_000_000,
        rateBp: 2400,
        minPaymentCents: 10_000,
        priority: i + 1,
      })),
      budgetCents: 60_000,
    };
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) {
      const r = runSandbox(slow, { ...defaultInputs(slow), budgetCents: 60_000 + i * 1_000 });
      stackRows(chartMonthsFromSim(r, slow, "projected").slice(0, 240), slow.debts);
    }
    expect((performance.now() - t0) / 10).toBeLessThan(200);
  });
});
