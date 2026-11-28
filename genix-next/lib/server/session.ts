import { SignJWT, jwtVerify } from "jose";

/**
 * Admin sessions are a signed JWT (HS256) in an httpOnly cookie scoped to /admin.
 * The token carries the admin's id and token_version; lib/server/auth.ts checks both against the database on
 * every request, so changing a password or removing an admin ends their sessions straight away.
 */
export const SESSION_COOKIE = "genix_admin";
export const SESSION_DAYS = 7;
const ISSUER = "genix-admin";

export type SessionClaims = { sub: string; tv: number };

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 random characters.");
  return new TextEncoder().encode(s);
}

export async function signSession(userId: string | number, tokenVersion: number): Promise<string> {
  return new SignJWT({ tv: tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

/** Signature, issuer and expiry only; null for anything missing, tampered or expired. */
export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: ISSUER, algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.tv !== "number") return null;
    return { sub: payload.sub, tv: payload.tv };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/admin",
  maxAge: SESSION_DAYS * 24 * 60 * 60,
};
