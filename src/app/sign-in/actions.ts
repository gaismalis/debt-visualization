"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { SESSION_COOKIE, cookieSecure } from "@/lib/auth/cookie";
import { decodeHashFromEnv } from "@/lib/auth/password-hash-env";
import { attemptSignIn, revokeSession } from "@/lib/auth/service";

export type SignInState = { error?: string };

const MESSAGES = {
  incorrect: "Incorrect password.",
  locked: "Too many failed attempts. Try again later.",
} as const;

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const password = String(formData.get("password") ?? "");
  const hash = decodeHashFromEnv(process.env.APP_PASSWORD_HASH);
  if (!hash) return { error: "APP_PASSWORD_HASH is not configured on the server." };

  const result = await attemptSignIn(getDb(), password, hash);
  if (!result.ok) return { error: MESSAGES[result.error] };

  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    expires: result.expiresAt,
  });
  redirect("/progress");
}

export async function signOut() {
  const store = await cookies();
  revokeSession(getDb(), store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
  redirect("/sign-in");
}
