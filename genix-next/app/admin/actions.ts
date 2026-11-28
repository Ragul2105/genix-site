"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/server/db";
import { adminUsers, enquiries, notifyRecipients } from "@/lib/server/schema";
import { endSession, requireAdmin, startSession } from "@/lib/server/auth";
import { DUMMY_HASH, MIN_PASSWORD, hashPassword, verifyPassword } from "@/lib/server/password";
import { STATUSES, isKey } from "@/lib/enquiry-meta";

/** Every action re-checks the session itself (requireAdmin); server actions are public endpoints. */

export type FormState = { error?: string; ok?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (fd: FormData, k: string, max = 500) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};
/** A database id from a form field, or null. */
const idOf = (fd: FormData) => {
  const v = str(fd, "id", 20);
  return /^\d{1,15}$/.test(v) ? Number(v) : null;
};
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

/* ---------- sign in / out ---------- */

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email", 254).toLowerCase();
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string).slice(0, 200) : "";
  const next = str(fd, "next", 300);
  if (!email || !password) return { error: "Enter your email and password." };

  const [user] = await db()
    .select({
      id: adminUsers.id,
      passwordHash: adminUsers.passwordHash,
      tokenVersion: adminUsers.tokenVersion,
      // compared with the database clock, which also set the lock
      locked: sql<boolean>`coalesce(${adminUsers.lockedUntil} > now(), false)`,
      minutes: sql<number>`ceil(extract(epoch from (${adminUsers.lockedUntil} - now())) / 60)::int`,
    })
    .from(adminUsers)
    .where(sql`lower(${adminUsers.email}) = ${email}`);

  if (user?.locked) return { error: `Too many failed attempts. Try again in ${user.minutes} minute${user.minutes === 1 ? "" : "s"}.` };

  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    if (user) {
      // the 5th failure in a row locks the account and starts the count again
      const tooMany = sql`${adminUsers.failedLogins} + 1 >= ${MAX_FAILS}`;
      await db()
        .update(adminUsers)
        .set({
          failedLogins: sql`case when ${tooMany} then 0 else ${adminUsers.failedLogins} + 1 end`,
          lockedUntil: sql`case when ${tooMany} then now() + make_interval(mins => ${LOCK_MINUTES}) else ${adminUsers.lockedUntil} end`,
        })
        .where(eq(adminUsers.id, user.id));
    }
    return { error: "That email and password don't match." };
  }

  await db()
    .update(adminUsers)
    .set({ failedLogins: 0, lockedUntil: null, lastLoginAt: sql`now()` })
    .where(eq(adminUsers.id, user.id));
  await startSession(user.id, user.tokenVersion);
  redirect(next.startsWith("/admin") && !next.startsWith("/admin/login") && !next.includes("//") ? next : "/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

/* ---------- enquiries ---------- */

export async function updateEnquiry(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = idOf(fd);
  const status = str(fd, "status", 20);
  const notes = str(fd, "notes", 5000);
  if (id === null || !isKey(STATUSES, status)) return { error: "Invalid update." };
  await db().update(enquiries).set({ status, notes, updatedAt: sql`now()` }).where(eq(enquiries.id, id));
  refresh();
  return { ok: "Saved." };
}

export async function deleteEnquiry(fd: FormData) {
  await requireAdmin();
  const id = idOf(fd);
  if (id !== null) await db().delete(enquiries).where(eq(enquiries.id, id));
  redirect("/admin");
}

/* ---------- settings: notification addresses ---------- */

export async function addRecipient(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const email = str(fd, "email", 254);
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if ((await db().$count(notifyRecipients)) >= 20) return { error: "You can have up to 20 notification addresses." };
  const added = await db().insert(notifyRecipients).values({ email }).onConflictDoNothing().returning({ id: notifyRecipients.id });
  if (!added.length) return { error: "That address is already on the list." };
  refresh();
  return { ok: `${email} will now get every new enquiry.` };
}

export async function removeRecipient(fd: FormData) {
  await requireAdmin();
  const id = idOf(fd);
  if (id !== null) await db().delete(notifyRecipients).where(eq(notifyRecipients.id, id));
  refresh();
}

/* ---------- settings: admin users ---------- */

export async function addAdmin(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const email = str(fd, "email", 254);
  const name = str(fd, "name", 100);
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (password.length < MIN_PASSWORD || password.length > 200) return { error: `The password must be at least ${MIN_PASSWORD} characters.` };
  const added = await db()
    .insert(adminUsers)
    .values({ email, name, passwordHash: await hashPassword(password) })
    .onConflictDoNothing()
    .returning({ id: adminUsers.id });
  if (!added.length) return { error: "An admin with that email already exists." };
  refresh();
  return { ok: `${email} can now sign in. Share the password with them securely and ask them to change it.` };
}

export async function removeAdmin(fd: FormData) {
  const me = await requireAdmin();
  const id = idOf(fd);
  if (id === null || id === me.id) return;
  // never removes the last admin
  await db().delete(adminUsers).where(and(eq(adminUsers.id, id), sql`(select count(*) from ${adminUsers}) > 1`));
  refresh();
}

/* ---------- account ---------- */

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const get = (k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");
  const current = get("current"), next = get("next"), confirm = get("confirm");
  if (next.length < MIN_PASSWORD || next.length > 200) return { error: `Your new password must be at least ${MIN_PASSWORD} characters.` };
  if (next !== confirm) return { error: "The new passwords don't match." };

  const [row] = await db().select({ passwordHash: adminUsers.passwordHash }).from(adminUsers).where(eq(adminUsers.id, me.id));
  if (!row || !(await verifyPassword(current, row.passwordHash))) return { error: "Your current password is wrong." };

  // bumping token_version signs out every other session; this one gets a fresh token
  const [u] = await db()
    .update(adminUsers)
    .set({ passwordHash: await hashPassword(next), tokenVersion: sql`${adminUsers.tokenVersion} + 1` })
    .where(eq(adminUsers.id, me.id))
    .returning({ tokenVersion: adminUsers.tokenVersion });
  await startSession(me.id, u.tokenVersion);
  return { ok: "Password changed. You've been signed out everywhere else." };
}
