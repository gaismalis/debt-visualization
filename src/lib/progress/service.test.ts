import { describe, expect, it } from "vitest";
import {
  listDebts,
  reorderDebts,
  saveCategory,
  saveDebt,
  saveIncome,
  saveSettings,
} from "@/lib/budget/service";
import { testDb } from "@/test/db";
import { deletePayment, listPayments, loadProgress, saveCorrection, savePayment } from "./service";

const FEB = new Date(2027, 1, 15); // "now" = Feb 2027

function setup(opts: { balance?: string; rate?: string; min?: string; target?: string } = {}) {
  const db = testDb();
  saveSettings(
    db,
    { targetCents: opts.target ?? "1000", paidOffRule: "rollover", planStartMonth: "2027-01" },
    0,
  );
  saveIncome(db, { name: "Salary", amountCents: "3000" });
  saveCategory(db, { name: "Rent", group: "bills", amountCents: "1000" });
  saveCategory(db, { name: "Food", group: "expenses", amountCents: "600" });
  saveDebt(db, {
    name: "Loan",
    startBalanceCents: opts.balance ?? "10000",
    rateBp: opts.rate ?? "0",
    minPaymentCents: opts.min ?? "0",
  });
  const debtId = listDebts(db)[0].id;
  return { db, debtId: String(debtId) };
}

describe("log payments (6.2)", () => {
  it("saves a regular payment and lowers this month's real balance", () => {
    const { db, debtId } = setup();
    expect(
      savePayment(
        db,
        { debtId, month: "2027-02", amountCents: "400", kind: "regular" },
        undefined,
        FEB,
      ),
    ).toEqual({ ok: true });
    const s = loadProgress(db, FEB);
    expect(s.realBalances[Number(debtId)]).toBe(960_000);
  });

  it("rejects a future month", () => {
    const { db, debtId } = setup();
    const r = savePayment(
      db,
      { debtId, month: "2027-03", amountCents: "100", kind: "regular" },
      undefined,
      FEB,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.month).toMatch(/future/);
  });

  it("rejects a month before the plan start", () => {
    const { db, debtId } = setup();
    expect(
      savePayment(
        db,
        { debtId, month: "2026-12", amountCents: "100", kind: "regular" },
        undefined,
        FEB,
      ).ok,
    ).toBe(false);
  });

  it("rejects a payment larger than the balance and names the maximum (150.00)", () => {
    const { db, debtId } = setup({ balance: "150" });
    const r = savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "200", kind: "regular" },
      undefined,
      FEB,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.amountCents).toContain("€150.00");
  });

  it("saves an extra payment with a note, shown as a one-off marker", () => {
    const { db, debtId } = setup();
    savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "5000", kind: "extra", note: "Sold car" },
      undefined,
      FEB,
    );
    const s = loadProgress(db, FEB);
    const feb = s.chartMonths.find((m) => m.month === "2027-02")!;
    expect(feb.extras).toEqual([{ label: "Sold car", amountCents: 500_000 }]);
    expect(feb.debtPayments[Number(debtId)]).toBe(0); // not part of the income stack
  });

  it("rejects notes over 200 characters", () => {
    const { db, debtId } = setup();
    expect(
      savePayment(
        db,
        { debtId, month: "2027-02", amountCents: "1", kind: "regular", note: "x".repeat(201) },
        undefined,
        FEB,
      ).ok,
    ).toBe(false);
  });

  it("paying the balance exactly marks the debt paid off and drops its minimum", () => {
    const { db, debtId } = setup({ balance: "150", min: "50", target: "50" });
    savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "150", kind: "regular" },
      undefined,
      FEB,
    );
    const s = loadProgress(db, FEB);
    expect(s.actual.paidOffMonth[Number(debtId)]).toBe("2027-02");
    expect(s.unpaidMinimumsCents).toBe(0);
  });
});

describe("edit and delete (6.3)", () => {
  it("deleting a payment restores the balance plus the interest it now accrues", () => {
    const { db, debtId } = setup({ rate: "12" });
    savePayment(
      db,
      { debtId, month: "2027-01", amountCents: "400", kind: "regular" },
      undefined,
      FEB,
    );
    savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "100", kind: "regular" },
      undefined,
      FEB,
    );
    const before = loadProgress(db, FEB).realBalances[Number(debtId)];
    const jan = listPayments(db).find((p) => p.month === "2027-01")!;
    deletePayment(db, jan.id);
    const after = loadProgress(db, FEB).realBalances[Number(debtId)];
    expect(after - before).toBe(40_000 + 400); // 400.00 + 1% interest on it in Feb
  });

  it("editing checks the overpayment limit without counting the payment being edited", () => {
    const { db, debtId } = setup({ balance: "500" });
    savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "400", kind: "regular" },
      undefined,
      FEB,
    );
    const p = listPayments(db)[0];
    expect(
      savePayment(db, { debtId, month: "2027-02", amountCents: "500", kind: "regular" }, p.id, FEB),
    ).toEqual({ ok: true });
    expect(
      savePayment(db, { debtId, month: "2027-02", amountCents: "501", kind: "regular" }, p.id, FEB)
        .ok,
    ).toBe(false);
  });
});

