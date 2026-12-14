/**
 * Usage: pnpm hash-password [password]
 * Writes APP_PASSWORD_HASH (base64-encoded argon2id hash) into .env.local.
 * Use --print to print the line instead (for servers / Docker env files).
 */
import fs from "node:fs";
import path from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../src/lib/auth/password";
import { encodeHashForEnv } from "../src/lib/auth/password-hash-env";

async function main() {
  const args = process.argv.slice(2);
  const print = args.includes("--print");
  let password = args.find((a) => !a.startsWith("--"));
  if (!password) {
    const rl = createInterface({ input: stdin, output: stdout });
    password = await rl.question("Password: ");
    rl.close();
  }
  if (!password || password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }
  const line = `APP_PASSWORD_HASH=${encodeHashForEnv(await hashPassword(password))}`;
  if (print) {
    console.log(line);
    return;
  }
  const file = path.join(process.cwd(), ".env.local");
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const kept = existing.split("\n").filter((l) => l && !l.startsWith("APP_PASSWORD_HASH="));
  fs.writeFileSync(file, [...kept, line].join("\n") + "\n");
  console.log(`APP_PASSWORD_HASH written to ${file}`);
}

main();
