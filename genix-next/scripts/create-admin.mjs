// Creates an admin, or resets the password of an existing one (which also signs them out everywhere).
//   npm run admin:create -- someone@example.com "Their Name"
// Asks for the password, or reads it from ADMIN_PASSWORD.
import { createInterface } from "node:readline";
import { eq, sql } from "drizzle-orm";
import { db } from "../lib/server/db.ts";
import { adminUsers } from "../lib/server/schema.ts";
import { MIN_PASSWORD, hashPassword } from "../lib/server/password.ts";

const [email, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(" ").trim();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- someone@example.com "Their Name"');
  process.exit(1);
}

function ask(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); }; // hide what is typed
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); });
  });
}

const password = process.env.ADMIN_PASSWORD || (await ask("Password: "));
if (password.length < MIN_PASSWORD) {
  console.error(`The password must be at least ${MIN_PASSWORD} characters.`);
  process.exit(1);
}
if (!process.env.ADMIN_PASSWORD && (await ask("Repeat password: ")) !== password) {
  console.error("The passwords don't match.");
  process.exit(1);
}

try {
  const passwordHash = await hashPassword(password);
  const [existing] = await db()
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(sql`lower(${adminUsers.email}) = lower(${email})`);
  if (existing) {
    // a reset also unlocks the account and signs the admin out everywhere
    await db()
      .update(adminUsers)
      .set({
        passwordHash,
        ...(name && { name }),
        tokenVersion: sql`${adminUsers.tokenVersion} + 1`,
        failedLogins: 0,
        lockedUntil: null,
      })
      .where(eq(adminUsers.id, existing.id));
    console.log(`Password reset for ${email}.`);
  } else {
    await db().insert(adminUsers).values({ email, name, passwordHash });
    console.log(`Admin ${email} created.`);
  }
} finally {
  await db().$client.end();
}
