"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { DEFAULT_SORT, SORTS, SOURCES, STATUSES } from "@/lib/enquiry-meta";

type Values = { q: string; status: string; source: string; sort: string };

const TYPING_DELAY = 300;
const EMPTY: Values = { q: "", status: "", source: "", sort: DEFAULT_SORT };

function href(v: Values) {
  const p = new URLSearchParams();
  if (v.q.trim()) p.set("q", v.q.trim());
  if (v.status) p.set("status", v.status);
  if (v.source) p.set("source", v.source);
  if (v.sort && v.sort !== DEFAULT_SORT) p.set("sort", v.sort);
  const s = p.toString();
  return s ? `/admin?${s}` : "/admin";
}

/**
 * Search and filters that apply on their own: a dropdown as soon as it changes, the search box once typing pauses.
 * Any change goes back to page 1. The fields follow the address bar too, so a header sort, a KPI link or Clear shows
 * up here, except the search box while someone is typing in it.
 */
export function FilterBar({ initial }: { initial: Values }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [typing, setTyping] = useState(false);

  // follow the address bar when it changes from elsewhere (React's "adjust state on prop change" pattern)
  const fromUrl = href(initial);
  const [seen, setSeen] = useState(fromUrl);
  if (seen !== fromUrl) {
    setSeen(fromUrl);
    setV({ ...initial, q: typing ? v.q : initial.q });
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (next: Values, replace = false) => {
    clearTimeout(timer.current);
    startTransition(() => (replace ? router.replace : router.push)(href(next), { scroll: false }));
  };
  const pick = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = { ...v, [e.target.name]: e.target.value };
    setV(next);
    go(next);
  };
  const type = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...v, q: e.target.value };
    setV(next);
    clearTimeout(timer.current);
    // replace, not push: one history entry per search, not one per letter
    timer.current = setTimeout(() => go(next, true), TYPING_DELAY);
  };

  const changed = Boolean(v.q.trim() || v.status || v.source || v.sort !== DEFAULT_SORT);

  return (
    <form
      className="filters"
      method="get"
      action="/admin"
      role="search"
      aria-busy={pending}
      onSubmit={(e) => { e.preventDefault(); go(v, true); }}
    >
      <div className="f-q">
        <label htmlFor="q">Search</label>
        <input
          id="q" name="q" type="search" value={v.q} onChange={type} placeholder="Name, email, phone or message" autoComplete="off"
          onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
        />
      </div>
      <div className="f-sel">
        <label htmlFor="status">Status</label>
        <select id="status" name="status" value={v.status} onChange={pick}>
          <option value="">Any status</option>
          {Object.entries(STATUSES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <div className="f-sel">
        <label htmlFor="source">Form</label>
        <select id="source" name="source" value={v.source} onChange={pick}>
          <option value="">Both forms</option>
          {Object.entries(SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <div className="f-sel">
        <label htmlFor="sort">Sort by</label>
        <select id="sort" name="sort" value={v.sort} onChange={pick}>
          {Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <div className="f-btns">
        <span className="f-busy" role="status">{pending ? "Updating…" : ""}</span>
        {changed && <button className="ab ghost" type="button" onClick={() => { setV(EMPTY); go(EMPTY); }}>Clear</button>}
      </div>
    </form>
  );
}
