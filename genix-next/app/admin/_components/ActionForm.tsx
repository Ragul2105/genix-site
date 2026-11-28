"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "../actions";

/** A form wired to a server action, showing its error or success message underneath. */
export function ActionForm({ action, children, className }: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      <fieldset disabled={pending} style={{ display: "contents" }}>{children}</fieldset>
      {state?.error && <p className="am err" role="alert" style={{ gridColumn: "1 / -1", flexBasis: "100%" }}>{state.error}</p>}
      {state?.ok && <p className="am ok" role="status" style={{ gridColumn: "1 / -1", flexBasis: "100%" }}>{state.ok}</p>}
    </form>
  );
}

export function Submit({ children, className = "ab pri" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending}>{pending ? "Working…" : children}</button>;
}
