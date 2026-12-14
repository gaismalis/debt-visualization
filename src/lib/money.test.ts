import { describe, expect, it } from "vitest";
import {
  centsToInput,
  divRoundHalfUp,
  formatCents,
  formatRate,
  parseCents,
  parseRateBp,
} from "./money";

describe("formatCents", () => {
  it("formats EUR with two decimals and grouping", () => {
    expect(formatCents(1234550)).toBe("€12,345.50");
  });
  it("formats zero and negatives", () => {
    expect(formatCents(0)).toBe("€0.00");
    expect(formatCents(-40000)).toBe("-€400.00");
  });
});

describe("parseCents", () => {
  it.each([
    ["3000", 300000],
    ["2500.5", 250050],
    ["19.99", 1999],
    ["0.01", 1],
    ["12 345,50", 1234550],
    ["-100", -10000],
  ])("parses %s", (input, expected) => {
    expect(parseCents(input)).toBe(expected);
  });
  it.each(["", "abc", "1.234", "1.", ".5", "1e3"])("rejects %s", (input) => {
    expect(parseCents(input)).toBeNull();
  });
  it("round-trips through centsToInput", () => {
    expect(centsToInput(1234550)).toBe("12345.50");
    expect(centsToInput(-5)).toBe("-0.05");
  });
});

describe("rates", () => {
  it("parses percent to basis points", () => {
    expect(parseRateBp("19.99")).toBe(1999);
    expect(parseRateBp("0")).toBe(0);
  });
  it("formats basis points", () => {
    expect(formatRate(1999)).toBe("19.99%");
    expect(formatRate(1200)).toBe("12%");
    expect(formatRate(0)).toBe("0%");
  });
});

describe("divRoundHalfUp", () => {
  it("rounds halves up", () => {
    expect(divRoundHalfUp(5, 2)).toBe(3);
    expect(divRoundHalfUp(4, 2)).toBe(2);
    expect(divRoundHalfUp(7, 3)).toBe(2);
    expect(divRoundHalfUp(1, 3)).toBe(0);
  });
});
