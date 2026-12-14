import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type DB = ReturnType<typeof openDb>;

export const MIGRATIONS_DIR = path.join(process.cwd(), "drizzle");

/** Opens (and creates if needed) a SQLite database file. Use ":memory:" for tests. */
export function openDb(file: string) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}

export function runMigrations(db: DB) {
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });
}

export function databasePath() {
  return process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "app.db");
}
