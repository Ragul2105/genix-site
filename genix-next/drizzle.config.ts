import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "drizzle-kit";

// drizzle-kit loads .env itself; .env.local is read here. A value set in the shell wins over both.
// Migrations use the direct (unpooled) connection when there is one: Neon's pooler is for the site's queries.
const KEYS = ["DATABASE_URL", "DATABASE_URL_UNPOOLED"] as const;
if (existsSync(".env.local")) {
  const local = parseEnv(readFileSync(".env.local", "utf8"));
  for (const k of KEYS) if (!process.env[k] && local[k]) process.env[k] = local[k];
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/server/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "" },
  strict: true,
  verbose: true,
});
