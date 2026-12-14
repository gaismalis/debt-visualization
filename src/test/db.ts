import { openDb, runMigrations } from "@/db/connect";

/** Fresh in-memory database with all migrations applied. */
export function testDb() {
  const db = openDb(":memory:");
  runMigrations(db);
  return db;
}
