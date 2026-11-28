import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettings } from "@/lib/server/enquiries";
import { fmtDateTime } from "@/lib/admin-format";
import { MIN_PASSWORD } from "@/lib/server/password";
import { addAdmin, addRecipient, removeAdmin, removeRecipient } from "../../actions";
import { ActionForm, Submit } from "../../_components/ActionForm";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <div className="ph"><div><h1>Settings</h1><p>Who gets told about new enquiries, and who can sign in here.</p></div></div>
      <Suspense fallback={<p className="loading">Loading…</p>}><Settings /></Suspense>
    </>
  );
}

async function Settings() {
  const { me, recipients, admins } = await getSettings();
  const smtpHost = process.env.SMTP_HOST;
  const from = process.env.MAIL_FROM;

  return (
    <>
      <section className="ac">
        <div className="ac-head">
          <div>
            <h2>Notification emails</h2>
            <p>Each address gets an email with the full details of every new enquiry. Replying to it goes straight to the person who enquired.</p>
          </div>
        </div>
        <ul className="rows">
          {recipients.length ? recipients.map((r) => (
            <li key={r.id}>
              <div className="r-main"><b>{r.email}</b></div>
              <form action={removeRecipient}><input type="hidden" name="id" value={r.id} /><button className="ab ghost sm" type="submit">Remove</button></form>
            </li>
          )) : <li className="empty-row">No addresses yet, so nobody is emailed about new enquiries. Add one below.</li>}
        </ul>
        <ActionForm action={addRecipient} className="inline-form">
          <div>
            <label htmlFor="r-email">Add an address</label>
            <input id="r-email" name="email" type="email" required placeholder="team@example.com" />
          </div>
          <Submit>Add</Submit>
        </ActionForm>
      </section>

      <section className="ac">
        <div className="ac-head">
          <div>
            <h2>Automatic emails</h2>
            <p>Every enquiry gets a short thank-you email, and the addresses above get a notification. Set up by your developer.</p>
          </div>
        </div>
        <dl className="cfg">
          <dt>Status</dt>
          <dd>{smtpHost && from ? "Sending" : "Not set up: emails are logged as skipped"}</dd>
          {smtpHost && <><dt>Mail server</dt><dd>{smtpHost}</dd></>}
          {from && <><dt>Sent from</dt><dd>{from}</dd></>}
        </dl>
      </section>

      <section className="ac">
        <div className="ac-head"><div><h2>Admin users</h2><p>People who can sign in to this admin.</p></div></div>
        <ul className="rows">
          {admins.map((a) => (
            <li key={a.id}>
              <div className="r-main">
                <b>{a.name || a.email}{a.id === me.id && <span className="you">You</span>}</b>
                <span>{a.name ? `${a.email} · ` : ""}{a.lastLoginAt ? `Last signed in ${fmtDateTime(a.lastLoginAt)}` : "Never signed in"}</span>
              </div>
              {a.id !== me.id && admins.length > 1 && (
                <details className="danger-zone">
                  <summary className="ab ghost sm">Remove…</summary>
                  <form action={removeAdmin}><input type="hidden" name="id" value={a.id} /><button className="ab danger sm" type="submit">Remove {a.name || "admin"}</button></form>
                </details>
              )}
            </li>
          ))}
        </ul>
        <h3 style={{ marginTop: 22 }}>Add an admin</h3>
        <ActionForm action={addAdmin} className="form-grid">
          <div><label htmlFor="a-name">Name</label><input id="a-name" name="name" type="text" autoComplete="off" /></div>
          <div><label htmlFor="a-email">Email</label><input id="a-email" name="email" type="email" required autoComplete="off" /></div>
          <div>
            <label htmlFor="a-pass">Temporary password</label>
            <input id="a-pass" name="password" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" />
          </div>
          <div><Submit>Add admin</Submit></div>
        </ActionForm>
      </section>
    </>
  );
}
