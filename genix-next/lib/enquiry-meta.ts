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

export type Source = keyof typeof SOURCES;
export type Status = keyof typeof STATUSES;

export const isKey = <T extends object>(map: T, v: unknown): v is keyof T =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(map, v);

export const label = <T extends Record<string, string>>(map: T, v: string) => (isKey(map, v) ? map[v] : v);

/** What the enquiry is about, in one phrase: the course for enrolments, the enquirer type for contact messages. */
export const topic = (e: { source: string; interest: string; type: string }) =>
  e.source === "enrol" ? label(INTERESTS, e.interest || "unsure") : `${label(TYPES, e.type || "other")} enquiry`;
