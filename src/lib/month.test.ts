import { describe, expect, it } from "vitest";
import { addMonths, currentMonth, formatMonth, isMonth, monthDiff, monthRange } from "./month";

describe("month helpers", () => {
  it("adds months across years", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });
  it("computes differences", () => {
    expect(monthDiff("2026-12", "2027-03")).toBe(3);
  });
  it("builds inclusive ranges", () => {
    expect(monthRange("2026-11", "2027-01")).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(monthRange("2027-01", "2026-12")).toEqual([]);
  });
  it("validates format", () => {
    expect(isMonth("2027-01")).toBe(true);
    expect(isMonth("2027-13")).toBe(false);
    expect(isMonth("2027-1")).toBe(false);
  });
  it("derives current month and formats", () => {
    expect(currentMonth(new Date(2026, 11, 14))).toBe("2026-12");
    expect(formatMonth("2027-03")).toBe("Mar 2027");
  });
});
