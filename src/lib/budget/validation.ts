import { z } from "zod";
import { isMonth } from "@/lib/month";
import { parseCents, parseRateBp } from "@/lib/money";

const name = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(100, "Name must be at most 100 characters.");

/** A text amount with ≤ 2 decimals, converted to cents. */
const amount = (opts: { min?: number; minExclusive?: number; label?: string } = {}) =>
  z.string().transform((value, ctx) => {
    const cents = parseCents(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Enter an amount with at most 2 decimals." });
      return z.NEVER;
    }
    if (opts.minExclusive !== undefined && cents <= opts.minExclusive) {
      ctx.addIssue({ code: "custom", message: "Must be greater than 0." });
      return z.NEVER;
    }
    if (opts.min !== undefined && cents < opts.min) {
      ctx.addIssue({ code: "custom", message: "Must be 0 or more." });
      return z.NEVER;
    }
    return cents;
  });

const rate = z.string().transform((value, ctx) => {
  const bp = parseRateBp(value);
  if (bp === null || bp < 0 || bp > 10_000) {
    ctx.addIssue({
      code: "custom",
      message: "Enter a rate from 0 to 100 with at most 2 decimals.",
    });
    return z.NEVER;
  }
  return bp;
});

export const incomeSchema = z.object({ name, amountCents: amount({ min: 0 }) });

export const categorySchema = z.object({
  name,
  group: z.enum(["bills", "expenses"], { message: "Choose Bills or Expenses." }),
  amountCents: amount({ min: 0 }),
});

export const debtSchema = z.object({
  name,
  startBalanceCents: amount({ minExclusive: 0 }),
  rateBp: rate,
  minPaymentCents: amount({ min: 0 }),
});

export const settingsSchema = z.object({
  targetCents: amount({ min: 0 }),
  paidOffRule: z.enum(["rollover", "release"]),
  planStartMonth: z.string().refine(isMonth, "Choose a month."),
});

export type FieldErrors = Record<string, string>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
