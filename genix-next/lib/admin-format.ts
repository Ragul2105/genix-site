/** Dates in the admin are shown in the business's time zone (ADMIN_TIMEZONE, default India). */
const TZ = process.env.ADMIN_TIMEZONE || "Asia/Kolkata";

const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });

export const fmtDate = (d: Date) => dateFmt.format(d);
export const fmtTime = (d: Date) => timeFmt.format(d);
export const fmtDateTime = (d: Date) => `${dateFmt.format(d)}, ${timeFmt.format(d)}`;

/** Digits only, for tel: and wa.me links. */
export const phoneDigits = (p: string) => p.replace(/[^\d+]/g, "");
