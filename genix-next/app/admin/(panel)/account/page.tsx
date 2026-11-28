import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/server/auth";
import { MIN_PASSWORD } from "@/lib/server/password";
import { changePassword } from "../../actions";
import { ActionForm, Submit } from "../../_components/ActionForm";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <>
      <div className="ph"><div><h1>My account</h1><Suspense fallback={<p>&nbsp;</p>}><Me /></Suspense></div></div>
      <section className="ac narrow">
        <div className="ac-head"><div><h2>Change password</h2><p>At least {MIN_PASSWORD} characters. Changing it signs you out on every other device.</p></div></div>
        <ActionForm action={changePassword}>
          <div><label htmlFor="current">Current password</label><input id="current" name="current" type="password" required autoComplete="current-password" /></div>
          <div><label htmlFor="next">New password</label><input id="next" name="next" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" /></div>
          <div><label htmlFor="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" /></div>
          <div><Submit>Change password</Submit></div>
        </ActionForm>
      </section>
    </>
  );
}

async function Me() {
  const me = await requireAdmin();
  return <p>Signed in as {me.name ? `${me.name} (${me.email})` : me.email}</p>;
}
