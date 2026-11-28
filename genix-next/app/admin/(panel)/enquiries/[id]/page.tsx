import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getEnquiry } from "@/lib/server/enquiries";
import { INTERESTS, SOURCES, STATUSES, TYPES, label, topic } from "@/lib/enquiry-meta";
import { fmtDateTime, phoneDigits } from "@/lib/admin-format";
import { deleteEnquiry } from "../../../actions";
import { FollowUpForm } from "../../../_components/FollowUpForm";

export const metadata: Metadata = { title: "Enquiry" };

export default function EnquiryPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  return (
    <>
      <Link className="back" href="/admin">← All enquiries</Link>
      <Suspense fallback={<p className="loading">Loading…</p>}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}

const KIND = { autoreply: "Automatic reply", notify: "Team notification" } as const;

async function Detail({ params }: Pick<PageProps<"/admin/enquiries/[id]">, "params">) {
  const { id } = await params;
  const found = await getEnquiry(id);
  if (!found) notFound();
  const { enquiry: e, emails } = found;
  const enrol = e.source === "enrol";
  const tel = phoneDigits(e.phone);

  const facts: [string, React.ReactNode][] = [
    ["Email", <a key="e" href={`mailto:${e.email}`}>{e.email}</a>],
    ["Phone", e.phone ? <a key="p" href={`tel:${tel}`}>{e.phone}</a> : null],
    [enrol ? "Interested in" : "Enquiring as", enrol ? label(INTERESTS, e.interest || "unsure") : label(TYPES, e.type || "other")],
    ["Location", e.location],
    ["Education", e.education],
    ["Role / experience", e.role],
  ];

  return (
    <>
      <div className="ph">
        <div>
          <h1>{e.name}</h1>
          <div className="dt-meta">
            <span className={`pill ${e.status}`}>{STATUSES[e.status]}</span>
            <span className="pill src">{label(SOURCES, e.source)} form</span>
            <span>{topic(e)}</span>
            <span aria-hidden="true">·</span>
            <span>Received {fmtDateTime(e.createdAt)}</span>
          </div>
        </div>
      </div>

      <div className="dt-grid">
        <div>
          <section className="ac">
            <div className="ac-head"><h2>Details</h2></div>
            <dl className="facts-dl">
              {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <div className="quick">
              <a className="ab alt sm" href={`mailto:${e.email}?subject=${encodeURIComponent("Your enquiry with Genix Solutions")}`}>Reply by email</a>
              {tel && <a className="ab alt sm" href={`tel:${tel}`}>Call</a>}
              {tel.replace("+", "").length >= 8 && (
                <a className="ab alt sm" href={`https://wa.me/${tel.replace("+", "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              )}
            </div>
          </section>

          <section className="ac">
            <div className="ac-head"><h2>Message</h2></div>
            {e.message ? <pre className="msg-body">{e.message}</pre> : <p>No message was written.</p>}
          </section>
        </div>

        <div>
          <section className="ac">
            <div className="ac-head"><div><h2>Follow-up</h2><p>Only your team sees this.</p></div></div>
            <FollowUpForm id={e.id} status={e.status} notes={e.notes} />
          </section>

          <section className="ac">
            <div className="ac-head"><h2>Emails</h2></div>
            {emails.length ? (
              <ul className="mail-log">
                {emails.map((m) => (
                  <li key={m.id}>
                    <span className={`pill ${m.status}`}>{m.status[0].toUpperCase() + m.status.slice(1)}</span>
                    <span>{label(KIND, m.kind)} to {m.recipient}</span>
                    <small>{fmtDateTime(m.createdAt)}{m.detail ? ` · ${m.detail}` : ""}</small>
                  </li>
                ))}
              </ul>
            ) : <p>No emails yet. They are sent a few seconds after the form is submitted.</p>}
          </section>

          <section className="ac">
            <details className="danger-zone">
              <summary>Delete this enquiry…</summary>
              <p>This permanently removes {e.name}&apos;s details and its email history. Use it when someone asks for their data to be deleted.</p>
              <form action={deleteEnquiry}>
                <input type="hidden" name="id" value={e.id} />
                <button className="ab danger sm" type="submit">Yes, delete it</button>
              </form>
            </details>
          </section>
        </div>
      </div>
    </>
  );
}
