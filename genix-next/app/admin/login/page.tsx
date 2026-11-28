import type { Metadata } from "next";
import { Suspense } from "react";
import Logo from "@/components/Logo";
import { LoginForm } from "../_components/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="al">
      <div className="al-card">
        <div className="al-brand"><Logo size={36} /><div><b>Genix Solutions</b><br /><span>Admin</span></div></div>
        <h1>Sign in</h1>
        <p>Use the email and password you were given.</p>
        <Suspense fallback={<LoginForm next="" />}>
          <WithNext searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function WithNext({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  const next = (await searchParams).next;
  return <LoginForm next={typeof next === "string" ? next : ""} />;
}
