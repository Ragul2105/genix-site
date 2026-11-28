import { exportEnquiries, parseFilters } from "@/lib/server/enquiries";
import { INTERESTS, SOURCES, STATUSES, TYPES, label } from "@/lib/enquiry-meta";
import { fmtDateTime } from "@/lib/admin-format";

/** CSV of the enquiries matching the list's current filters. Opens cleanly in Excel and Google Sheets. */
export async function GET(request: Request) {
  const f = parseFilters(Object.fromEntries(new URL(request.url).searchParams));
  const rows = await exportEnquiries(f);

  // Quote every cell; prefix cells that start like a formula so a spreadsheet won't run them.
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
  const header = ["ID", "Received", "Form", "Interested in", "Enquiring as", "Name", "Email", "Phone", "Location",
    "Education", "Role / experience", "Message", "Status", "Notes", "Last updated"];
  const lines = [header.map(cell).join(",")];
  for (const e of rows) {
    lines.push([
      String(e.id), fmtDateTime(e.createdAt), label(SOURCES, e.source), e.interest ? label(INTERESTS, e.interest) : "",
      e.type ? label(TYPES, e.type) : "", e.name, e.email, e.phone, e.location, e.education, e.role, e.message,
      label(STATUSES, e.status), e.notes, fmtDateTime(e.updatedAt),
    ].map(cell).join(","));
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="genix-enquiries-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
