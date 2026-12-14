/** Decides what the proxy does with a request. Pure so it can be unit-tested. */
export type AccessDecision = "allow" | "redirect-sign-in" | "unauthorized";

export const PUBLIC_PATHS = ["/sign-in"];

export function decideAccess(input: {
  pathname: string;
  method: string;
  hasValidSession: boolean;
}): AccessDecision {
  if (PUBLIC_PATHS.some((p) => input.pathname === p)) return "allow";
  if (input.hasValidSession) return "allow";
  const isPageRequest = input.method === "GET" || input.method === "HEAD";
  if (isPageRequest && !input.pathname.startsWith("/api/")) return "redirect-sign-in";
  return "unauthorized";
}
