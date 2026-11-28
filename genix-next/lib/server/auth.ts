import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { adminUsers } from "./schema";
import { SESSION_COOKIE, sessionCookieOptions, signSession, verifySession } from "./session";

export type Admin = { id: number; email: string; name: string; tokenVersion: number };

/** The signed-in admin, checked against the database (still exists, token_version unchanged), or null. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const claims = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims || !/^\d{1,15}$/.test(claims.sub)) return null;
  const [row] = await db()
    .select({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, tokenVersion: adminUsers.tokenVersion })
    .from(adminUsers)
    .where(eq(adminUsers.id, Number(claims.sub)));
  return row && row.tokenVersion === claims.tv ? row : null;
});

/**
 * For pages and server actions: the admin, or off to the login page. Goes via /admin/signout, which clears the
 * cookie: a token that is still validly signed but no longer valid here (password changed, admin removed) would
 * otherwise bounce between the proxy and this check.
 */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/signout");
  return admin;
}

export async function startSession(userId: number, tokenVersion: number) {
  (await cookies()).set(SESSION_COOKIE, await signSession(String(userId), tokenVersion), sessionCookieOptions);
}

export async function endSession() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: sessionCookieOptions.path });
}
