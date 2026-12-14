/**
 * APP_PASSWORD_HASH is stored base64-encoded because .env loaders expand "$" signs,
 * which argon2 hashes are full of. A raw "$argon2..." value is accepted too.
 */
export function encodeHashForEnv(hash: string): string {
  return Buffer.from(hash, "utf8").toString("base64");
}

export function decodeHashFromEnv(value: string | undefined): string {
  const v = (value ?? "").trim();
  if (!v) return "";
  if (v.startsWith("$argon2")) return v;
  return Buffer.from(v, "base64").toString("utf8");
}
