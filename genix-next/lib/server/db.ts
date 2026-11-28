import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";

/**
 * One connection pool per server process, queried through Drizzle (tables in ./schema.ts). Locally DATABASE_URL
 * points at the Docker Postgres; in production at Neon's pooled connection string (the host with "-pooler"),
 * which is why prepared statements are off.
 * Kept free of "@/" imports so the scripts in /scripts can use it too.
 */
type Db = PostgresJsDatabase & { $client: postgres.Sql };
const g = globalThis as unknown as { __genixDb?: Db };

export function db(): Db {
  if (g.__genixDb) return g.__genixDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const client = postgres(url, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    onnotice: () => {},
  });
  g.__genixDb = drizzle({ client });
  return g.__genixDb;
}
