import { after } from "next/server";
import { db } from "@/lib/server/db";
import { enquiries, type NewEnquiry } from "@/lib/server/schema";
import { sendEnquiryEmails } from "@/lib/server/mail";
import { INTERESTS, TYPES, isKey } from "@/lib/enquiry-meta";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: pretend success so bots learn nothing.
  if (clean(body.website)) return Response.json({ ok: true });

  const source = clean(body.source) === "enrol" ? "enrol" : "contact";
  const type = clean(body.type);
  const interest = clean(body.interest);
  const enquiry = {
    source,
    type: source === "contact" && isKey(TYPES, type) ? type : "",
    interest: source === "enrol" && isKey(INTERESTS, interest) ? interest : "",
    name: clean(body.name, 120),
    email: clean(body.email, 254),
    phone: clean(body.phone, 40),
    location: clean(body.loc),
    education: clean(body.edu),
    role: clean(body.role),
    message: clean(body.msg, 4000),
  } satisfies NewEnquiry;

  if (!enquiry.name) return Response.json({ error: "Please enter your name." }, { status: 400 });
  if (!EMAIL.test(enquiry.email)) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (source === "enrol" && !enquiry.phone) return Response.json({ error: "Please enter your phone number." }, { status: 400 });
  if (body.consent !== "on" && body.consent !== true) return Response.json({ error: "Please accept the Privacy Policy to continue." }, { status: 400 });

  // Save first: the enquiry is safe in the database even if an email later fails.
  let id: number;
  try {
    const [row] = await db().insert(enquiries).values(enquiry).returning({ id: enquiries.id });
    id = row.id;
  } catch (err) {
    console.error("[enquiry] could not save", err);
    return Response.json({ error: "We could not send your message. Please try again later." }, { status: 503 });
  }

  // Emails go out after the response, so the visitor never waits on the mail server.
  const origin = new URL(request.url).origin;
  after(() => sendEnquiryEmails(id, origin));

  return Response.json({ ok: true });
}
