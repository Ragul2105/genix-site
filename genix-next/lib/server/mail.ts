import nodemailer, { type Transporter } from "nodemailer";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "./db";
import { emailLog, enquiries, notifyRecipients, type Enquiry } from "./schema";
import { INTERESTS, SOURCES, TYPES, label, topic } from "@/lib/enquiry-meta";

/**
 * Automatic emails for each new enquiry, sent over SMTP so any provider works:
 *  - locally: Mailpit from docker-compose.yml (SMTP_HOST=localhost, SMTP_PORT=1025, inbox at http://localhost:8025)
 *  - production: Brevo (smtp-relay.brevo.com, port 587, user = Brevo SMTP login, password = Brevo SMTP key).
 * Every send, failure or skip is written to email_log and shown on the enquiry in the admin.
 */

let transport: Transporter | null = null;
function mailer(): Transporter | null {
  if (!process.env.SMTP_HOST) return null;
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transport;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** For subjects and headers: one line, bounded. */
const oneLine = (s: string, max = 80) => s.replace(/[\r\n\t]+/g, " ").trim().slice(0, max);

function layout(title: string, bodyHtml: string, footer: string) {
  return `<!doctype html><html><body style="margin:0;background:#F1F6FF;font-family:Arial,Helvetica,sans-serif;color:#0B1F3A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F6FF;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0B1F3A;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold">Genix Solutions</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">
<h1 style="margin:0 0 16px;font-size:20px;color:#0B1F3A">${esc(title)}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:16px 28px;background:#F7F9FC;font-size:12px;line-height:1.5;color:#4A5B75">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function fields(e: Enquiry): [string, string][] {
  const rows: [string, string][] = [
    ["Form", label(SOURCES, e.source)],
    [e.source === "enrol" ? "Interested in" : "Enquiring as", e.source === "enrol" ? label(INTERESTS, e.interest) : label(TYPES, e.type)],
    ["Name", e.name],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Location", e.location],
    ["Education", e.education],
    ["Role / experience", e.role],
    ["Message", e.message],
  ];
  return rows.filter(([, v]) => v);
}

function notifyMessage(e: Enquiry, adminUrl: string) {
  const subject = `New ${e.source === "enrol" ? "enrolment enquiry" : "contact message"}: ${oneLine(e.name, 60)} (${topic(e)})`;
  const rows = fields(e);
  const html = layout(
    e.source === "enrol" ? "New enrolment enquiry" : "New contact message",
    `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">
${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #DCE5F2;color:#4A5B75;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #DCE5F2;white-space:pre-wrap">${esc(v)}</td></tr>`).join("\n")}
</table>
<p style="margin:24px 0 0"><a href="${esc(adminUrl)}" style="display:inline-block;background:#FFC83D;color:#0B1F3A;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:999px">Open in admin</a></p>
<p style="margin:16px 0 0;color:#4A5B75;font-size:13px">Reply to this email to answer ${esc(oneLine(e.name, 60))} directly.</p>`,
    "You are receiving this because your address is on the notification list in the Genix admin settings.",
  );
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nOpen in admin: ${adminUrl}`;
  return { subject, html, text };
}

/**
 * Deliberately fixed wording: only the first name and the chosen course are filled in, never the message, so the
 * form can't be used to send arbitrary text to someone else's address.
 */
function autoReplyMessage(e: Enquiry, siteUrl: string) {
  const first = oneLine(e.name, 40).split(" ")[0] || "there";
  const enrol = e.source === "enrol";
  const what = enrol
    ? e.interest && e.interest !== "unsure" && e.interest !== "trial" ? `the ${label(INTERESTS, e.interest)}` : "our QA training"
    : null;
  const lines = enrol
    ? [
        e.interest === "trial"
          ? "Thank you for asking for a free trial session. We have received your request and a member of our team will contact you soon to arrange it."
          : `Thank you for your interest in ${what}. We have received your enquiry and a member of our team will be in touch soon.`,
        "In the meantime, you can see what each course covers on our programme page:",
      ]
    : [
        "Thank you for contacting Genix Solutions. We have received your message and will get back to you soon.",
        "In the meantime, you can find out more about our training and testing services on our website:",
      ];
  const link = enrol ? `${siteUrl}/programme` : siteUrl;
  const subject = enrol ? "We've received your enquiry | Genix Solutions" : "We've received your message | Genix Solutions";
  const html = layout(
    `Hi ${first},`,
    `${lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join("\n")}
<p style="margin:0 0 22px"><a href="${esc(link)}" style="color:#2563EB">${esc(link.replace(/^https?:\/\//, ""))}</a></p>
<p style="margin:0">Genix Solutions</p>`,
    "You are receiving this because this email address was entered on a form on the Genix Solutions website. If that wasn't you, you can ignore this email.",
  );
  const text = `Hi ${first},\n\n${lines.join("\n\n")}\n${link}\n\nGenix Solutions\n\n--\nYou are receiving this because this email address was entered on a form on the Genix Solutions website. If that wasn't you, you can ignore this email.`;
  return { subject, html, text };
}

type Kind = (typeof emailLog.$inferInsert)["kind"];
type Outcome = (typeof emailLog.$inferInsert)["status"];
async function log(enquiryId: number, kind: Kind, recipient: string, status: Outcome, detail = "") {
  await db().insert(emailLog).values({ enquiryId, kind, recipient, status, detail: detail.slice(0, 500) });
}

/**
 * Throttle: at most one automatic reply per address every 10 minutes. Looks at earlier enquiries rather than sent
 * emails: an enquiry is saved before the visitor gets a response, so two quick submissions can't both slip through
 * while the first reply is still being sent.
 */
async function enquiredRecently(e: Enquiry) {
  const [row] = await db()
    .select({ id: enquiries.id })
    .from(enquiries)
    .where(and(
      sql`lower(${enquiries.email}) = lower(${e.email})`,
      lt(enquiries.id, e.id),
      gt(enquiries.createdAt, new Date(e.createdAt.getTime() - 10 * 60_000)),
    ))
    .limit(1);
  return Boolean(row);
}

/** Sends the team notification and the auto-reply for one enquiry. Never throws: outcomes go to email_log. */
export async function sendEnquiryEmails(enquiryId: number, baseUrl: string) {
  try {
    const [e] = await db().select().from(enquiries).where(eq(enquiries.id, enquiryId));
    if (!e) return;
    const siteUrl = (process.env.SITE_URL || baseUrl).replace(/\/+$/, "");
    const from = process.env.MAIL_FROM;
    const smtp = mailer();
    const recipients = (await db().select({ email: notifyRecipients.email }).from(notifyRecipients).orderBy(notifyRecipients.id))
      .map((r) => r.email);

    const send = async (kind: Kind, to: string, msg: { subject: string; html: string; text: string }, replyTo?: string) => {
      if (!smtp || !from) return log(enquiryId, kind, to, "skipped", "Email is not configured (SMTP_HOST / MAIL_FROM).");
      try {
        await smtp.sendMail({
          from, to, replyTo: replyTo || process.env.MAIL_REPLY_TO || undefined, ...msg,
          headers: { "Auto-Submitted": kind === "autoreply" ? "auto-replied" : "auto-generated" },
        });
        await log(enquiryId, kind, to, "sent");
      } catch (err) {
        console.error(`[mail] ${kind} for enquiry ${enquiryId} failed`, err);
        await log(enquiryId, kind, to, "failed", err instanceof Error ? err.message : String(err));
      }
    };

    if (recipients.length) await send("notify", recipients.join(", "), notifyMessage(e, `${siteUrl}/admin/enquiries/${e.id}`), e.email);
    else await log(enquiryId, "notify", "(none)", "skipped", "No notification addresses are set in Settings.");

    if (await enquiredRecently(e)) await log(enquiryId, "autoreply", e.email, "skipped", "This address already sent an enquiry in the last 10 minutes and got an automatic reply then.");
    else await send("autoreply", e.email, autoReplyMessage(e, siteUrl));
  } catch (err) {
    console.error(`[mail] could not process emails for enquiry ${enquiryId}`, err);
  }
}