describe("balance correction (6.4)", () => {
  it("replaces the computed balance and later months use it", () => {
    const { db, debtId } = setup({ balance: "4520" });
    expect(saveCorrection(db, { debtId, month: "2027-01", balanceCents: "4498.37" }, FEB)).toEqual({
      ok: true,
    });
    const s = loadProgress(db, FEB);
    expect(s.realBalances[Number(debtId)]).toBe(449_837);
    expect(s.projectionInput.startMonth).toBe("2027-02");
    expect(s.projectionInput.debts[0].balanceCents).toBe(449_837);
  });
  it("updates an existing correction for the same month", () => {
    const { db, debtId } = setup();
    saveCorrection(db, { debtId, month: "2027-01", balanceCents: "100" }, FEB);
    saveCorrection(db, { debtId, month: "2027-01", balanceCents: "90" }, FEB);
    expect(loadProgress(db, FEB).corrections).toHaveLength(1);
  });
});

describe("original plan and status (6.5)", () => {
  it("800.00 ahead: plan expects 8,000.00 at end of this month, real total is 7,200.00", () => {
    const { db, debtId } = setup({ balance: "10000", target: "1000" });
    savePayment(
      db,
      { debtId, month: "2027-01", amountCents: "1000", kind: "regular" },
      undefined,
      FEB,
    );
    savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "1800", kind: "regular" },
      undefined,
      FEB,
    );
    const { status } = loadProgress(db, FEB);
    expect(status.planComparison).toEqual({
      month: "2027-02",
      plannedCents: 800_000,
      aheadCents: 80_000,
    });
    expect(status.totalRealDebtCents).toBe(720_000);
    expect(status.loggedThisMonthCents).toBe(180_000);
    expect(status.remainingToTargetCents).toBe(0);
  });

  it("before any payments, there is no comparison and the projection starts at plan start", () => {
    const { db } = setup();
    const s = loadProgress(db, FEB);
    expect(s.status.planComparison).toBeNull();
    expect(s.projectionInput.startMonth).toBe("2027-01");
    expect(s.chartMonths.every((m) => m.kind === "projected")).toBe(true);
  });
});

describe("real projection (6.6)", () => {
  it("actual months through the last logged month, projected after, with a debt-free month", () => {
    const { db, debtId } = setup({ balance: "5000", target: "1000" });
    savePayment(
      db,
      { debtId, month: "2027-01", amountCents: "1000", kind: "regular" },
      undefined,
      FEB,
    );
    savePayment(
      db,
      { debtId, month: "2027-02", amountCents: "1000", kind: "regular" },
      undefined,
      FEB,
    );
    const s = loadProgress(db, FEB);
    expect(s.chartMonths.slice(0, 2).map((m) => [m.month, m.kind])).toEqual([
      ["2027-01", "actual"],
      ["2027-02", "actual"],
    ]);
    expect(s.chartMonths[2]).toMatchObject({ month: "2027-03", kind: "projected" });
    expect(s.projection.debtFreeMonth).toBe("2027-05");
  });
});

describe("settings drive the Progress projection", () => {
  it("rule changed: switching to release recalculates the projection with that rule", () => {
    const { db } = setup({ balance: "1000", min: "100", target: "600" });
    saveDebt(db, {
      name: "Second",
      startBalanceCents: "5000",
      rateBp: "0",
      minPaymentCents: "100",
    });
    const rollover = loadProgress(db, FEB);
    saveSettings(db, { targetCents: "600", paidOffRule: "release", planStartMonth: "2027-01" }, 0);
    const release = loadProgress(db, FEB);
    expect(release.projectionInput.rule).toBe("release");
    expect(release.projection.debtFreeMonth).not.toBe(rollover.projection.debtFreeMonth);
  });

  it("reordering debts: the projection sends money above minimums to the new top debt", () => {
    const { db } = setup({ balance: "2000", min: "50", target: "500" });
    saveDebt(db, {
      name: "Car loan",
      startBalanceCents: "5000",
      rateBp: "0",
      minPaymentCents: "150",
    });
    const [loan, car] = listDebts(db);
    reorderDebts(db, [car.id, loan.id]);
    const first = loadProgress(db, FEB).projection.months[0];
    const paid = Object.fromEntries(first.debts.map((d) => [d.debtId, d.paymentCents]));
    expect(paid[car.id]).toBe(45_000); // 150 minimum + 300 above minimums
    expect(paid[loan.id]).toBe(5_000);
  });
});
