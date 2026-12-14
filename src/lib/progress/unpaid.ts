import "server-only";
import type { DB } from "@/db/connect";
import { loadProgress } from "./service";

/** Sum of minimum payments of debts whose real balance is still above 0. */
export function getUnpaidMinimumsCents(db: DB): number {
  return loadProgress(db).unpaidMinimumsCents;
}
