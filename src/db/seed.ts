/**
 * Seeds the design's sample data (docs/design). Every company, ticker and figure is fictional.
 * Invoices go through the real calculation code (src/lib/calc/invoice.ts), so the seed doubles
 * as an end-to-end check that the formulas reproduce the design's numbers.
 *
 * Run: npm run db:reset   (drops, migrates, seeds)
 */
import { eq } from 'drizzle-orm';
import { db, sql, schema as s } from './client';
import { computeInvoice, holdEnd, holdUntil, issuanceMatch, type DailyPrice, type Terms } from '../lib/calc/invoice';
import { addDays, isTradingDay, type ISODate } from '../lib/calc/util';
import { runAlerts } from '../lib/data';

const AS_OF = '2026-12-04';
const START = '2026-06-01';

// ---------- Prices: deterministic series that end on the design's Dec 4 closes ----------

function tradingDays(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (isTradingDay(d)) out.push(d);
  return out;
}
const DAYS = tradingDays(START, AS_OF);
const wiggle = (i: number, seed: number) => 1 + 0.02 * Math.sin(i * 0.7 + seed); // ±2%, never trips the 15% price alert
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

type Series = (day: ISODate, i: number) => number;

/** Flat-with-wiggle series pinned to an exact final close. */
const pinned = (last: number, seed: number): Series => (day, i) => (day === AS_OF ? last : r6(last * wiggle(i, seed)));

const SERIES: Record<string, { series: Series; adv: number }> = {
  // Saltbush: flat at 0.166667 through the June-August invoices (VWAP less 10% = 0.15), 0.20 in the week
  // before INV-0412 was approved (less 10% = 0.18), then drifting to 0.182 by Dec 4.
  SBG: {
    adv: 1_920_000,
    series: (day) => {
      if (day <= '2026-09-15') return 0.166667;
      if (day <= '2026-11-26') return day >= '2026-11-16' ? 0.2 : r6(0.166667 + ((0.2 - 0.166667) * (DAYS.indexOf(day) - DAYS.indexOf('2026-09-16'))) / (DAYS.indexOf('2026-11-16') - DAYS.indexOf('2026-09-16')));
      const tail: Record<string, number> = { '2026-11-27': 0.195, '2026-11-30': 0.19, '2026-12-01': 0.188, '2026-12-02': 0.185, '2026-12-03': 0.183, '2026-12-04': 0.182 };
      return tail[day] ?? 0.182;
    },
  },
  BFG: { adv: 1_000_000, series: pinned(0.172727, 1) }, // C$; × 1.10 = A$0.19
  CRL: { adv: 3_250_000, series: pinned(0.071, 2) },
  TCG: { adv: 4_200_000, series: pinned(0.082, 3) },
  ARG: { adv: 1_270_000, series: pinned(0.163636, 4) }, // C$; × 1.10 = A$0.18
  // Kalbarri: falls 18% over the last 30 trading days (0.114634 → 0.094), which trips the price alert.
  KLI: {
    adv: 600_000,
    series: (day) => {
      const i = DAYS.indexOf(day);
      const start = DAYS.length - 31;
      if (i <= start) return 0.114634;
      return r6(0.114634 + ((0.094 - 0.114634) * (i - start)) / 30);
    },
  },
  YRG: { adv: 1_400_000, series: pinned(0.236, 5) },
  MCX: { adv: 2_000_000, series: pinned(0.12, 6) },
  LCC: { adv: 1_500_000, series: pinned(0.09, 7) },
  KNB: { adv: 800_000, series: pinned(0.1, 8) },
};

