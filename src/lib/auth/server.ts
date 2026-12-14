import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { SESSION_COOKIE } from "./cookie";
import { validateSession } from "./service";

/**
 * Guards every page and server action. The proxy already rejects requests without a
 * valid session; this is the defence-in-depth check close to the data.
 */
export async function requireSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!validateSession(getDb(), token)) redirect("/sign-in");
}
