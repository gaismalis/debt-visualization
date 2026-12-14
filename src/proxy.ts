import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { decideAccess } from "@/lib/auth/access";
import { SESSION_COOKIE } from "@/lib/auth/cookie";
import { validateSession } from "@/lib/auth/service";

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const decision = decideAccess({
    pathname: request.nextUrl.pathname,
    method: request.method,
    hasValidSession: token ? validateSession(getDb(), token) : false,
  });
  if (decision === "allow") return NextResponse.next();
  if (decision === "redirect-sign-in") {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
