# Grubstake

**The deal desk and position ledger for mining services paid in shares.**

Junior mining companies often pay their drilling contractors partly in shares instead of cash. Grubstake makes those deals fast to agree, clean to settle and easy to track afterwards.

The name comes from the gold-rush term for supplies given to a prospector in return for a share of what they found.

## The problem

Junior explorers are short of cash. Some are struggling to close financings of just $2–3 million, yet they still need to drill to prove up their projects. Drill-for-equity deals already fill part of that gap: [Topdrill](https://stockhead.com.au/resources/driller-and-dealers-the-bold-contractor-youve-barely-heard-of-growing-was-exploration-scene), a contractor in Western Australia, does deals of $500,000–$1 million and typically takes up to half the drilling cost in shares, and [Geodrill](https://stockhead.com.au/?p=271439) does the same in Africa.

But every deal is negotiated by hand, with a lawyer, a broker and a spreadsheet. A contractor that does several ends up holding stakes in many small listed companies, each with its own hold periods, issuance schedule and exchange paperwork, and no tool to screen the deals, track the positions or know when it can sell.

## Who it's for

| | Who | What Grubstake gives them |
| --- | --- | --- |
| **Drilling contractors** (the customer) | Owners and CFOs of mid-sized drilling firms that already accept shares | Screen which projects deserve equity; agree standard terms; track every position, hold period and its value; know when they can sell |
| **Junior explorers** (free) | CEOs and CFOs of listed explorers under about $100M market cap, raising a few million at a time | Find contractors who take shares; standard terms that pass exchange approval; less cash spent per metre drilled |
| **Other service providers** (phase 2) | Assay labs, geological consultants, camp and helicopter firms | The same, for smaller tickets |
| **Buyers of positions** (phase 3) | Family offices, resource funds, royalty companies | Vetted deal flow with a clean position history |

The focus is juniors listed on the ASX and the TSX Venture Exchange (which to start with is still open), with the first 5–10 contractors as design partners.

## How a deal works

1. **Request.** A junior posts a drill program: metres, budget, timing and the share of the cost it wants to pay in shares. It reaches only contractors whose criteria match, and each contractor stays anonymous until it responds.
2. **Screen.** The contractor sees a screening report from public data: market cap, cash runway, recent financings, trading volume and news, with a source for every number.
3. **Agree terms.** Both sides edit a standard drill-for-equity term sheet, with every version kept: the share of each invoice paid in shares, the pricing basis (such as a 5-day VWAP less a discount), floor price, caps, hold period, conditions and milestones.
4. **Sign and approve.** The signed agreement goes through the exchange's approval steps, tracked to completion.
5. **Drill and issue.** Each invoice computes the shares owed at the agreed price, frozen when the junior approves it. Each issuance is checked against what was owed, and mismatches are flagged to both sides.
6. **Manage and sell.** Shares enter the contractor's ledger only once issued. The contractor sees value, gain or loss, concentration, hold dates and how fast each position could be sold, and gets alerts when holds end or prices drop.

## Product

Built so far, running on Postgres with sample data:

- **Deal desk.** New requests, open alerts and signed deals in one place.
- **Positions.** Every holding with cost basis, value, gain or loss and next hold date, each lot traced to its invoice and agreement or to the spreadsheet row it was imported from. Ledger entries are never edited; corrections are new entries with a reason.
- **Exposure.** Share of book by company, commodity, country and exchange against the contractor's limits; how much could be sold in the next 30 trading days; when holds end.
- **Company profiles.** One page per company with the position, every deal (terms with version changes, exchange approval steps, invoices and issuances, milestones, history) and its filings.
- **Search** across companies, deals and positions from the top bar.
- **Entering positions.** Add a holding, import a spreadsheet (each row is matched to a listed company and reviewed before anything is added), and record sales, which are refused if the shares are still in a hold.
- **All 31 calculations from the spec** (invoice splits, issue prices, shares owed, cost basis, liquidity, limits and more), tested and computed with exact decimal arithmetic.

Next: sign-in with data separated by organization, the request and screening screens, the interactive term sheet builder, exchange approvals, invoice and issuance entry, adding deals and companies by hand, contractor criteria and limits, the junior's request form, and live market data and filings feeds.

## Market

The money moving between juniors, investors and suppliers is large; the slice Grubstake can charge on at first is small, so the plan widens beyond drilling over time.

- Junior and intermediate miners raised **$21.43B in 2025**, more than double 2024. ([S&P Global](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/03/world-exploration-trends-2026-what-the-latest-data-says-about-budgets-risk-appetite-and-the-project-pipeline))
- Global nonferrous exploration budgets are forecast at **$16.5B in 2026**, up from $12.4B in 2025. Juniors' share fell 13% to $4.39B in 2025. ([S&P Global](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/10/global-nonferrous-exploration-budgets-growth-2026-gold-copper), [Crux Investor](https://www.cruxinvestor.com/posts/shrinking-discovery-budgets-raise-the-value-of-funded-explorers))
- If 5% of junior exploration budgets were paid in shares, a 1–2% settlement fee would be worth about **$2–4M a year**. That 5% is an assumption and the most important number to test in contractor interviews.
- Royalty and streaming companies, the natural buyers of positions later, have deployed **$44.7B since 2004**, 23% of it to juniors. ([Rule Investment Newsletter](https://realrickrule.substack.com/p/royalty-and-streaming-companies))

## Positioning

Plenty of platforms connect miners with investors, buyers or suppliers: capital-raising sites, project marketplaces, procurement tools and research platforms. None handles paying for services in shares. Today's real competitor is a contractor's own deal desk, a corporate lawyer and a spreadsheet, which works for a few deals a year and breaks as positions pile up.

Grubstake owns one transaction that already happens, services paid in shares, and the ledger of positions that builds up after it. Matching is a feature; the record of every deal, issuance and position is the product.

## Business model

Contractors pay; juniors use it free.

| Stream | Who pays | Phase |
| --- | --- | --- |
| Contractor workspace, by seats or positions tracked | Contractor | MVP |
| Flat settlement fee per signed agreement | Contractor, or split with the junior | MVP |
| Payments and escrow on the cash part of invoices, through a licensed partner | Payer | Phase 2 |
| Sale of positions to funds and family offices, through a licensed partner | Seller or buyer | Phase 3 |

Fees are flat per agreement, not a percentage of the shares, until securities counsel approves anything tied to their value. Pricing is still to be set.

## Status

Early MVP, built to run a pilot with contractor design partners. The pilot succeeds if contractors move their existing positions into Grubstake and agree new deals through it: 5 design partners, all their positions imported, terms agreed in under two weeks, 10 deals signed in six months, and 3 of 5 converting to paid.

Open questions for the pilot: how many contractors take shares and how many positions each holds, what share of junior drilling budgets is paid in shares, whether fees on these deals need broker or dealer registration, whether to start on the ASX or TSXV, and whether demand holds in a strong financing year.

The full product spec, with personas, competitors, risks, data model and every calculation, is in [docs/SPEC.md](docs/SPEC.md).

## Running it locally

```bash
cp .env.example .env        # then point DATABASE_URL at a Postgres database
npm install
npm run db:reset            # create tables and load the sample data
npm run dev                 # http://localhost:3000
```

Setup options, scripts, project layout and open build decisions are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

All companies, tickers and figures in the sample data are fictional.
