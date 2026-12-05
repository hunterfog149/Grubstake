# Grubstake MVP

Deal desk and position ledger for drilling contractors that take part of their fee in a junior miner's shares. Next.js, TypeScript, Tailwind CSS with shadcn/ui and Recharts, and Postgres (Drizzle).

## Run it

You need Node 22 and Docker.

```bash
cp .env.example .env
docker compose up -d        # Postgres 16 on localhost:5432
npm install
npm run db:reset            # create tables and load the sample data
npm run dev                 # http://localhost:3000
```

Already have Postgres? Point `DATABASE_URL` in `.env` at it and skip Docker.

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
docs/SPEC.md               product spec (exported from the Claude Doc)
docs/design/               the 10 MVP screens from the Claude Design canvas
drizzle/                   SQL migrations (0001: position view and append-only ledger guard; 0002: full term sheet fields and milestones)
src/db/schema.ts           all 25 tables from the spec's data model
src/db/seed.ts             fictional sample data that reproduces the design's numbers
src/lib/calc/              the 31 calculations, pure functions, tagged #1-#31 as in the spec
src/lib/calc/calc.test.ts  tests using the design's sample values
src/lib/data.ts            database reads → calculations → page data, plus the nightly alert job
src/app/                   deal desk (/), positions (/positions), exposure (/exposure), company profiles (/companies/[id])
src/lib/company.ts         one company's position, deals and filings for its profile
src/lib/search.ts          the top-bar search index (deals and positions)
src/components/            app shell, sidebar, page building blocks, sparkline
src/components/ui/         shadcn/ui components (add more with npx shadcn add <name>)
```

## Built so far

- Schema and migrations for all 25 tables, with a database trigger that keeps `ledger_entries` append-only.
- All 31 calculations from the spec, with 50 passing tests. Money, prices and share counts use exact decimal arithmetic. The seed runs its invoices through the real formulas, and the computed values match the design: 0.150 and 0.180 per share, 1,100,000 shares owed.
- The deal desk, positions and exposure screens, reading from Postgres. Their numbers match the design: book A$2.83M, the two limit breaches, A$1.21M sellable in 30 trading days, and the hold dates per lot.
- Company profiles (position, deals, filings) reached by clicking any company, and a search over deals and positions in the top bar (Ctrl/⌘+K).
- The full term sheet: pricing basis (VWAP, close or fixed) and anchor, invoice currency and FX, cash-only items, caps in A$, shares and % of issued capital, deemed approval, hold type, conditions, the fallback when shares can't be issued, schedule, and milestones (tracked, no releases). Hold type is recorded only: every hold runs `hold_months` until counsel confirms statutory periods per exchange.

## Next

1. Sign-in and row-level security by organization (the app currently runs as the one seeded contractor).
2. Requests and screening report (design: Request).
3. Term sheet builder with versions (design: Terms).
4. Exchange approvals (design: Approvals).
5. Invoices and share issuance (design: Invoices).
6. Onboarding: criteria and limits, spreadsheet import (design: Onboard-Criteria, Onboard-Import).
7. The junior's request form (design: Junior-NewRequest).
8. Market data and filings feeds (vendors to choose), replacing the seeded prices and filings.

## Decisions to make

These came up while building; each is a small product call.

- **Requests above a contractor's maximum.** Yarrie's sample request asks for 60% in shares, but Ironbark's maximum is 50%, so strict matching (#26) would never have shown it to Ironbark. Should requests over the maximum still reach a contractor as candidates for a counter-offer?
- **Issue due dates fall on business days.** INV-0412 was approved on Friday Nov 27, so 10 business days later is Friday Dec 11. The design said Dec 12, which is a Saturday.
- **Sellable in 30 days.** The app uses the next 30 trading days and shares each company's daily volume across its lots, so lots of the same company don't double count. The spec describes it per lot; update the spec to match, or tell me to change the code.
- **Currency of invoices for TSXV juniors.** The sample invoices Banfora in A$. Real deals may invoice in C$, which affects the issue price and cost basis.
- **Exchange holidays.** Trading days are weekdays for now.

Schema additions beyond the spec's table: `agreements.company_id` and `title`, `financings.currency`, `programs.submitted_at`. Worth adding to the spec.

All companies, tickers and figures in the sample data are fictional.
