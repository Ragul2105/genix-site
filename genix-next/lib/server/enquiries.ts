import { and, asc, count, desc, eq, ilike, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "./db";
import { requireAdmin } from "./auth";
import { adminUsers, emailLog, enquiries, notifyRecipients, type Enquiry } from "./schema";
import { STATUSES, SOURCES, isKey, type Status } from "@/lib/enquiry-meta";

/** Admin reads. Each exported function checks the session itself (Data Access Layer), so no caller can skip it. */

export const PAGE_SIZE = 25;

export type { Enquiry };

/** List orders, as "<column>-<direction>". The first is the default. */
export const SORTS = {
  "received-desc": "Newest first",
  "received-asc": "Oldest first",
  "name-asc": "Name A–Z",
  "name-desc": "Name Z–A",
  "status-asc": "Status: New → Closed",
  "status-desc": "Status: Closed → New",
  "form-asc": "Form: Contact first",
  "form-desc": "Form: Enrolment first",
} as const;
export type Sort = keyof typeof SORTS;
export const DEFAULT_SORT: Sort = "received-desc";

export type Filters = { q: string; status: string; source: string; sort: Sort; page: number };

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one("page"), 10) || 1));
  return {
    q: one("q").trim().slice(0, 100),
    status: isKey(STATUSES, one("status")) ? one("status") : "",
    source: isKey(SOURCES, one("source")) ? one("source") : "",
    sort: isKey(SORTS, one("sort")) ? (one("sort") as Sort) : DEFAULT_SORT,
    page,
  };
}

function where(f: Filters): SQL | undefined {
  const like = `%${f.q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  return and(
    f.status ? eq(enquiries.status, f.status as Status) : undefined,
    f.source ? eq(enquiries.source, f.source as Enquiry["source"]) : undefined,
    f.q ? or(ilike(enquiries.name, like), ilike(enquiries.email, like), ilike(enquiries.phone, like), ilike(enquiries.message, like)) : undefined,
  );
}

/** Statuses in workflow order, not alphabetical. */
const statusRank = sql`array_position(array[${sql.raw(Object.keys(STATUSES).map((k) => `'${k}'`).join(","))}]::text[], ${enquiries.status})`;
const SORT_KEYS: Record<string, (AnyColumn | SQL)[]> = {
  received: [enquiries.createdAt],
  name: [sql`lower(${enquiries.name})`],
  status: [statusRank, enquiries.createdAt],
  form: [enquiries.source, enquiries.interest, enquiries.type, enquiries.createdAt],
};

/** ORDER BY for a sort, with the id last so rows never swap places between pages. */
function orderBy(sort: Sort) {
  const [key, dir] = sort.split("-");
  const by = dir === "asc" ? asc : desc;
  return [...SORT_KEYS[key].map((c) => by(c)), by(enquiries.id)];
}

export async function listEnquiries(f: Filters) {
  await requireAdmin();
  const w = where(f);
  const [rows, total] = await Promise.all([
    db()
      .select({
        id: enquiries.id, createdAt: enquiries.createdAt, source: enquiries.source, type: enquiries.type,
        interest: enquiries.interest, name: enquiries.name, email: enquiries.email, phone: enquiries.phone,
        status: enquiries.status,
      })
      .from(enquiries)
      .where(w)
      .orderBy(...orderBy(f.sort))
      .limit(PAGE_SIZE)
      .offset((f.page - 1) * PAGE_SIZE),
    db().$count(enquiries, w),
  ]);
  return { rows, total };
}

/** Every matching enquiry, for the CSV export. */
export async function exportEnquiries(f: Filters) {
  await requireAdmin();
  return db().select().from(enquiries).where(where(f)).orderBy(...orderBy(f.sort));
}

const countWhere = (cond: SQL) => sql<number>`count(*) filter (where ${cond})`.mapWith(Number);

export async function enquiryStats() {
  await requireAdmin();
  const [s] = await db()
    .select({
      total: count(),
      fresh: countWhere(eq(enquiries.status, "new")),
      week: countWhere(sql`${enquiries.createdAt} > now() - interval '7 days'`),
      enrolled: countWhere(eq(enquiries.status, "enrolled")),
    })
    .from(enquiries);
  return s;
}

export async function getEnquiry(id: string) {
  await requireAdmin();
  if (!/^\d{1,15}$/.test(id)) return null;
  const n = Number(id);
  const [[enquiry], emails] = await Promise.all([
    db().select().from(enquiries).where(eq(enquiries.id, n)),
    db()
      .select({ id: emailLog.id, kind: emailLog.kind, recipient: emailLog.recipient, status: emailLog.status, detail: emailLog.detail, createdAt: emailLog.createdAt })
      .from(emailLog)
      .where(eq(emailLog.enquiryId, n))
      .orderBy(asc(emailLog.createdAt), asc(emailLog.id)),
  ]);
  return enquiry ? { enquiry, emails } : null;
}

export async function getSettings() {
  const me = await requireAdmin();
  const [recipients, admins] = await Promise.all([
    db().select({ id: notifyRecipients.id, email: notifyRecipients.email }).from(notifyRecipients).orderBy(notifyRecipients.id),
    db()
      .select({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, lastLoginAt: adminUsers.lastLoginAt })
      .from(adminUsers)
      .orderBy(adminUsers.id),
  ]);
  return { me, recipients, admins };
}
