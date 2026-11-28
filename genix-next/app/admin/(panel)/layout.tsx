import Link from "next/link";
import { Suspense } from "react";
import Logo from "@/components/Logo";
import { getAdmin } from "@/lib/server/auth";
import { logout } from "../actions";
import { NavLinks } from "../_components/NavLinks";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="as-side">
        <Link className="as-brand" href="/admin"><Logo size={32} /><div><b>Genix</b><span>Admin</span></div></Link>
        <Suspense fallback={<nav className="as-nav" aria-label="Admin" />}>
          <NavLinks />
        </Suspense>
        <div className="as-user">
          <Suspense fallback={null}><Who /></Suspense>
          <form action={logout}><button className="ab ghost sm" type="submit">Sign out</button></form>
        </div>
      </aside>
      <main className="as-main"><div className="as-wrap">{children}</div></main>
    </div>
  );
}

async function Who() {
  const me = await getAdmin();
  if (!me) return null;
  return <><b>{me.name || me.email}</b>{me.name && <span>{me.email}</span>}</>;
}
