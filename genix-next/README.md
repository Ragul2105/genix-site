This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Admin and enquiry emails

Every enrol and contact form submission is saved to Postgres and can be read at `/admin`. Each one also sends a
notification email to the addresses listed in **Admin → Settings**; replying to it answers the person who enquired.
The person who enquired gets no automatic email.

### Local setup

```bash
cp .env.example .env            # then fill in AUTH_SECRET: openssl rand -base64 48
npm run db:up                   # Postgres on localhost:5433 + Mailpit (docker-compose.yml)
npm run db:migrate              # creates the tables (Drizzle migrations in db/migrations)
npm run admin:create -- you@example.com "Your Name"   # asks for a password (10+ characters)
npm run dev
```

Open `/admin` to sign in. Every email the site sends locally lands in Mailpit at http://localhost:8025.
Running `admin:create` again for an existing email resets that admin's password.

### Production (Vercel + Neon)

1. In Vercel, set `DATABASE_URL` to Neon's **pooled** connection string, plus `AUTH_SECRET`, `SITE_URL`, and the
   `SMTP_*` / `MAIL_FROM` settings for Brevo (see `.env.example`).
2. Run the migrations and create the first admin against Neon from your machine, with `DATABASE_URL` (pooled) and
   `DATABASE_URL_UNPOOLED` (direct, used for migrations) in `.env`: `npm run db:migrate`, then
   `npm run admin:create -- ...`. Values set in the shell win over `.env`, and `.env.local` wins over `.env`.
   Migrations are not run by the Vercel build on purpose: preview deployments would otherwise change the
   production database.
3. In Brevo, authenticate the sending domain (Senders, domains & dedicated IPs > Domains: add the DKIM and DMARC
   records it shows to the domain's DNS) and use an address on that domain as `MAIL_FROM`. Without this, Brevo
   rejects the sender or the emails land in spam. The free plan allows 300 emails a day.

The server functions run in Singapore (`sin1`, set in `vercel.json`) because the Neon database is there. Every admin
page queries the database, so running them anywhere else adds a long round trip to each query. If the database
moves, move the region with it.

### Database changes (Drizzle)

The tables are defined in `lib/server/schema.ts` and queried with [Drizzle ORM](https://orm.drizzle.team).
To change the database:

1. Edit `lib/server/schema.ts`.
2. `npm run db:generate -- --name what_changed` writes the SQL into `db/migrations/` (read it before committing).
3. `npm run db:migrate` applies it locally; run it against Neon before deploying code that needs it.

Commit the generated SQL and the `db/migrations/meta` files together, and never edit a migration that has already been
applied anywhere: make a new one instead. `npm run db:studio` opens a browser view of the data.
