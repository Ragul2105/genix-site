"use client";
import { startTransition, useActionState, useState } from "react";
import { updateEnquiry } from "../actions";
import { STATUSES, type Status } from "@/lib/enquiry-meta";

/**
 * Status and notes. Submitted from onSubmit rather than the action prop: a form action is followed by a native
 * form.reset(), which would put the select back to the option the server first rendered as selected.
 */
export function FollowUpForm({ id, status, notes }: { id: number; status: Status; notes: string }) {
  const [state, action, pending] = useActionState(updateEnquiry, undefined);
  const [s, setS] = useState<string>(status);
  const [n, setN] = useState(notes);
  return (
    <form
      className="stack"
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div>
        <label htmlFor="status">Status</label>
        <select id="status" name="status" value={s} onChange={(e) => setS(e.target.value)}>
          {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="notes">Internal notes</label>
        <textarea id="notes" name="notes" rows={5} value={n} onChange={(e) => setN(e.target.value)}
          placeholder="e.g. Called on Monday, booked a trial for Saturday" />
      </div>
      <div><button className="ab pri" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button></div>
      {state?.error && <p className="am err" role="alert">{state.error}</p>}
      {state?.ok && !pending && <p className="am ok" role="status">{state.ok}</p>}
    </form>
  );
}
