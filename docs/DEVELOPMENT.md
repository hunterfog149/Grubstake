# Developing Grubstake

Next.js (App Router), TypeScript, Tailwind CSS with shadcn/ui and Recharts, and Postgres through Drizzle. The product itself is described in the [README](../README.md) and the full spec in [SPEC.md](SPEC.md).

## Run it

You need Node 22 and a Postgres database: Docker, a local install, or a hosted one such as Supabase.

```bash
cp .env.example .env
docker compose up -d        # Postgres 16 on localhost:5432 (skip if you use another database)
npm install
npm run db:reset            # create tables and load the sample data
npm run dev                 # http://localhost:3000
```

Using a hosted database? Put its connection string in `DATABASE_URL` in `.env`. On Supabase, use the **session pooler** string (port 5432): the transaction pooler doesn't support prepared statements, and the direct connection is IPv6 only. Restart `npm run dev` after changing `.env`.

The app calculates as of the latest trading day in the data (Dec 4, 2026 in the sample). Set `AS_OF=2026-12-04` in `.env` to pin it.

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit tests for every calculation in the spec |
| `npm run typecheck` | TypeScript check |
| `npm run db:generate` | New migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Load the sample data |
| `npm run db:reset` | Drop everything, migrate, seed (development only) |

## What's in here

```
docs/SPEC.md               product spec
docs/design/               the 10 MVP screens from the design canvas
drizzle/                   SQL migrations (0001: position view and append-only ledger guard; 0002: full term sheet fields and milestones; 0003: import rows with no matching company)
src/db/schema.ts           the data model (25 tables from the spec, plus milestones)
src/db/seed.ts             fictional sample data that reproduces the design's numbers
src/lib/calc/              the 31 calculations, pure functions, tagged #1-#31 as in the spec
src/lib/calc/calc.test.ts  tests using the design's sample values
src/lib/data.ts            database reads → calculations → page data, plus the nightly alert job
src/lib/company.ts         one company's position, deals and filings for its profile
src/lib/search.ts          the top-bar search index (companies, deals and positions)
src/lib/holdings.ts        ledger writes: add a holding, spreadsheet import (review, then confirm), record a sale
src/lib/import/parse.ts    reading a positions spreadsheet (CSV or pasted cells): columns, numbers, dates
src/app/positions/actions.ts  server actions behind the position forms
src/app/                   deal desk (/), positions (/positions), exposure (/exposure), company profiles (/companies/[id])
src/components/            app shell, sidebar, search, page building blocks, charts
src/components/ui/         shadcn/ui components (add more with npx shadcn add <name>)
```

## How the numbers are kept honest

- Every calculation is a pure function in `src/lib/calc/`, tagged with its number in the spec, and tested with the design's sample values.
- Money, prices and share counts use exact decimal arithmetic (decimal.js) and round once, at the precision the database stores: cents, 6-decimal prices, whole shares.
- Invoice prices, shares owed and the terms version that priced them are frozen when the invoice is approved.
- `ledger_entries` is append-only, enforced by a database trigger. Corrections are new entries with a reason.
- The seed runs its invoices through the real formulas: 0.150 and 0.180 per share, 1,100,000 shares owed.
- Forms never write positions directly. Adding a holding or importing a sheet appends `imported` ledger entries that trace back to an import row; a sale appends a negative `sold` entry and is refused if it sells shares still in a hold.
- Sign-in isn't built yet, so the server actions run as the one seeded contractor. They must check the signed-in organization once sign-in lands, since server actions accept direct requests.

## Decisions to make

These came up while building; each is a small product call.

- **Requests above a contractor's maximum.** Yarrie's sample request asks for 60% in shares, but Ironbark's maximum is 50%, so strict matching (#26) would never have shown it to Ironbark. Should requests over the maximum still reach a contractor as candidates for a counter-offer?
- **Issue due dates fall on business days.** INV-0412 was approved on Friday Nov 27, so 10 business days later is Friday Dec 11. The design said Dec 12, which is a Saturday.
- **Sellable in 30 days.** The app uses the next 30 trading days and shares each company's daily volume across its lots, so lots of the same company don't double count. The spec describes it per lot; update the spec to match, or change the code.
- **Invoice currency for TSXV juniors.** Each version of the terms now records the invoice currency and the FX rule. The sample still invoices Banfora (a C$ company) in A$; real deals may invoice in C$.
- **Statutory hold periods.** Hold type is recorded but not enforced: every hold runs `hold_months` until securities counsel confirms the statutory periods per exchange.
- **Exchange holidays.** Trading days are weekdays for now.

Schema additions beyond the spec's table: `agreements.company_id` and `title`, `financings.currency`, `programs.submitted_at`, the term sheet fields on `agreement_versions` and `invoices`, and the `milestones` and `milestone_progress` tables. Worth adding to the spec.
