import { databasePath, openDb, runMigrations } from "../src/db/connect";

const file = databasePath();
runMigrations(openDb(file));
console.log(`Migrations applied to ${file}`);
