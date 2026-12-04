# Grubstake — MVP Product Spec

Nov 30, 2026 · @Someone

## Problem and promise

Junior miners pay drilling contractors partly in shares instead of cash. Grubstake makes those deals fast to agree, clean to settle and easy to track afterwards.

Juniors are short of cash: some early-stage explorers are struggling to close financings of just $2–3 million. Drill-for-equity deals already fill part of that gap. Topdrill, a contractor in Western Australia, does deals of $500,000–$1 million, typically taking up to half the drilling cost in shares. Geodrill and Ausdrill do the same in Africa. But each deal is negotiated by hand, and a contractor that does several ends up holding stakes in many small listed companies with no tool to screen, track or exit them.

Grubstake is a deal desk and position ledger for paying mining services in shares. The name comes from the gold-rush term for supplies given to a prospector in return for a share of what they found.

## Target personas

Sell to the contractor, keep it free for the junior, and add buyers once there is deal volume.

| Persona | Who they are | Role in the product | What they need |
| --- | --- | --- | --- |
| Drilling contractor (owner or CFO) | Mid-sized drilling firms that already accept shares, such as Topdrill and Geodrill | Buyer and payer; the first 5–10 are design partners | Screen which projects deserve equity; track positions, hold periods and value; know when they can sell |
| Junior explorer (CEO or CFO) | Listed explorers under about $100M market cap, raising a few million at a time | Free user; brings the deal requests | Find contractors who take shares; standard terms that pass exchange approval; less cash spent per metre drilled |
| Other service providers (phase 2) | Assay labs, geological consultants, camp and helicopter firms | Contractors with smaller tickets | Same as drillers, for smaller deals |
| Buyers of positions (phase 3) | Family offices, resource funds, royalty companies | Buy stakes contractors want to sell | Vetted deal flow with a clean position history |

## Market size

The money moving between juniors, investors and suppliers is large. The part Grubstake can charge on at first is small, a few million dollars a year, so the plan has to widen beyond drilling.

