import { NextResponse } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/server/session";

/** Clears the admin cookie and goes to the login page. */
export function GET(request: Request) {
  const res = NextResponse.redirect(new URL("/admin/login", request.url), 303);
  res.cookies.delete({ name: SESSION_COOKIE, path: sessionCookieOptions.path });
  return res;
}
