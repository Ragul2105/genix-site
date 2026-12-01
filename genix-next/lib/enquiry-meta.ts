/** Allowed values from the website forms (components/EnquiryForm.tsx) and their labels in the admin and emails. */

export const SOURCES = { enrol: "Enrolment", contact: "Contact" } as const;

export const TYPES = {
  learner: "Learner",
  business: "Business",
  other: "Other",
} as const;

export const INTERESTS = {
  trial: "Free trial session",
  foundation: "QA Foundation Programme",
  advanced: "QA Advanced Programme",
  pathway: "Complete QA Learning Pathway",
  unsure: "Not sure yet",
} as const;

export const STATUSES = {
  new: "New",
  contacted: "Contacted",
  trial_booked: "Trial booked",
  enrolled: "Enrolled",
  closed: "Closed",
} as const;

/** List orders, as "<column>-<direction>". The first is the default. */
export const SORTS = {
  "received-desc": "Newest first",
  "received-asc": "Oldest first",
  "name-asc": "Name A–Z",
  "name-desc": "Name Z–A",
  "status-asc": "Status: New → Closed",
  "status-desc": "Status: Closed → New",
  "form-asc": "Form: Contact first",
  "form-desc": "Form: Enrolment first",
} as const;
export type Sort = keyof typeof SORTS;
export const DEFAULT_SORT: Sort = "received-desc";

export type Source = keyof typeof SOURCES;
export type Status = keyof typeof STATUSES;

export const isKey = <T extends object>(map: T, v: unknown): v is keyof T =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(map, v);

export const label = <T extends Record<string, string>>(map: T, v: string) => (isKey(map, v) ? map[v] : v);

/** What the enquiry is about, in one phrase: the course for enrolments, the enquirer type for contact messages. */
export const topic = (e: { source: string; interest: string; type: string }) =>
  e.source === "enrol" ? label(INTERESTS, e.interest || "unsure") : `${label(TYPES, e.type || "other")} enquiry`;
