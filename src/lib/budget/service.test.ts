import { describe, expect, it } from "vitest";
import { payment } from "@/db/schema";
import { testDb } from "@/test/db";
import {
  deleteCategory,
  deleteDebt,
  getSettings,
  listCategories,
  listDebts,
  listIncome,
  reorderCategories,
  reorderDebts,
  saveCategory,
  saveDebt,
  saveIncome,
  saveSettings,
  summarize,
} from "./service";

describe("income sources (4.1)", () => {
  it("adds Salary 3,000.00 and totals it", () => {
    const db = testDb();
    expect(saveIncome(db, { name: "Salary", amountCents: "3000" })).toEqual({ ok: true });
    expect(listIncome(db)).toMatchObject([{ name: "Salary", amountCents: 300_000 }]);
    expect(summarize({ income: listIncome(db), categories: [], targetCents: 0 }).incomeCents).toBe(
      300_000,
    );
  });
  it("rejects a negative amount", () => {
    const db = testDb();
    const r = saveIncome(db, { name: "Salary", amountCents: "-100" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.amountCents).toBeDefined();
    expect(listIncome(db)).toHaveLength(0);
  });
  it("rejects empty and over-long names", () => {
    const db = testDb();
    expect(saveIncome(db, { name: " ", amountCents: "1" }).ok).toBe(false);
    expect(saveIncome(db, { name: "x".repeat(101), amountCents: "1" }).ok).toBe(false);
  });
});

describe("categories (4.2)", () => {
  it("adds, moves between groups, reorders and deletes", () => {
    const db = testDb();
    saveCategory(db, { name: "Rent", group: "bills", amountCents: "700" });
    saveCategory(db, { name: "Phone", group: "expenses", amountCents: "20" });
    let s = summarize({ income: [], categories: listCategories(db), targetCents: 0 });
    expect([s.billsCents, s.expensesCents]).toEqual([70_000, 2_000]);

    const phone = listCategories(db).find((c) => c.name === "Phone")!;
    saveCategory(db, { name: "Phone", group: "bills", amountCents: "20" }, phone.id);
    s = summarize({ income: [], categories: listCategories(db), targetCents: 0 });
    expect([s.billsCents, s.expensesCents]).toEqual([72_000, 0]);

    reorderCategories(db, [phone.id, listCategories(db)[0].id]);
    expect(listCategories(db).map((c) => c.name)).toEqual(["Phone", "Rent"]);

    deleteCategory(db, phone.id);
    expect(
      summarize({ income: [], categories: listCategories(db), targetCents: 0 }).billsCents,
    ).toBe(70_000);
  });
  it("requires a valid group", () => {
    expect(saveCategory(testDb(), { name: "X", group: "other", amountCents: "1" }).ok).toBe(false);
  });
});

describe("debts (4.3, 4.4)", () => {
  it("accepts an interest-free debt", () => {
    const db = testDb();
    const r = saveDebt(db, {
      name: "Phone installment",
      startBalanceCents: "600",
      rateBp: "0",
      minPaymentCents: "50",
    });
    expect(r).toEqual({ ok: true, warning: undefined });
    expect(listDebts(db)[0]).toMatchObject({ rateBp: 0, startBalanceCents: 60_000, priority: 1 });
  });
  it("rejects a rate of 120", () => {
    const r = saveDebt(testDb(), {
      name: "X",
      startBalanceCents: "100",
      rateBp: "120",
      minPaymentCents: "1",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.rateBp).toBeDefined();
  });
  it("rejects a zero balance", () => {
    expect(
      saveDebt(testDb(), { name: "X", startBalanceCents: "0", rateBp: "1", minPaymentCents: "1" })
        .ok,
    ).toBe(false);
  });
  it("warns (but saves) when the minimum does not cover interest", () => {
    const db = testDb();
    const r = saveDebt(db, {
      name: "Card",
      startBalanceCents: "10000",
      rateBp: "24",
      minPaymentCents: "150",
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warning).toMatch(/will not go down/);
    expect(listDebts(db)).toHaveLength(1);
  });
  it("adds new debts at the bottom, reorders, and deleting removes payments", () => {
    const db = testDb();
    saveDebt(db, {
      name: "Credit card",
      startBalanceCents: "1000",
      rateBp: "20",
      minPaymentCents: "50",
    });
    saveDebt(db, {
      name: "Car loan",
      startBalanceCents: "5000",
      rateBp: "8",
      minPaymentCents: "150",
    });
    const [card, car] = listDebts(db);
    expect([card.priority, car.priority]).toEqual([1, 2]);
    reorderDebts(db, [car.id, card.id]);
    expect(listDebts(db).map((d) => d.name)).toEqual(["Car loan", "Credit card"]);

    db.insert(payment)
      .values({ debtId: car.id, month: "2027-01", amountCents: 100, kind: "regular" })
      .run();
    deleteDebt(db, car.id);
    expect(db.select().from(payment).all()).toHaveLength(0);
    expect(listDebts(db)).toMatchObject([{ name: "Credit card", priority: 1 }]);
  });
});

describe("settings (4.5)", () => {
  it("creates defaults on first read", () => {
    const s = getSettings(testDb(), new Date(2026, 11, 14));
    expect(s).toMatchObject({ planStartMonth: "2026-12", targetCents: 0, paidOffRule: "rollover" });
  });
  it("saves a target at or above the minimums", () => {
    const db = testDb();
    expect(
      saveSettings(
        db,
        { targetCents: "800", paidOffRule: "release", planStartMonth: "2027-01" },
        20_000,
      ),
    ).toEqual({ ok: true });
    expect(getSettings(db)).toMatchObject({
      targetCents: 80_000,
      paidOffRule: "release",
      planStartMonth: "2027-01",
    });
  });
  it("rejects a target below the minimums with the allowed minimum in the message", () => {
    const r = saveSettings(
      testDb(),
      { targetCents: "150", paidOffRule: "rollover", planStartMonth: "2027-01" },
      20_000,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.targetCents).toContain("€200.00");
  });
});

describe("summary (4.6)", () => {
  const cats = (bills: number, expenses: number) => [
    { group: "bills" as const, amountCents: bills },
    { group: "expenses" as const, amountCents: expenses },
  ];
  it("free money 600.00", () => {
    const s = summarize({
      income: [{ amountCents: 300_000 }],
      categories: cats(100_000, 60_000),
      targetCents: 80_000,
    });
    expect(s.freeMoneyCents).toBe(60_000);
    expect(s.overspent).toBe(false);
  });
  it("overspent: -400.00", () => {
    const s = summarize({
      income: [{ amountCents: 200_000 }],
      categories: cats(100_000, 60_000),
      targetCents: 80_000,
    });
    expect(s.freeMoneyCents).toBe(-40_000);
    expect(s.overspent).toBe(true);
  });
});
