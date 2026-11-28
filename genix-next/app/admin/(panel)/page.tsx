import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PAGE_SIZE, enquiryStats, listEnquiries, parseFilters, type Filters } from "@/lib/server/enquiries";
import { SOURCES, STATUSES, label, topic } from "@/lib/enquiry-meta";
import { fmtDate, fmtTime } from "@/lib/admin-format";

export const metadata: Metadata = { title: "Enquiries" };

export default function EnquiriesPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="loading">Loading enquiries…</p>}>
      <Enquiries searchParams={searchParams} />
    </Suspense>
  );
}

const qs = (f: Partial<Filters>) => {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.status) p.set("status", f.status);
  if (f.source) p.set("source", f.source);
  if (f.page && f.page > 1) p.set("page", String(f.page));
  const s = p.toString();
  return s ? `?${s}` : "";
};

async function Enquiries({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const f = parseFilters(await searchParams);
  const [{ rows, total }, stats] = await Promise.all([listEnquiries(f), enquiryStats()]);
  const filtered = Boolean(f.q || f.status || f.source);
  const from = total ? (f.page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(total, f.page * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="ph">
        <div>
          <h1>Enquiries</h1>
          <p>Everything submitted through the enrol and contact forms on the website.</p>
        </div>
        <div className="ph-actions">
          <a className="ab alt" href={`/admin/export${qs({ ...f, page: 1 })}`} download>Export CSV</a>
        </div>
      </div>

      <div className="kpis">
        <Link className="kpi on" href={`/admin${qs({ status: "new" })}`}><span>New</span><b>{stats.fresh}</b></Link>
        <div className="kpi"><span>Last 7 days</span><b>{stats.week}</b></div>
        <Link className="kpi" href={`/admin${qs({ status: "enrolled" })}`}><span>Enrolled</span><b>{stats.enrolled}</b></Link>
        <Link className="kpi" href="/admin"><span>All time</span><b>{stats.total}</b></Link>
      </div>

      <form className="filters" method="get" action="/admin" role="search">
        <div className="f-q">
          <label htmlFor="q">Search</label>
          <input id="q" name="q" type="search" defaultValue={f.q} placeholder="Name, email, phone or message" />
        </div>
        <div className="f-sel">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={f.status}>
            <option value="">Any status</option>
            {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="f-sel">
          <label htmlFor="source">Form</label>
          <select id="source" name="source" defaultValue={f.source}>
            <option value="">Both forms</option>
            {Object.entries(SOURCES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="f-btns">
          <button className="ab pri" type="submit">Filter</button>
          {filtered && <Link className="ab ghost" href="/admin">Clear</Link>}
        </div>
      </form>

      <div className="tbl-wrap">
        {rows.length ? (
          <table className="tbl">
            <thead>
              <tr><th>Name</th><th>About</th><th className="c-phone">Phone</th><th>Received</th><th>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.status === "new" ? "is-new" : undefined}>
                  <td className="who"><Link href={`/admin/enquiries/${r.id}`}>{r.name}</Link><span>{r.email}</span></td>
                  <td><span className="pill src">{label(SOURCES, r.source)}</span> {topic(r)}</td>
                  <td className="c-phone">{r.phone || "—"}</td>
                  <td className="when">{fmtDate(r.createdAt)}<span>{fmtTime(r.createdAt)}</span></td>
                  <td className="c-status"><span className={`pill ${r.status}`}>{STATUSES[r.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty">
            {filtered ? (
              <><b>No enquiries match these filters</b><p><Link href="/admin">Clear the filters</Link> to see everything.</p></>
            ) : (
              <><b>No enquiries yet</b><p>When someone fills in the enrol or contact form on the website, it appears here.</p></>
            )}
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="pager">
          <span>Showing {from}–{to} of {total}</span>
          <div>
            <Link className="ab alt sm" href={`/admin${qs({ ...f, page: f.page - 1 })}`} aria-disabled={f.page <= 1} tabIndex={f.page <= 1 ? -1 : undefined}>Previous</Link>
            <Link className="ab alt sm" href={`/admin${qs({ ...f, page: f.page + 1 })}`} aria-disabled={f.page >= pages} tabIndex={f.page >= pages ? -1 : undefined}>Next</Link>
          </div>
        </div>
      )}
    </>
  );
}