async function main() {
  // ---------- Companies ----------
  const companyRows = await db
    .insert(s.companies)
    .values([
      { name: 'Saltbush Gold', ticker: 'SBG', exchange: 'ASX', country: 'Australia', region: 'Western Australia', primaryCommodity: 'Gold', currency: 'AUD', sharesOutstanding: 210_000_000 },
      { name: 'Banfora Gold', ticker: 'BFG', exchange: 'TSXV', country: 'Burkina Faso', region: 'West Africa', primaryCommodity: 'Gold', currency: 'CAD', sharesOutstanding: 140_000_000 },
      { name: 'Corella Copper', ticker: 'CRL', exchange: 'ASX', country: 'Australia', region: 'Queensland', primaryCommodity: 'Copper', currency: 'AUD', sharesOutstanding: 520_000_000 },
      { name: 'Tanami Copper Gold', ticker: 'TCG', exchange: 'ASX', country: 'Australia', region: 'Northern Territory', primaryCommodity: 'Copper', currency: 'AUD', sharesOutstanding: 610_000_000 },
      { name: 'Ashanti Ridge Gold', ticker: 'ARG', exchange: 'TSXV', country: 'Ghana', region: 'West Africa', primaryCommodity: 'Gold', currency: 'CAD', sharesOutstanding: 95_000_000 },
      { name: 'Kalbarri Lithium', ticker: 'KLI', exchange: 'ASX', country: 'Australia', region: 'Western Australia', primaryCommodity: 'Lithium', currency: 'AUD', sharesOutstanding: 180_000_000 },
      { name: 'Yarrie Gold', ticker: 'YRG', exchange: 'ASX', country: 'Australia', region: 'Western Australia', primaryCommodity: 'Gold', currency: 'AUD', sharesOutstanding: 162_711_864 },
      { name: 'Murchison Copper', ticker: 'MCX', exchange: 'ASX', country: 'Australia', region: 'Western Australia', primaryCommodity: 'Copper', currency: 'AUD', sharesOutstanding: 300_000_000 },
      { name: 'Lachlan Copper', ticker: 'LCC', exchange: 'ASX', country: 'Australia', region: 'New South Wales', primaryCommodity: 'Copper', currency: 'AUD', sharesOutstanding: 250_000_000 },
      { name: 'Kéniéba Gold', ticker: 'KNB', exchange: 'TSXV', country: 'Mali', region: 'West Africa', primaryCommodity: 'Gold', currency: 'CAD', sharesOutstanding: 120_000_000 },
    ])
    .returning();
  const co = Object.fromEntries(companyRows.map((c) => [c.ticker, c])) as Record<string, (typeof companyRows)[number]>;

  // ---------- Market data feed: prices and FX ----------
  const priceRows = Object.entries(SERIES).flatMap(([ticker, { series, adv }]) =>
    DAYS.map((day, i) => {
      const close = series(day, i);
      return { companyId: co[ticker].id, tradeDate: day, close: String(close), volume: adv, vwap: String(close) };
    }),
  );
  for (let i = 0; i < priceRows.length; i += 500) await db.insert(s.prices).values(priceRows.slice(i, i + 500));
  await db.insert(s.fxRates).values(DAYS.map((d) => ({ rateDate: d, fromCcy: 'CAD', toCcy: 'AUD', rate: '1.10' })));
  const pricesFor = (ticker: string): DailyPrice[] =>
    priceRows.filter((p) => p.companyId === co[ticker].id).map((p) => ({ tradeDate: p.tradeDate, close: Number(p.close), volume: p.volume, vwap: Number(p.vwap) }));

  // ---------- Filings feed ----------
  const filings = [
    ['YRG', 2_900_000, 1_700_000],
    ['MCX', 5_500_000, 1_500_000],
    ['LCC', 2_400_000, 900_000],
    ['KNB', 1_200_000, 900_000],
  ] as const;
  await db.insert(s.companyFinancials).values(
    filings.map(([t, cash, spend]) => ({ companyId: co[t].id, periodEnd: '2026-09-30', cash: String(cash), quarterlySpend: String(spend), filedOn: '2026-10-28', sourceUrl: `https://example.com/filings/${t}/2026-q3` })),
  );
  await db.insert(s.financings).values([
    { companyId: co.YRG.id, announcedOn: '2026-06-15', amount: '4000000', currency: 'AUD', price: '0.21', sourceUrl: 'https://example.com/filings/YRG/placement' },
    { companyId: co.BFG.id, announcedOn: '2026-12-02', amount: '6000000', currency: 'CAD', price: null, sourceUrl: 'https://example.com/filings/BFG/placement' },
  ]);
  await db.insert(s.newsItems).values([
    { companyId: co.BFG.id, publishedAt: new Date('2026-12-02T13:00:00Z'), kind: 'financing', headline: 'Banfora Gold announced a C$6M placement', sourceUrl: 'https://example.com/filings/BFG/placement' },
  ]);

  // ---------- Organizations ----------
  const [ironbark] = await db.insert(s.organizations).values({ type: 'contractor', name: 'Ironbark Drilling', reportingCurrency: 'AUD' }).returning();
  const juniorOrgs = await db
    .insert(s.organizations)
    .values(['SBG', 'BFG', 'YRG', 'MCX', 'LCC', 'KNB'].map((t) => ({ type: 'junior' as const, name: co[t].name, companyId: co[t].id, reportingCurrency: co[t].currency === 'CAD' ? 'CAD' : 'AUD' })))
    .returning();
  const jo = Object.fromEntries(juniorOrgs.map((o) => [companyRows.find((c) => c.id === o.companyId)!.ticker, o])) as Record<string, (typeof juniorOrgs)[number]>;
  await db.insert(s.users).values({ orgId: ironbark.id, email: 'cfo@ironbark.example', name: 'Ironbark CFO', role: 'admin' });

  // ---------- Contractor criteria and limits (screen 1.1) ----------
  await db.insert(s.criteria).values({
    orgId: ironbark.id,
    commodities: ['Gold', 'Copper', 'Lithium'],
    regions: ['Western Australia', 'Queensland', 'New South Wales', 'West Africa'],
    exchanges: ['ASX', 'TSXV'],
    ticketMin: '250000',
    ticketMax: '1500000',
    maxSharePct: '50',
    minRunwayMonths: '3',
  });
  await db.insert(s.exposureLimits).values({ orgId: ironbark.id, perCompanyPct: '20', perCommodityPct: '60', perCountryPct: '70', maxDaysToSell: 45, volumeParticipationPct: '10' });

  // ---------- Junior requests (screen 2.1) and who received them ----------
  const progs = await db
    .insert(s.programs)
    .values([
      { orgId: jo.YRG.id, companyId: co.YRG.id, project: 'Yarrie North', drillType: 'RC', metres: 12_000, budget: '1400000', sharePctRequested: '60', earliestStart: '2027-01-04', expectedMonths: 4, submittedAt: new Date('2026-12-03T06:20:00Z') },
      { orgId: jo.MCX.id, companyId: co.MCX.id, project: 'Murchison Main', drillType: 'Diamond', metres: 8_000, budget: '2100000', sharePctRequested: '30', earliestStart: '2027-02-01', expectedMonths: 5, submittedAt: new Date('2026-12-03T02:00:00Z') },
      { orgId: jo.LCC.id, companyId: co.LCC.id, project: 'Lachlan West', drillType: 'RC', metres: 5_000, budget: '750000', sharePctRequested: '40', earliestStart: '2027-01-18', expectedMonths: 3, submittedAt: new Date('2026-12-02T03:00:00Z') },
      { orgId: jo.KNB.id, companyId: co.KNB.id, project: 'Kéniéba South', drillType: 'RC', metres: 6_000, budget: '900000', sharePctRequested: '50', earliestStart: '2027-02-15', expectedMonths: 4, submittedAt: new Date('2026-12-01T09:00:00Z') },
    ])
    .returning();
  const prog = Object.fromEntries(progs.map((p) => [companyRows.find((c) => c.id === p.companyId)!.ticker, p])) as Record<string, (typeof progs)[number]>;
  await db.insert(s.programRecipients).values([
    { programId: prog.YRG.id, contractorOrgId: ironbark.id, matchedAt: new Date('2026-12-03T06:20:00Z'), status: 'responded', revealedAt: new Date('2026-12-03T22:15:00Z') },
    { programId: prog.MCX.id, contractorOrgId: ironbark.id, matchedAt: new Date('2026-12-03T02:00:00Z'), status: 'sent' },
    { programId: prog.LCC.id, contractorOrgId: ironbark.id, matchedAt: new Date('2026-12-02T03:00:00Z'), status: 'sent' },
    { programId: prog.KNB.id, contractorOrgId: ironbark.id, matchedAt: new Date('2026-12-01T09:00:00Z'), status: 'sent' },
  ]);

  // ---------- Agreements ----------
  type V = Omit<typeof s.agreementVersions.$inferInsert, 'agreementId'>;
  async function agreement(a: Omit<typeof s.agreements.$inferInsert, 'currentVersionId'>, versions: V[]) {
    const [ag] = await db.insert(s.agreements).values(a).returning();
    const vs = await db.insert(s.agreementVersions).values(versions.map((v) => ({ ...v, agreementId: ag.id }))).returning();
    const current = vs[vs.length - 1];
    await db.update(s.agreements).set({ currentVersionId: current.id }).where(eq(s.agreements.id, ag.id));
    return { ag, current };
  }

  const approved = { contractorApprovedAt: new Date('2026-06-08T00:00:00Z'), juniorApprovedAt: new Date('2026-06-09T00:00:00Z') };

  // Saltbush: active, agreement v3 (screen 6.1).
  const sbgTerms: Terms = { sharePct: 50, shareCapAmount: 850_000, vwapDays: 5, discountPct: 10, floorPrice: 0.12, issueWithinBdays: 10, holdMonths: 6 };
  // Fuller term sheet fields, the same on every Saltbush version (the invoices bill drilling only, so nothing is cash-only in practice).
  const sbgSheet = { cashOnlyItems: ['mobilisation', 'standby'], startDate: '2026-06-01', expectedMonths: 6, minMetres: 10_000, approvalWithinBdays: 5 };
  const sbg = await agreement(
    { contractorOrgId: ironbark.id, juniorOrgId: jo.SBG.id, companyId: co.SBG.id, title: 'Saltbush 14,000 m RC program', status: 'active', signedOn: '2026-06-10' },
    [
      { versionNo: 1, authorOrgId: jo.SBG.id, metres: 14_000, budget: '1700000', sharePct: '60', shareCapAmount: null, vwapDays: 5, discountPct: '0', floorPrice: null, issueWithinBdays: 20, holdMonths: 6, ...sbgSheet },
      { versionNo: 2, authorOrgId: ironbark.id, metres: 14_000, budget: '1700000', sharePct: '50', shareCapAmount: '850000', vwapDays: 5, discountPct: '10', floorPrice: '0.12', issueWithinBdays: 10, holdMonths: 6, ...sbgSheet },
      { versionNo: 3, authorOrgId: jo.SBG.id, metres: 14_000, budget: '1700000', sharePct: '50', shareCapAmount: '850000', vwapDays: 5, discountPct: '10', floorPrice: '0.12', issueWithinBdays: 10, holdMonths: 6, ...sbgSheet, ...approved },
    ],
  );
  await db.insert(s.milestones).values([
    { agreementVersionId: sbg.current.id, seq: 1, title: 'Rig on site, drilling started', dueBy: '2026-06-01' },
    { agreementVersionId: sbg.current.id, seq: 2, title: 'Phase 1: 7,000 m drilled', dueBy: '2026-08-31', metresTarget: 7_000 },
    { agreementVersionId: sbg.current.id, seq: 3, title: 'Program complete, 14,000 m', dueBy: '2026-12-18', metresTarget: 14_000 },
  ]);
  await db.insert(s.milestoneProgress).values([
    { agreementId: sbg.ag.id, seq: 1, status: 'met', metOn: '2026-06-01' },
    { agreementId: sbg.ag.id, seq: 2, status: 'met', metOn: '2026-07-31' },
  ]);

  // Banfora phase 1: closed; its one issuance is the 3.1M-share position.
  const bfg1 = await agreement(
    { contractorOrgId: ironbark.id, juniorOrgId: jo.BFG.id, companyId: co.BFG.id, title: 'Banfora phase 1 RC program', status: 'closed', signedOn: '2026-05-20' },
    [{ versionNo: 1, authorOrgId: ironbark.id, metres: 7_500, budget: '930000', sharePct: '50', shareCapAmount: '465000', vwapDays: 5, discountPct: '10', floorPrice: null, issueWithinBdays: 10, holdMonths: 6, requiresExchangeAcceptance: true, ...approved }],
  );

  // Banfora phase 2: signed, waiting on exchange acceptance (screen 5.1).
  const bfg2 = await agreement(
    { contractorOrgId: ironbark.id, juniorOrgId: jo.BFG.id, companyId: co.BFG.id, title: 'Banfora phase 2 RC program', status: 'signed', signedOn: '2026-11-12' },
    [{ versionNo: 4, authorOrgId: jo.BFG.id, metres: 8_000, budget: '1200000', sharePct: '40', shareCapAmount: '480000', vwapDays: 5, discountPct: '10', floorPrice: null, issueWithinBdays: 10, holdMonths: 6, requiresExchangeAcceptance: true, startDate: '2027-01-11', expectedMonths: 4, contractorApprovedAt: new Date('2026-11-10T00:00:00Z'), juniorApprovedAt: new Date('2026-11-10T00:00:00Z') }],
  );
  await db.insert(s.approvalSteps).values([
    { agreementId: bfg2.ag.id, exchange: 'TSXV', stepNo: 1, title: 'Agreement signed by both sides', status: 'done', completedOn: '2026-11-12' },
    { agreementId: bfg2.ag.id, exchange: 'TSXV', stepNo: 2, title: 'Filing submitted to TSXV', status: 'done', completedOn: '2026-11-14' },
    { agreementId: bfg2.ag.id, exchange: 'TSXV', stepNo: 3, title: 'TSXV acceptance received', status: 'pending', expectedBy: '2026-12-15' },
  ]);

  // Yarrie: negotiating; v1 is Yarrie's ask, v2 is Ironbark's counter (screen 4.1).
  const yrgSheet = { cashOnlyItems: ['mobilisation', 'standby', 'consumables', 'gst'], startDate: '2027-01-04', expectedMonths: 4, minMetres: 8_000, approvalWithinBdays: 5 };
  const yrg = await agreement(
    { programId: prog.YRG.id, contractorOrgId: ironbark.id, juniorOrgId: jo.YRG.id, companyId: co.YRG.id, title: 'Yarrie North 12,000 m RC', status: 'negotiating' },
    [
      { versionNo: 1, authorOrgId: jo.YRG.id, metres: 12_000, budget: '1400000', sharePct: '60', shareCapAmount: null, vwapDays: 5, discountPct: '0', floorPrice: null, issueWithinBdays: 20, holdMonths: 6, ...yrgSheet },
      { versionNo: 2, authorOrgId: ironbark.id, metres: 12_000, budget: '1400000', sharePct: '50', shareCapAmount: '700000', vwapDays: 5, discountPct: '10', floorPrice: '0.15', issueWithinBdays: 10, holdMonths: 6, ...yrgSheet, contractorApprovedAt: new Date('2026-12-03T23:42:00Z') },
    ],
  );
  await db.insert(s.milestones).values([
    { agreementVersionId: yrg.current.id, seq: 1, title: 'Rig on site, drilling started', dueBy: '2027-01-04' },
    { agreementVersionId: yrg.current.id, seq: 2, title: 'Phase 1: 6,000 m drilled; Yarrie decides on phase 2', dueBy: '2027-02-26', metresTarget: 6_000 },
    { agreementVersionId: yrg.current.id, seq: 3, title: 'Program complete, 12,000 m', dueBy: '2027-04-30', metresTarget: 12_000 },
  ]);
  await db.insert(s.agreementEvents).values([
    { agreementId: yrg.ag.id, at: new Date('2026-12-03T05:20:00Z'), actorOrgId: jo.YRG.id, event: 'version_sent', detail: { versionNo: 1 } },
    { agreementId: yrg.ag.id, at: new Date('2026-12-03T22:15:00Z'), actorOrgId: ironbark.id, event: 'responded', detail: {} },
    { agreementId: yrg.ag.id, at: new Date('2026-12-03T23:42:00Z'), actorOrgId: ironbark.id, event: 'version_sent', detail: { versionNo: 2, changes: 5 } },
  ]);

  // ---------- Invoices, computed with the real formulas (#1-#4) ----------
  const sbgPrices = pricesFor('SBG');
  const sbgInvoices = [
    { invoiceNo: 'INV-0381', periodStart: '2026-06-01', periodEnd: '2026-06-30', metres: 3_500, total: 420_000, approvedOn: '2026-07-01', issuedOn: '2026-07-15' },
    { invoiceNo: 'INV-0390', periodStart: '2026-07-01', periodEnd: '2026-07-31', metres: 3_500, total: 420_000, approvedOn: '2026-07-31', issuedOn: '2026-08-14' },
    { invoiceNo: 'INV-0398', periodStart: '2026-08-01', periodEnd: '2026-08-31', metres: 3_500, total: 420_000, approvedOn: '2026-09-01', issuedOn: '2026-09-15' },
    { invoiceNo: 'INV-0412', periodStart: '2026-09-01', periodEnd: '2026-11-26', metres: 3_300, total: 396_000, approvedOn: '2026-11-27', issuedOn: null },
  ];
  const prior: number[] = [];
  for (const inv of sbgInvoices) {
    const c = computeInvoice({ totalAmount: inv.total, invoiceDate: inv.periodEnd, approvedOn: inv.approvedOn, terms: sbgTerms, prices: sbgPrices, priorShareAmounts: prior });
    prior.push(c.shareAmount);
    const [row] = await db
      .insert(s.invoices)
      .values({
        agreementId: sbg.ag.id,
        invoiceNo: inv.invoiceNo,
        periodStart: inv.periodStart,
        periodEnd: inv.periodEnd,
        metres: inv.metres,
        totalAmount: String(inv.total),
        approvedOn: inv.approvedOn,
        vwap: String(c.vwap),
        pricePerShare: String(c.pricePerShare),
        shareAmount: String(c.shareAmount),
        cashAmount: String(c.cashAmount),
        sharesOwed: c.sharesOwed,
        issueDueBy: c.issueDueBy,
        termsVersionId: sbg.current.id,
        shareEligibleAmount: String(c.shareEligibleAmount),
        fxRate: String(c.fxRate),
      })
      .returning();
    if (inv.issuedOn) {
      const hold = holdEnd(inv.issuedOn, sbgTerms);
      const [iss] = await db.insert(s.issuances).values({ invoiceId: row.id, shares: c.sharesOwed, issueDate: inv.issuedOn, holdUntil: hold, matchStatus: issuanceMatch(c.sharesOwed, c.sharesOwed) }).returning();
      await db.insert(s.ledgerEntries).values({ orgId: ironbark.id, companyId: co.SBG.id, entryType: 'issued', entryDate: inv.issuedOn, shares: c.sharesOwed, price: String(c.pricePerShare), costAmount: String(c.shareAmount), holdUntil: hold, sourceType: 'issuance', sourceId: iss.id });
    }
  }

  // Banfora phase 1: a TSXV company, invoiced in A$ (multi-currency invoicing is an open question in the README).
  const [bInv] = await db
    .insert(s.invoices)
    .values({ agreementId: bfg1.ag.id, invoiceNo: 'B-07', periodStart: '2026-06-01', periodEnd: '2026-07-24', metres: 7_500, totalAmount: '930000', approvedOn: '2026-07-27', vwap: '0.166667', pricePerShare: '0.15', shareAmount: '465000', cashAmount: '465000', sharesOwed: 3_100_000, issueDueBy: '2026-08-10', termsVersionId: bfg1.current.id, shareEligibleAmount: '930000' })
    .returning();
  const [bIss] = await db.insert(s.issuances).values({ invoiceId: bInv.id, shares: 3_100_000, issueDate: '2026-08-10', holdUntil: holdUntil('2026-08-10', 6), matchStatus: 'matched' }).returning();
  await db.insert(s.ledgerEntries).values({ orgId: ironbark.id, companyId: co.BFG.id, entryType: 'issued', entryDate: '2026-08-10', shares: 3_100_000, price: '0.15', costAmount: '465000', holdUntil: bIss.holdUntil, sourceType: 'issuance', sourceId: bIss.id });

  // ---------- Spreadsheet import (screen 1.2) ----------
  const [imp] = await db.insert(s.imports).values({ orgId: ironbark.id, filename: 'Ironbark equity positions.xlsx', uploadedAt: new Date('2026-11-02T01:00:00Z'), status: 'imported' }).returning();
  const imported = [
    { row: 2, name: 'Corella Cu', ticker: 'CRL', t: 'CRL', shares: 6_500_000, cost: 520_000, acquired: '2025-11-03', hold: '2026-05-03' },
    { row: 3, name: 'Tanami CG', ticker: 'TCG', t: 'TCG', shares: 5_000_000, cost: 300_000, acquired: '2026-06-21', hold: '2026-12-21' },
    { row: 4, name: 'Ashanti Ridge', ticker: 'ARG.V', t: 'ARG', shares: 2_800_000, cost: 560_000, acquired: '2025-12-01', hold: '2026-06-01' },
    { row: 5, name: 'Kalbarri Li', ticker: 'KLI', t: 'KLI', shares: 2_800_000, cost: 420_000, acquired: '2026-09-02', hold: '2027-03-02' },
  ];
  for (const r of imported) {
    const [ir] = await db
      .insert(s.importRows)
      .values({ importId: imp.id, rowNo: r.row, raw: { name: r.name, ticker: r.ticker, shares: r.shares, cost: r.cost, acquired: r.acquired, hold: r.hold }, companyId: co[r.t].id, shares: r.shares, costAmount: String(r.cost), acquiredOn: r.acquired, holdUntil: r.hold, matchStatus: 'imported' })
      .returning();
    await db.insert(s.ledgerEntries).values({ orgId: ironbark.id, companyId: co[r.t].id, entryType: 'imported', entryDate: r.acquired, shares: r.shares, price: String(r.cost / r.shares), costAmount: String(r.cost), holdUntil: r.hold, sourceType: 'import_row', sourceId: ir.id });
  }

  // ---------- A sale (Positions: Record a sale) ----------
  const [sale] = await db.insert(s.sales).values({ orgId: ironbark.id, companyId: co.ARG.id, tradeDate: '2026-11-18', shares: 900_000, price: '0.19', fees: '0' }).returning();
  await db.insert(s.ledgerEntries).values({ orgId: ironbark.id, companyId: co.ARG.id, entryType: 'sold', entryDate: '2026-11-18', shares: -900_000, price: '0.19', sourceType: 'sale', sourceId: sale.id });

  // ---------- Alerts (#30): run the nightly job for Dec 4 ----------
  const n = await runAlerts(ironbark.id, AS_OF);
  console.log(`Seeded sample data as of ${AS_OF}; ${n} alerts.`);
}

await main();
await sql.end();
