import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/** Single-row table (id is always 1). */
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  planStartMonth: text("plan_start_month").notNull(), // YYYY-MM
  targetCents: integer("target_cents").notNull().default(0),
  paidOffRule: text("paid_off_rule", { enum: ["rollover", "release"] })
    .notNull()
    .default("rollover"),
  currency: text("currency").notNull().default("EUR"),
});

export const incomeSource = sqliteTable("income_source", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  amountCents: integer("amount_cents").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const category = sqliteTable("category", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  group: text("group_name", { enum: ["bills", "expenses"] }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const debt = sqliteTable("debt", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  startBalanceCents: integer("start_balance_cents").notNull(),
  rateBp: integer("rate_bp").notNull(), // 19.99% -> 1999
  minPaymentCents: integer("min_payment_cents").notNull(),
  priority: integer("priority").notNull(), // 1 = paid first
});

export const payment = sqliteTable("payment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  debtId: integer("debt_id")
    .notNull()
    .references(() => debt.id, { onDelete: "cascade" }),
  month: text("month").notNull(), // YYYY-MM
  amountCents: integer("amount_cents").notNull(),
  kind: text("kind", { enum: ["regular", "extra"] }).notNull(),
  note: text("note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const balanceCorrection = sqliteTable(
  "balance_correction",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    debtId: integer("debt_id")
      .notNull()
      .references(() => debt.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    balanceCents: integer("balance_cents").notNull(),
  },
  (t) => [uniqueIndex("balance_correction_debt_month").on(t.debtId, t.month)],
);

export const session = sqliteTable("session", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

export const loginAttempt = sqliteTable("login_attempt", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  attemptedAt: integer("attempted_at", { mode: "timestamp_ms" }).notNull(),
  success: integer("success", { mode: "boolean" }).notNull(),
});
