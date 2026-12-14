/** Months are "YYYY-MM" strings. */
export type Month = string;

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonth(value: string): value is Month {
  return MONTH_RE.test(value);
}

function toIndex(m: Month): number {
  const match = MONTH_RE.exec(m);
  if (!match) throw new Error(`Invalid month: ${m}`);
  return Number(match[1]) * 12 + Number(match[2]) - 1;
}

function fromIndex(i: number): Month {
  const year = Math.floor(i / 12);
  const month = (i % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export function addMonths(m: Month, n: number): Month {
  return fromIndex(toIndex(m) + n);
}

/** Number of months from a to b (b - a). */
export function monthDiff(a: Month, b: Month): number {
  return toIndex(b) - toIndex(a);
}

export function compareMonths(a: Month, b: Month): number {
  return toIndex(a) - toIndex(b);
}

/** Inclusive range from start to end; empty if end < start. */
export function monthRange(start: Month, end: Month): Month[] {
  const out: Month[] = [];
  for (let i = toIndex(start); i <= toIndex(end); i++) out.push(fromIndex(i));
  return out;
}

export function currentMonth(now: Date = new Date()): Month {
  return fromIndex(now.getFullYear() * 12 + now.getMonth());
}

/** "2027-03" -> "Mar 2027" */
export function formatMonth(m: Month): string {
  const i = toIndex(m);
  const date = new Date(Math.floor(i / 12), i % 12, 1);
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}
