import "server-only";
import { type DB, databasePath, openDb, runMigrations } from "./connect";

const globalForDb = globalThis as unknown as { __db?: DB };

/** Shared app database; migrations are applied on first use. */
export function getDb(): DB {
  if (!globalForDb.__db) {
    const db = openDb(databasePath());
    runMigrations(db);
    globalForDb.__db = db;
  }
  return globalForDb.__db;
}

export * as schema from "./schema";
