/** Money is stored as integer cents; rates as integer basis points (19.99% -> 1999). */

export const CURRENCY = "EUR";
export const LOCALE = "en-IE";

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string) {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    formatters.set(currency, f);
  }
  return f;
}

/** 1234550 -> "€12,345.50" */
export function formatCents(cents: number, currency = CURRENCY): string {
  return formatter(currency).format(cents / 100);
}

/** 1234550 -> "12345.50" (for input fields) */
export function centsToInput(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const DECIMAL_2 = /^-?\d+(?:[.,]\d{1,2})?$/;

/**
 * Parses a user-entered amount with at most 2 decimals into cents without float error.
 * Returns null when the text is not a valid amount.
 */
export function parseCents(input: string): number | null {
  const text = input.trim().replace(/\s/g, "");
  if (!DECIMAL_2.test(text)) return null;
  const negative = text.startsWith("-");
  const [whole, frac = ""] = text.replace("-", "").split(/[.,]/);
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

/** "19.99" -> 1999 basis points; null if invalid or more than 2 decimals. */
export function parseRateBp(input: string): number | null {
  return parseCents(input); // same shape: number with up to 2 decimals, x100
}

/** 1999 -> "19.99" */
export function rateBpToInput(bp: number): string {
  return centsToInput(bp);
}

/** 1999 -> "19.99%" ; 0 -> "0%" */
export function formatRate(bp: number): string {
  return `${Number((bp / 100).toFixed(2))}%`;
}

/** Integer division rounding half away from zero (half-up for positive values). */
export function divRoundHalfUp(numerator: number, denominator: number): number {
  const sign = Math.sign(numerator) * Math.sign(denominator);
  const n = Math.abs(numerator);
  const d = Math.abs(denominator);
  return sign * Math.floor((2 * n + d) / (2 * d));
}