- **Junior financing:** junior and intermediate miners raised $21.43B in 2025, more than double 2024. ([S&P Global](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/03/world-exploration-trends-2026-what-the-latest-data-says-about-budgets-risk-appetite-and-the-project-pipeline))
- **Exploration spend, which suppliers sell into:** global nonferrous budgets are forecast at $16.5B in 2026, up from $12.4B in 2025. Juniors' share fell 13% to $4.39B in 2025, as money went to building mines rather than exploring. ([S&P Global](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/10/global-nonferrous-exploration-budgets-growth-2026-gold-copper), [Crux Investor](https://www.cruxinvestor.com/posts/shrinking-discovery-budgets-raise-the-value-of-funded-explorers))
- **Drill-for-equity deal sizes:** Topdrill deals run $500,000–$1 million, with up to 50% of costs paid in shares. Geodrill agreed to take up to US$1M in Mako Gold shares against up to US$2M of drilling. ([Stockhead](https://stockhead.com.au/resources/driller-and-dealers-the-bold-contractor-youve-barely-heard-of-growing-was-exploration-scene), [Stockhead](https://stockhead.com.au/?p=271439))
- **Royalties and streams (phase 3 neighbour):** these companies have deployed $44.7B since 2004, with 23% going to juniors. ([Rule Investment Newsletter](https://realrickrule.substack.com/p/royalty-and-streaming-companies))

| Revenue | Basis (assumptions) | Annual size |
| --- | --- | --- |
| Settlement fees on services paid in shares | If 5% of junior exploration budgets ($4.39B) were paid in shares, at a 1–2% fee | \~$2–4M |
| Contractor subscriptions | Number of contractors taking equity is unknown | TBD from user interviews |
| Payments and escrow on all junior supplier spend | 1% of $4.39B | \~$44M |
| Reselling positions to buyers | Fee on stakes sold to funds and family offices | TBD; needs a licensed partner |

The 5% share is a  complete guess and the most important number to check in user (contractor) interviews.

## Competitors and positioning

Many platforms connect miners with investors or suppliers. None handles paying for services in shares, so the real competitor is a lawyer, a broker and a spreadsheet.

| Category | Players | Where they fall short for a contractor taking shares |
| --- | --- | --- |
| Capital-raising platforms | [Minexia NR Private Market](https://www.mining.com/web/minexia-launches-online-mining-investment-platform-nr-private-market/), [Red Cloud Klondike Strike](https://northernminer.com/stock-markets-investing/red-cloud-launches-equity-crowdfunding-platform/1003770469), [Junior Mining Hub](https://www.crunchbase.com/organization/junior-mining-hub) | Connect investors, not service providers; none became the default place to raise and this can be an expansion once we have enough data on the platform. |
| Project and claim marketplaces | [MinesOnline](https://www.minesonline.com/how-minesonline-com-works/list-your-mining-project) (5% success fee), [Mineral Project Source](https://www.esri.com/partners/geomarvel-llc-a2T39000000WqCnEAK/mineral-project-sour-a2d5x000005kVIDAA2), Mine Market | Sell or option whole projects; no paying for services in shares |
| Procurement platforms | [Mining.com Buyer's Guide](https://buyersguide.mining.com/about), [Metalshub](https://metals-hub.com/), Oren with DeepStream, [Felix](https://felix.net/felix-for-mining) | Cash purchasing only |
| Mining data and AI | [Prospector](https://prnewswire.com/news-releases/prospector-announces-an-ai-driven-technology-platform-for-investors-in-collaboration-with-tmx-datalinx-301098218.html), VRIFY, S&P Capital IQ Pro | Research tools; no deal terms or position tracking |
| Status quo | Contractor's own deal desk, corporate lawyers, spreadsheets | Works for a few deals a year; breaks as positions pile up |
| Royalty and streaming companies | Franco-Nevada, Wheaton, Royal Gold, Metalla, EMX | Partners and future buyers, not competitors; they write much larger checks |

**Positioning:** Grubstake does not try to be the place juniors raise money (YET). It owns one transaction that already happens, services paid in shares, and the ledger of positions that piles up after it. Matching is a feature; the record of every deal, issuance and position is the product.

## Poking holes in the marketplace idea

A broad marketplace connecting miners with investors and suppliers fails most of these tests, and we would need a large mass of users/data to support it. The narrow services-for-shares version survives only if contractor interviews show real pain.

| Hole | Why it could kill the idea | Mitigation | Test that would prove the worry wrong |
| --- | --- | --- | --- |
| It has been tried | Minexia, Red Cloud Klondike Strike, Junior Mining Hub and MinesOnline all connect miners with money or buyers; none became the default | Own one deal type instead of "connecting everyone" | Contractors say no tool handles share-paid deals today |
| Too few deals | A contractor may do only a few equity deals a year, too rare to build a habit | The position ledger and alerts give a reason to log in between deals | Design partners use the ledger weekly with no live deal |
| Only weak juniors ask | Juniors offering shares may be the ones nobody will fund, and contractors won't advertise that they accept them | Contractors set criteria and stay hidden until they respond; screening flags cash runway and share liquidity | Contractors list their criteria on the platform after seeing the screening |
| A spreadsheet is good enough | With 3–5 positions, a spreadsheet and a lawyer work fine | Target contractors with 10 or more positions; import their spreadsheet on day one | Interviews find contractors holding 10+ positions who lose track of hold periods or value |
| Parties go direct | Once matched, a contractor and junior can deal without Grubstake next time | Charge for settlement and tracking, not introductions | Repeat deals between the same pair still run through the platform |
| The wedge is small | Fees on drilling paid in shares may be only a few million dollars a year | Widen to other services, cash payments and buyers of positions | Interviews show equity-paid drilling well above 5% of junior budgets, or labs and consultants also take shares |
| Fees tied to share deals are regulated | A fee tied to a share issuance may count as broker or dealer activity; exchanges must approve shares issued for services | Flat fees per agreement; partner with a licensed dealer for anything tied to value | Securities counsel signs off on the fee design in the first target market |
| It only works in bad markets | Equity-for-services may be a downturn tool; junior raises fell 12% to $10.27B in 2024, then doubled in 2025 | Ledger and screening are useful in any market | Deal volume holds through a strong financing year |
| Contractors need cash | Shares in small juniors are hard to sell, and crews must be paid in cash | Show liquidity and hold dates up front; add buyers in phase 3 | Contractors say they would take more shares if an exit existed |

Source for the 2024 figure: [Barchart, citing S&P Global](https://www.barchart.com/story/news/36328042/the-mining-money-trail-junior-mining-financing-heats-up-in-2025).

## Revenue model

Contractors pay; juniors use it free. Fees are flat per agreement rather than a percentage of shares until securities counsel approves anything tied to value. Pricing is TBD.

| Stream | Who pays | Charged on | Phase | Price |
| --- | --- | --- | --- | --- |
| Contractor workspace | Contractor | Seats or positions tracked | MVP | TBD |
| Settlement fee | Contractor, or split with the junior | Each signed agreement, flat | MVP | TBD |
| Junior access | No one | Free; a paid featured listing later is optional | MVP | Free |
| Payments and escrow | Payer | Cash part of each invoice, through a licensed escrow partner | Phase 2 | TBD, in basis points |
| Sale of positions | Seller or buyer | Stakes sold to funds and family offices, through a licensed partner | Phase 3 | TBD |

Benchmarks: MinesOnline charges a 5% success fee or an upfront fee to list a project, and Red Cloud charged mining companies a standard broker deal fee.

## MVP scope

Seven features, each built to prove that contractors will run share-paid deals and positions through Grubstake.

| # | Feature | What it does | Done when |
| --- | --- | --- | --- |
| 1 | Profiles and equity criteria | Contractor sets what it will take shares for: commodities, regions, ticket size, maximum share of a program paid in shares. Junior lists its ticker, project, drill program, budget and timing | A contractor's criteria show it only the requests that fit |
| 2 | Project screening | Pulls public data for each request: market cap, cash, recent financings, share trading volume, technical reports and news. Flags risks such as short cash runway or thin trading, with a source for every number | A contractor screens a new request in under 15 minutes |
| 3 | Term sheet builder | Standard drill-for-equity terms: cash and share split, cap, share pricing basis (such as volume-weighted average price within exchange discount limits), hold period, milestones. Both sides edit in the platform with full version history, then export for lawyers and signature | A request reaches agreed terms in under 2 weeks |
| 4 | Exchange approval checklist | Approvals and filings needed for shares issued for services, per exchange, with status tracking | Every signed deal has its approvals tracked to completion |
| 5 | Work and invoice tracking | Logs invoices or metres drilled against the program and computes the shares owed for each, at the agreed price | Shares owed per invoice match the junior's issuances exactly |
| 6 | Position ledger | Each contractor holding: shares, cost basis (the value of services paid in shares), hold expiry, daily market value, gain or loss, and concentration by company and commodity | Every position links to its agreement and issuances, and values update daily |
| 7 | Alerts | Hold periods ending, price drops past a threshold, the junior's news releases and new financings | No hold expiry or material news missed during the pilot |

Multi-company from day one: a contractor sees all its deals and positions; each junior sees only its own requests and agreements.

## Out of scope for MVP

These are deferred because each adds licensing or months of work, and none proves the core promise.

- Holding cash or shares (use a licensed escrow provider and the junior's transfer agent)
- Raising money from investors, or any investor-facing offering
- Selling positions to buyers (phase 3)
- Royalties and streams in place of shares (phase 2–3)
- Services other than drilling (phase 2)
- Artisanal and small-scale miners, an informal market that needs different payment methods
- Native mobile apps (responsive web only)

## Deal flows

Seven flows cover a deal from first contact to the sale of the shares.

| # | Flow | Steps | Rules the build must follow |
| --- | --- | --- | --- |
| 1 | Contractor onboarding | Company profile → equity criteria → import existing positions from a spreadsheet | Importing current positions is part of onboarding, because the ledger is the day-one value |
| 2 | Junior request | Create drill program → budget, timing and share of cost to pay in shares → send to contractors whose criteria match | Juniors see only contractors who opted in; a contractor's name stays hidden until it responds |
| 3 | Screen and respond | Request plus screening report → decline, ask questions or propose terms | Declines give no reason to the junior; every screening number shows its source |
| 4 | Agree terms | Start from the template → both sides edit → both approve → export for lawyers and signature | Every change is versioned; share pricing must pass the exchange checklist before approval |
| 5 | Sign and approve | Upload signed agreement → track exchange approval → set the issuance schedule | Shares count in the ledger only once issued, not when promised |
| 6 | Work and issuance | Log invoices → compute shares owed → record each issuance | Each issuance links to its invoice and agreement; mismatches are flagged to both sides |
| 7 | Manage and sell | Ledger and alerts → record sales | Realized gains are recorded; past records are corrected with a reason, never overwritten |

## Data model

One Postgres database, with row-level security by organization. Every table has id (uuid) and created\_at. Shares are bigint, prices numeric(12,6), money numeric(18,2) in the organization's reporting currency (A$ for the MVP).

| Table | Holds | Key columns | Filled by |
| --- | --- | --- | --- |
| organizations | Contractors and juniors (tenants) | type (contractor, junior), name, company\_id (juniors only), reporting\_currency | Sign-up |
| users | People in each organization | org\_id, email, name, role | Sign-up and invites |
| companies | Listed companies, one row per ticker | name, ticker, exchange, country, region, primary\_commodity, currency, shares\_outstanding | Filings feed |
| prices | Daily market data | company\_id, trade\_date, close, volume, vwap | Market data feed |
| fx\_rates | Daily exchange rates | rate\_date, from\_ccy, to\_ccy, rate | Market data feed |
| company\_financials | Quarterly cash and spend | company\_id, period\_end, cash, quarterly\_spend, filed\_on, source\_url | Filings feed |
| financings | Announced raises | company\_id, announced\_on, amount, price, source\_url | Filings feed |
| news\_items | Company announcements | company\_id, published\_at, kind, headline, source\_url | Filings feed |
| criteria | What a contractor takes shares for | org\_id, commodities\[\], regions\[\], exchanges\[\], ticket\_min, ticket\_max, max\_share\_pct, min\_runway\_months | Contractor (1.1) |
| exposure\_limits | A contractor's limits | org\_id, per\_company\_pct, per\_commodity\_pct, per\_country\_pct, max\_days\_to\_sell, volume\_participation\_pct (default 10) | Contractor (1.1) |
| programs | A junior's drill request | org\_id, company\_id, project, drill\_type, metres, budget, share\_pct\_requested, earliest\_start, expected\_months, status | Junior (2.1) |
| program\_recipients | Which contractors see a request | program\_id, contractor\_org\_id, matched\_at, status (sent, viewed, declined, responded), revealed\_at | System, on submit |
| screenings | A saved screening report | program\_id, contractor\_org\_id, generated\_at, inputs (jsonb snapshot), flags (jsonb) | System, when a contractor opens a request |
| agreements | One deal between a contractor and a junior | program\_id, contractor\_org\_id, junior\_org\_id, status, current\_version\_id, signed\_on | System, on first response |
| agreement\_versions | Terms, one row per version | agreement\_id, version\_no, author\_org\_id, metres, budget, share\_pct, share\_cap\_amount, vwap\_days, discount\_pct, floor\_price, issue\_within\_bdays, hold\_months, invoicing\_basis, contractor\_approved\_at, junior\_approved\_at | Both sides (4.1) |
| agreement\_events | Term sheet history | agreement\_id, at, actor\_org\_id, event, detail | System |
| approval\_steps | Exchange approval checklist | agreement\_id, exchange, step\_no, title, status, completed\_on, expected\_by, document\_id | Template per exchange; either side (5.1) |
| invoices | Work billed | agreement\_id, invoice\_no, period\_start, period\_end, metres, total\_amount, approved\_on, vwap, price\_per\_share, share\_amount, cash\_amount, shares\_owed, issue\_due\_by | Contractor enters, system computes (6.1) |
| issuances | Shares actually issued | invoice\_id, shares, issue\_date, hold\_until, registry\_document\_id, match\_status | Contractor or junior (6.1) |
| imports | Spreadsheet uploads | org\_id, filename, uploaded\_at, status | Contractor (1.2) |
| import\_rows | One row per spreadsheet line | import\_id, row\_no, raw (jsonb), company\_id, shares, cost\_amount, acquired\_on, hold\_until, match\_status | Parsed from file, confirmed by user (1.2) |
| sales | Shares sold | org\_id, company\_id, trade\_date, shares, price, fees, broker\_note\_document\_id | Contractor (Positions) |
| ledger\_entries | Every share movement, append-only | org\_id, company\_id, entry\_type (imported, issued, sold, correction), entry\_date, shares (signed), price, cost\_amount, hold\_until, source\_type, source\_id, reason, corrects\_id | System only |
| alerts | Warnings on the deal desk | org\_id, type, company\_id, payload (jsonb), created\_at, read\_at | Nightly job and events |
| documents | Uploaded files | org\_id, kind, filename, storage\_key, uploaded\_by, related\_type, related\_id | Any upload |

Positions are a view over ledger\_entries grouped by org\_id and company\_id. Each issued or imported lot keeps its own hold\_until, so one position can have several hold dates. Shares owed are not in the ledger: they stay on invoices until an issuance is recorded.

## Data entry paths

Twelve paths fill the database: nine are people typing or uploading, two are outside data feeds, and one is the system's own jobs. Screen numbers match the design.

| Path | Who or what | Writes to | Screens | Rules |
| --- | --- | --- | --- | --- |
| Criteria and limits form | Contractor admin | criteria.\*, exposure\_limits.\* | 1.1 | Percentages 0–100; ticket\_min ≤ ticket\_max. A change re-runs matching on open requests and the limit alerts |
| Spreadsheet import | Contractor | imports, import\_rows; on confirm, one ledger\_entries row (imported) per row | 1.2 | Tickers normalized to exchange:code (ARG.V → TSXV:ARG). A name that differs from companies.name needs confirming. A missing hold\_until or cost blocks the row |
| Drill request form | Junior | programs.\*, documents | 2.1 | budget > 0; share\_pct\_requested 0–100; company\_id comes from the junior's organization |
| Response to a request | Contractor | program\_recipients.status and revealed\_at; agreements and its first agreement\_versions row (the junior's ask) on first response | Request | A decline sends no reason. Responding reveals both names |
| Term sheet edits and approvals | Both sides | A new agreement\_versions row per edit; contractor\_approved\_at, junior\_approved\_at; agreement\_events | 4.1 | Approval is per version. Export needs both approvals on the same version |
| Approval steps | Either side | approval\_steps.status, completed\_on, document\_id; documents | 5.1 | Steps come from a template per exchange. The agreement turns active when every step is done |
| Invoice entry | Contractor; junior approves | invoices.invoice\_no, period\_start, period\_end, metres, total\_amount; approved\_on when the junior approves | 6.1 | The computed columns (vwap through issue\_due\_by) are filled and frozen at approval |
| Issuance entry | Contractor or junior, with registry statement | issuances.shares, issue\_date, registry\_document\_id; one ledger\_entries row (issued) | 6.1 | hold\_until and match\_status are computed. A mismatch alerts both sides and still records what was issued |
| Sale entry | Contractor, with broker note | sales.\*; one ledger\_entries row (sold, negative shares) | Positions | Cannot sell more than the shares free of holds |
| Market data feed | Vendor (to choose) | prices, fx\_rates | Every value screen | Daily after close. A missing day reuses the last close and is flagged stale after 3 trading days |
| Filings feed | Vendor or exchange announcements (to choose) | companies, company\_financials, financings, news\_items | Request, 2.1, alerts | Every value keeps its source\_url. Juniors cannot edit these |
| System jobs | Nightly, and on events | program\_recipients, screenings, alerts, invoices computed columns, issuances.hold\_until | All | Computed values are never typed over; corrections go through a new ledger entry with a reason |

## Calculations

Invoice values are computed once and frozen when the junior approves the invoice. Positions, exposure and screening values are computed when read, from the latest prices. Each check uses the design's sample data and should be a unit test.

| # | Value (screen) | Calculation | Check against the design |
| --- | --- | --- | --- |
| 1 | Share part of an invoice (6.1) | invoices.share\_amount = total\_amount × share\_pct ÷ 100, capped so the agreement's total share\_amount stays ≤ share\_cap\_amount. cash\_amount = total\_amount − share\_amount | INV-0412: 396,000 × 50% = 198,000 |
| 2 | Issue price (6.1) | price\_per\_share = vwap × (1 − discount\_pct ÷ 100). vwap = Σ(prices.vwap × volume) ÷ Σ volume over the vwap\_days trading days before approved\_on. Below floor\_price, the share part moves to cash and shares\_owed = 0 | 0.200 less 10% = 0.180 |
| 3 | Shares owed (6.1) | shares\_owed = floor(share\_amount ÷ price\_per\_share); any remainder is paid in cash | 198,000 ÷ 0.18 = 1,100,000 |
| 4 | Issue due date (6.1) | issue\_due\_by = approved\_on + issue\_within\_bdays business days on the exchange's trading calendar |  |
| 5 | Hold end per lot (Positions, 6.1) | issuances.hold\_until = issue\_date + hold\_months | 2026-07-15 + 6 months = 2027-01-15 |
| 6 | Issuance check (6.1) | match\_status = matched when issuances.shares = invoices.shares\_owed; otherwise mismatch, with an alert to both sides |  |
| 7 | Shares held (Positions) | Σ ledger\_entries.shares by org\_id and company\_id. Shares owed are excluded | SBG: 3 × 1,400,000 = 4,200,000 |
| 8 | Cost basis (Positions) | Σ cost\_amount of lots still held; a sale removes the oldest lots first. Issued lot cost = invoices.share\_amount; imported lot cost = import\_rows.cost\_amount | ARG: 2,800,000 at 0.20, 900,000 sold → 380,000 |
| 9 | Cost per share (Positions) | cost basis ÷ shares held | SBG: 630,000 ÷ 4,200,000 = 0.150 |
| 10 | Price in A$ (all) | latest prices.close × fx\_rates.rate from companies.currency to the reporting currency, same date | Applies to TSXV positions |
| 11 | Value and gain or loss (Positions) | value = shares held × price; gain or loss = value − cost basis | SBG: 4,200,000 × 0.182 = 764,400; +134,400 |
| 12 | Realized gain (ledger activity) | sales.shares × sales.price − fees − cost of the lots sold | ARG: 900,000 × (0.19 − 0.20) = −9,000 |
| 13 | Book value, vs services value (Deal desk, Exposure) | book = Σ value. Difference = book − Σ cost basis; percentage = book ÷ Σ cost basis − 1 | 2,830,100 − 2,715,000 = +115,100 (+4.2%) |
| 14 | Share of book (Exposure) | Σ value in group ÷ book, grouped by companies.name, primary\_commodity, country or exchange | Gold: 1,695,400 ÷ 2,830,100 = 59.9% |
| 15 | Limit status (Exposure, alerts) | Over limit when share > the matching exposure\_limits column; near limit when share ≥ 90% of it | Saltbush 27.0% > 20% |
| 16 | Average daily volume (Request, Exposure) | Mean of prices.volume over the last 30 trading days |  |
| 17 | Days to sell (Exposure, Request) | round(shares ÷ (average daily volume × volume\_participation\_pct ÷ 100)), minimum 1 | Yarrie: 2,966,102 ÷ 140,000 = 21 |
| 18 | Sellable in next 30 days (Exposure) | For each lot: trading days in the next 30 after hold\_until × average daily volume × participation, capped at the lot's shares, × price. Summed | 461,500 + 410,000 + 342,000 = 1,213,500 |
| 19 | Locked in holds (Exposure) | book − sellable in next 30 days | 1,616,600 (57.1%) |
| 20 | Owed, not yet issued (Exposure) | Σ invoices.shares\_owed with no issuance × current price | 1,100,000 × 0.182 = 200,200 |
| 21 | When holds end (Exposure) | Lots with hold\_until after today, grouped by date; value = lot shares × price |  |
| 22 | Cash runway (Request) | cash ÷ (quarterly\_spend ÷ 3), from the latest company\_financials row | 2.9 ÷ (1.7 ÷ 3) = 5.1 months |
| 23 | Market cap (Request, 2.1) | companies.shares\_outstanding × latest close |  |
| 24 | Change since last raise (Request) | latest close ÷ latest financings.price − 1 | 0.236 ÷ 0.21 − 1 = +12% |
| 25 | Exposure if you accept (Request) | Add the version's share amount, at today's price, to its company, commodity, country and exchange groups and to book; then rerun #14–15 | Gold: (1,695,400 + 700,000) ÷ 3,530,100 = 67.9% |
| 26 | Matching (2.1, Request) | A contractor matches when the company's commodity, region and exchange are in its criteria; budget × share\_pct is within ticket\_min to ticket\_max; share\_pct ≤ max\_share\_pct; and cash runway (#22) ≥ min\_runway\_months | Count shown to the junior |
| 27 | Share cap used, metres drilled (6.1) | Σ invoices.share\_amount ÷ share\_cap\_amount; Σ invoices.metres | 828,000 ÷ 850,000 = 97% |
| 28 | Estimated shares (5.1) | Planned share part ÷ (latest close × (1 − discount\_pct ÷ 100)), rounded to the nearest 100,000 for display | 120,000 ÷ 0.171 ≈ 700,000 |
| 29 | Term changes (4.1) | Compare each column of agreement\_versions row n with row n − 1; differences are marked Changed |  |
| 30 | Alerts (Deal desk) | Nightly after prices: limits over (#15), holds ending within 30 days, price down 15% or more over 30 days. On events: new financing or news, issuance due within 3 days or overdue | Kalbarri: down 18% |
| 31 | Import match (1.2) | Ticker normalized to exchange:code; a name similarity below a threshold needs confirming; a missing hold\_until or cost blocks the row | Corella Cu → Corella Copper |

Writing these out turned up one fix to the design: the hold calendar now lists each lot separately, so Saltbush shows three hold dates instead of one.

## Success metrics and open questions

The MVP succeeds if contractors move their share positions into Grubstake and agree new deals through it.

| Metric | Target |
| --- | --- |
| Contractor design partners signed | 5 |
| Existing positions imported per design partner | All of them |
| Time from junior request to agreed terms | Under 2 weeks |
| Deals signed through the platform in a 6-month pilot | 10 |
| Design partners using the ledger weekly with no live deal | 3 of 5 |
| Design partners converting to paid | 3 of 5 |

- [ ] How many drilling contractors take shares, and how many positions does each hold today?
- [ ] What share of a junior's drilling budget is paid in shares? (Tests the 5% assumption.)
- [ ] How do contractors track positions and hold periods today?
- [ ] Pricing: per seat, per position tracked, or per signed agreement?
- [ ] Does a fee on agreements that pay in shares require broker or dealer registration in Australia, Canada or the US?
- [ ] First market: ASX, where Topdrill's deals happen, or TSXV?
- [ ] Which escrow provider and market data source?
- [ ] Does demand hold in a strong financing year, or is this mainly a downturn tool?

## Sources

- [S&P Global: World Exploration Trends 2026](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/03/world-exploration-trends-2026-what-the-latest-data-says-about-budgets-risk-appetite-and-the-project-pipeline)
- [S&P Global: Exploration budgets to climb to $16.5B in 2026](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/10/global-nonferrous-exploration-budgets-growth-2026-gold-copper)
- [Crux Investor: Shrinking discovery budgets](https://www.cruxinvestor.com/posts/shrinking-discovery-budgets-raise-the-value-of-funded-explorers)
- [Kitco: Junior miners face financing squeeze (Nov 2026)](https://www.kitco.com/news/video/2026-11-19/junior-miners-face-financing-squeeze-as-gold-developers-attract-interest-kai-hoffmann)
- [Barchart: The mining money trail](https://www.barchart.com/story/news/36328042/the-mining-money-trail-junior-mining-financing-heats-up-in-2025)
- [Stockhead: Topdrill's drilling-for-equity model](https://stockhead.com.au/resources/driller-and-dealers-the-bold-contractor-youve-barely-heard-of-growing-was-exploration-scene)
- [Stockhead: Mako Gold and Geodrill drill-for-equity deal](https://stockhead.com.au/?p=271439)
- [Rule Investment Newsletter: Royalty and streaming companies](https://realrickrule.substack.com/p/royalty-and-streaming-companies)
- [MinesOnline: List your mining project](https://www.minesonline.com/how-minesonline-com-works/list-your-mining-project)
- [Northern Miner: Red Cloud launches equity crowdfunding platform](https://northernminer.com/stock-markets-investing/red-cloud-launches-equity-crowdfunding-platform/1003770469)
- [Mining.com: Minexia launches NR Private Market](https://www.mining.com/web/minexia-launches-online-mining-investment-platform-nr-private-market/)
