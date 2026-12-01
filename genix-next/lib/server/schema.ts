import { sql } from "drizzle-orm";
import { bigint, check, index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { Status } from "@/lib/enquiry-meta";

/**
 * The database tables. Change a table here, then `npm run db:generate -- --name what_changed` writes the SQL
 * migration into db/migrations and `npm run db:migrate` applies it.
 * Only type imports from "@/…": drizzle-kit and the scripts in /scripts load this file without the path alias.
 */

const id = () => bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const inList = (values: readonly string[]) => sql.raw(`(${values.map((v) => `'${v}'`).join(", ")})`);

// Keep in step with the keys in lib/enquiry-meta.ts.
export const ENQUIRY_SOURCES = ["enrol", "contact"] as const;
export const ENQUIRY_STATUSES = ["new", "contacted", "trial_booked", "enrolled", "closed"] as const;
// "autoreply" is no longer sent; it stays so log entries from before that change still read correctly.
export const EMAIL_KINDS = ["autoreply", "notify"] as const;
export const EMAIL_STATUSES = ["sent", "failed", "skipped"] as const;

export const adminUsers = pgTable("admin_users", {
  id: id(),
  email: text("email").notNull(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  // bumped on password change: every session token issued before it stops working
  tokenVersion: integer("token_version").notNull().default(0),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("admin_users_email_key").on(sql`lower(${t.email})`),
]);

/** Everything sent through the enrol and contact forms. */
export const enquiries = pgTable("enquiries", {
  id: id(),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  source: text("source").$type<(typeof ENQUIRY_SOURCES)[number]>().notNull(),
  type: text("type").notNull().default(""),
  interest: text("interest").notNull().default(""),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  location: text("location").notNull().default(""),
  education: text("education").notNull().default(""),
  role: text("role").notNull().default(""),
  message: text("message").notNull().default(""),
  status: text("status").$type<Status>().notNull().default("new"),
  notes: text("notes").notNull().default(""),
}, (t) => [
  index("enquiries_created_at_idx").on(t.createdAt.desc()),
  index("enquiries_status_idx").on(t.status),
  // enquiries from one address, newest first
  index("enquiries_email_idx").on(sql`lower(${t.email})`, t.createdAt.desc()),
  check("enquiries_source_check", sql`${t.source} in ${inList(ENQUIRY_SOURCES)}`),
  check("enquiries_status_check", sql`${t.status} in ${inList(ENQUIRY_STATUSES)}`),
]);

/** The team inboxes that get a copy of every new enquiry. */
export const notifyRecipients = pgTable("notify_recipients", {
  id: id(),
  email: text("email").notNull(),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("notify_recipients_email_key").on(sql`lower(${t.email})`),
]);

/** Every automatic email: sent, failed or skipped, shown on the enquiry in the admin. */
export const emailLog = pgTable("email_log", {
  id: id(),
  enquiryId: bigint("enquiry_id", { mode: "number" }).references(() => enquiries.id, { onDelete: "cascade" }),
  kind: text("kind").$type<(typeof EMAIL_KINDS)[number]>().notNull(),
  recipient: text("recipient").notNull(),
  status: text("status").$type<(typeof EMAIL_STATUSES)[number]>().notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [
  index("email_log_enquiry_idx").on(t.enquiryId),
  check("email_log_kind_check", sql`${t.kind} in ${inList(EMAIL_KINDS)}`),
  check("email_log_status_check", sql`${t.status} in ${inList(EMAIL_STATUSES)}`),
]);

export type Enquiry = typeof enquiries.$inferSelect;
export type NewEnquiry = typeof enquiries.$inferInsert;
