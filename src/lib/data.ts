/**
 * Data access: loads rows from Postgres and runs them through src/lib/calc.
 * Pages call these functions; nothing here is computed in SQL beyond simple filters,
 * so every number on screen traces to a tested calculation.
 */
import { and, desc, eq, inArray, isNull, lte, sql as dsql } from 'drizzle-orm';
import { db, schema as s } from '@/db/client';
import { buildLots, buildPosition, bookSummary, priceInReporting, type LedgerRow, type Position } from './calc/positions';
import {
  averageDailyVolume,
  daysToSell,
  holdCalendar,
  holdsEndingWithin,
  liquiditySummary,
  owedValue,
  shareOfBook,
  type Dimension,
  type ExposureItem,
  type Limits,
} from './calc/exposure';
import { cashRunwayMonths } from './calc/screening';
import { holdAlerts, issuanceDueAlert, limitAlerts, priceDropAlert, type AlertDraft } from './calc/alerts';
import { addDays, type ISODate } from './calc/util';

const num = (v: string | number | null | undefined) => (v === null || v === undefined ? null : Number(v));

export async function getAsOf(): Promise<ISODate> {
  if (process.env.AS_OF) return process.env.AS_OF;
  const [r] = await db.select({ d: dsql<string>`max(${s.prices.tradeDate})` }).from(s.prices);
  return r?.d ?? new Date().toISOString().slice(0, 10);
}

/** The MVP runs as one contractor until auth lands (see README, Known gaps). */
export async function getContractor() {
  const [org] = await db.select().from(s.organizations).where(eq(s.organizations.type, 'contractor')).limit(1);
  if (!org) throw new Error('No contractor organization. Run npm run db:seed.');
  return org;
}

export async function getLimits(orgId: string): Promise<Limits> {
  const [l] = await db.select().from(s.exposureLimits).where(eq(s.exposureLimits.orgId, orgId));
  return {
    perCompanyPct: num(l?.perCompanyPct),
    perCommodityPct: num(l?.perCommodityPct),
    perCountryPct: num(l?.perCountryPct),
    maxDaysToSell: l?.maxDaysToSell ?? null,
    volumeParticipationPct: num(l?.volumeParticipationPct) ?? 10,
  };
}

type Company = typeof s.companies.$inferSelect;

/**
 * Fees on each sale ledger entry, from the sales row it came from. Ledger entries don't carry fees, so
 * realized gains (#12) must add them back from here: proceeds are shares × price less fees.
 */
export async function saleFees(entries: { id: string; entryType: string; sourceType: string; sourceId: string | null }[]): Promise<Map<string, number>> {
  const saleIds = entries.filter((e) => e.entryType === 'sold' && e.sourceType === 'sale' && e.sourceId).map((e) => e.sourceId!);
  if (saleIds.length === 0) return new Map();
  const rows = await db.select({ id: s.sales.id, fees: s.sales.fees }).from(s.sales).where(inArray(s.sales.id, saleIds));
  const feeBySale = new Map(rows.map((r) => [r.id, Number(r.fees)]));
  return new Map(entries.flatMap((e) => (e.sourceId && feeBySale.has(e.sourceId) ? [[e.id, feeBySale.get(e.sourceId)!] as const] : [])));
}

/** Latest close on or before asOf, in the reporting currency (#10), plus recent volumes and closes. */
async function marketFor(companies: Company[], asOf: ISODate, reportingCcy: string) {
  const ids = companies.map((c) => c.id);
  if (ids.length === 0) return new Map<string, { price: number; localClose: number; adv: number; closes: { tradeDate: string; close: number }[] }>();
  const from = addDays(asOf, -90);
  const rows = await db
    .select()
    .from(s.prices)
    .where(and(inArray(s.prices.companyId, ids), lte(s.prices.tradeDate, asOf), dsql`${s.prices.tradeDate} >= ${from}`))
    .orderBy(desc(s.prices.tradeDate));
  const fx = await db.select().from(s.fxRates).where(and(eq(s.fxRates.toCcy, reportingCcy), lte(s.fxRates.rateDate, asOf))).orderBy(desc(s.fxRates.rateDate));
  const out = new Map<string, { price: number; localClose: number; adv: number; closes: { tradeDate: string; close: number }[] }>();
  for (const c of companies) {
    const mine = rows.filter((r) => r.companyId === c.id);
    if (mine.length === 0) continue;
    const latest = mine[0];
    const rate = c.currency === reportingCcy ? 1 : Number(fx.find((f) => f.fromCcy === c.currency && f.rateDate <= latest.tradeDate)?.rate ?? NaN);
    if (Number.isNaN(rate)) throw new Error(`No ${c.currency}→${reportingCcy} rate on or before ${latest.tradeDate}`);
    out.set(c.id, {
      price: priceInReporting(Number(latest.close), rate),
      localClose: Number(latest.close),
      adv: averageDailyVolume(mine.map((m) => ({ tradeDate: m.tradeDate, volume: m.volume })), asOf),
      closes: mine.map((m) => ({ tradeDate: m.tradeDate, close: Number(m.close) })),
    });
  }
  return out;
}

export interface BookPosition extends Position {
  company: Company;
  adv: number;
  daysToSell: number | null;
  sourceLabel: string;
  closes: { tradeDate: string; close: number }[];
}

/** Every position for an organization, valued at asOf: spec #7-#11, #16, #17. */
export async function loadBook(orgId: string, asOf: ISODate, reportingCcy: string, limits: Limits) {
  const entries = await db.select().from(s.ledgerEntries).where(and(eq(s.ledgerEntries.orgId, orgId), lte(s.ledgerEntries.entryDate, asOf)));
  const companyIds = [...new Set(entries.map((e) => e.companyId))];
  const companies = companyIds.length ? await db.select().from(s.companies).where(inArray(s.companies.id, companyIds)) : [];
  const market = await marketFor(companies, asOf, reportingCcy);
  const positions: BookPosition[] = [];
  for (const c of companies) {
    const rows: LedgerRow[] = entries
      .filter((e) => e.companyId === c.id)
      .map((e) => ({
        id: e.id,
        companyId: e.companyId,
        entryType: e.entryType,
        entryDate: e.entryDate,
        shares: e.shares,
        price: num(e.price),
        costAmount: num(e.costAmount),
        holdUntil: e.holdUntil,
      }));
    const m = market.get(c.id);
    if (!m) continue;
    const p = buildPosition(c.id, rows, m.price, asOf);
    if (!p) continue;
    const issued = rows.filter((r) => r.entryType === 'issued').length;
    positions.push({
      ...p,
      company: c,
      adv: m.adv,
      closes: m.closes,
      daysToSell: daysToSell(p.shares, m.adv, limits.volumeParticipationPct),
      sourceLabel: issued ? `${issued} issuance${issued > 1 ? 's' : ''}` : 'imported',
    });
  }
  positions.sort((a, b) => b.value - a.value);
  return { positions, entries, market };
}

function exposureItems(positions: BookPosition[]): ExposureItem[] {
  return positions.map((p) => ({
    companyId: p.companyId,
    companyName: p.company.name,
    commodity: p.company.primaryCommodity,
    country: p.company.country,
    exchange: p.company.exchange,
    value: p.value,
  }));
}

/** Shares owed on approved invoices with no issuance yet (#20). */
async function owedForOrg(orgId: string) {
  return db
    .select({
      invoiceNo: s.invoices.invoiceNo,
      sharesOwed: s.invoices.sharesOwed,
      issueDueBy: s.invoices.issueDueBy,
      approvedOn: s.invoices.approvedOn,
      pricePerShare: s.invoices.pricePerShare,
      companyId: s.agreements.companyId,
      agreementId: s.agreements.id,
    })
    .from(s.invoices)
    .innerJoin(s.agreements, eq(s.invoices.agreementId, s.agreements.id))
    .leftJoin(s.issuances, eq(s.issuances.invoiceId, s.invoices.id))
    .where(and(eq(s.agreements.contractorOrgId, orgId), isNull(s.issuances.id), dsql`${s.invoices.sharesOwed} > 0`));
}

const DIMENSIONS: Dimension[] = ['company', 'commodity', 'country', 'exchange'];

/** Number of groupings over their limit, across all dimensions (#15): drives the menu badge. */
function countOvers(groups: Record<Dimension, ReturnType<typeof shareOfBook>>) {
  return DIMENSIONS.reduce((n, d) => n + groups[d].filter((g) => g.status === 'over').length, 0);
}

export async function getExposure() {
  const org = await getContractor();
  const asOf = await getAsOf();
  const limits = await getLimits(org.id);
  const { positions } = await loadBook(org.id, asOf, org.reportingCurrency, limits);
  const items = exposureItems(positions);
  const groups = Object.fromEntries(DIMENSIONS.map((d) => [d, shareOfBook(items, d, limits)])) as Record<Dimension, ReturnType<typeof shareOfBook>>;
  const liquidity = liquiditySummary(
    positions.map((p) => ({ companyId: p.companyId, lots: p.lots, price: p.price, adv: p.adv })),
    limits.volumeParticipationPct,
    asOf,
  );
  const calendar = holdCalendar(positions.map((p) => ({ companyId: p.companyId, lots: p.lots, price: p.price })), asOf);
  const owedRows = await owedForOrg(org.id);
  const priceById = new Map(positions.map((p) => [p.companyId, p.price]));
  const owed = owedRows.map((o) => ({ ...o, value: owedValue([{ shares: o.sharesOwed ?? 0, price: priceById.get(o.companyId) ?? 0 }]) }));
  const summary = bookSummary(positions);
  const nameById = new Map(positions.map((p) => [p.companyId, p.company.name]));
  const overCount = countOvers(groups);
  return { org, asOf, limits, positions, groups, overCount, liquidity, calendar: calendar.map((c) => ({ ...c, companyName: nameById.get(c.companyId) ?? '' })), owed, summary };
}

export async function getPositions() {
  const org = await getContractor();
  const asOf = await getAsOf();
  const limits = await getLimits(org.id);
  const { positions, entries } = await loadBook(org.id, asOf, org.reportingCurrency, limits);
  const summary = bookSummary(positions);
  const items = exposureItems(positions);
  const overCount = countOvers(Object.fromEntries(DIMENSIONS.map((d) => [d, shareOfBook(items, d, limits)])) as Record<Dimension, ReturnType<typeof shareOfBook>>);
  const companyIds = [...new Set(entries.map((e) => e.companyId))];
  const companies = companyIds.length ? await db.select().from(s.companies).where(inArray(s.companies.id, companyIds)) : [];
  const nameById = new Map(companies.map((c) => [c.id, c.name]));

  // Realized gains come from replaying each company's ledger (#12), with each sale's fees.
  const fees = await saleFees(entries);
  const realized = new Map<string, number>();
  for (const id of companyIds) {
    const rows = entries.filter((e) => e.companyId === id).map((e) => ({ id: e.id, companyId: e.companyId, entryType: e.entryType, entryDate: e.entryDate, shares: e.shares, price: num(e.price), costAmount: num(e.costAmount), holdUntil: e.holdUntil, fees: fees.get(e.id) }));
    for (const sale of buildLots(rows).sales) realized.set(sale.sourceId, sale.realizedGain);
  }

  const owed = await owedForOrg(org.id);
  const invoiceNoByIssuance = new Map(
    (
      await db
        .select({ issuanceId: s.issuances.id, invoiceNo: s.invoices.invoiceNo })
        .from(s.issuances)
        .innerJoin(s.invoices, eq(s.issuances.invoiceId, s.invoices.id))
    ).map((r) => [r.issuanceId, r.invoiceNo]),
  );
  const activity = [
    ...owed.map((o) => ({
      key: `owed-${o.invoiceNo}`,
      date: o.approvedOn ?? asOf,
      kind: 'Owed' as const,
      companyId: o.companyId,
      company: nameById.get(o.companyId) ?? '',
      shares: o.sharesOwed ?? 0,
      price: num(o.pricePerShare),
      source: `${o.invoiceNo} · not counted until issued`,
    })),
    ...entries.map((e) => ({
      key: e.id,
      date: e.entryDate,
      kind: e.entryType === 'sold' ? ('Sale' as const) : e.entryType === 'issued' ? ('Issued' as const) : e.entryType === 'imported' ? ('Imported' as const) : ('Correction' as const),
      companyId: e.companyId,
      company: nameById.get(e.companyId) ?? '',
      shares: e.shares,
      price: num(e.price),
      source:
        e.entryType === 'sold'
          ? `Broker note · realized ${fmtSigned(realized.get(e.id) ?? 0)}`
          : e.entryType === 'issued'
            ? `${invoiceNoByIssuance.get(e.sourceId ?? '') ?? 'Issuance'}`
            : e.entryType === 'imported'
              ? 'Spreadsheet import'
              : (e.reason ?? 'Correction'),
    })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  return { org, asOf, positions, summary, activity, overCount };
}

const fmtSigned = (n: number) => `${n < 0 ? '−' : '+'}A$${Math.abs(Math.round(n)).toLocaleString('en-AU')}`;

export async function getDealDesk() {
  const ex = await getExposure();
  const { org, asOf } = ex;
  const overs = DIMENSIONS.flatMap((d) => ex.groups[d].filter((g) => g.status === 'over').map((g) => ({ ...g, dimension: d })));
  const holdsSoon = holdsEndingWithin(ex.calendar, asOf);

  const requests = await db
    .select({
      programId: s.programs.id,
      project: s.programs.project,
      drillType: s.programs.drillType,
      metres: s.programs.metres,
      budget: s.programs.budget,
      sharePct: s.programs.sharePctRequested,
      submittedAt: s.programs.submittedAt,
      status: s.programRecipients.status,
      company: s.companies,
    })
    .from(s.programRecipients)
    .innerJoin(s.programs, eq(s.programRecipients.programId, s.programs.id))
    .innerJoin(s.companies, eq(s.programs.companyId, s.companies.id))
    .where(and(eq(s.programRecipients.contractorOrgId, org.id), inArray(s.programRecipients.status, ['sent', 'viewed', 'responded'])))
    .orderBy(desc(s.programs.submittedAt));

  const financials = requests.length
    ? await db
        .select()
        .from(s.companyFinancials)
        .where(inArray(s.companyFinancials.companyId, requests.map((r) => r.company.id)))
        .orderBy(desc(s.companyFinancials.periodEnd))
    : [];
  const negotiating = await db
    .select({ programId: s.agreements.programId, versionNo: s.agreementVersions.versionNo, sharePct: s.agreementVersions.sharePct, budget: s.agreementVersions.budget, authorOrgId: s.agreementVersions.authorOrgId })
    .from(s.agreements)
    .innerJoin(s.agreementVersions, eq(s.agreements.currentVersionId, s.agreementVersions.id))
    .where(and(eq(s.agreements.contractorOrgId, org.id), eq(s.agreements.status, 'negotiating')));

  const requestRows = requests.map((r) => {
    const f = financials.find((x) => x.companyId === r.company.id);
    const runway = f ? cashRunwayMonths(Number(f.cash), Number(f.quarterlySpend)) : null;
    const deal = negotiating.find((n) => n.programId === r.programId);
    const sharePct = deal ? Number(deal.sharePct) : Number(r.sharePct);
    const budget = deal ? Number(deal.budget) : Number(r.budget);
    return {
      ...r,
      runway,
      sharePct,
      inShares: (budget * sharePct) / 100,
      budget: Number(r.budget),
      statusLabel: deal ? `Terms v${deal.versionNo} ${deal.authorOrgId === org.id ? 'sent' : 'received'}` : r.status === 'sent' ? 'New' : 'Viewed',
    };
  });

  const signed = await db
    .select({ agreement: s.agreements, company: s.companies })
    .from(s.agreements)
    .innerJoin(s.companies, eq(s.agreements.companyId, s.companies.id))
    .where(and(eq(s.agreements.contractorOrgId, org.id), inArray(s.agreements.status, ['signed', 'active'])));
  const steps = signed.length ? await db.select().from(s.approvalSteps).where(inArray(s.approvalSteps.agreementId, signed.map((x) => x.agreement.id))) : [];
  const deals = signed.map(({ agreement, company }) => {
    const mine = steps.filter((st) => st.agreementId === agreement.id).sort((a, b) => a.stepNo - b.stepNo);
    const pending = mine.find((st) => st.status === 'pending');
    const owed = ex.owed.filter((o) => o.agreementId === agreement.id);
    const owedShares = owed.reduce((a, o) => a + (o.sharesOwed ?? 0), 0);
    return {
      id: agreement.id,
      company,
      stage: agreement.status === 'signed' && pending ? `Exchange approval · ${mine.length - mine.filter((x) => x.status === 'pending').length} of ${mine.length}` : 'Drilling and invoicing',
      nextStep: pending ? pending.title : owed.length ? `Issue shares for ${owed.map((o) => o.invoiceNo).join(', ')}` : 'Log the next invoice',
      owedShares,
    };
  });

  const alertRows = await db
    .select({ alert: s.alerts, companyName: s.companies.name })
    .from(s.alerts)
    .leftJoin(s.companies, eq(s.alerts.companyId, s.companies.id))
    .where(and(eq(s.alerts.orgId, org.id), isNull(s.alerts.readAt)))
    .orderBy(s.alerts.type);

  return { ...ex, overs, holdsSoon, requests: requestRows, deals, alerts: alertRows };
}

/**
 * #30 Nightly alert job: recomputes the rule-based alerts for one organization.
 * Unread alerts from earlier runs are replaced; read ones are kept as history.
 */
export async function runAlerts(orgId: string, asOf: ISODate) {
  const [org] = await db.select().from(s.organizations).where(eq(s.organizations.id, orgId));
  const limits = await getLimits(orgId);
  const { positions } = await loadBook(orgId, asOf, org.reportingCurrency, limits);
  const items = exposureItems(positions);
  const companyIdByKey = Object.fromEntries(positions.map((p) => [p.company.name, p.companyId]));
  const drafts: AlertDraft[] = [
    ...limitAlerts((['company', 'commodity', 'country'] as Dimension[]).map((d) => ({ dimension: d, shares: shareOfBook(items, d, limits), companyIdByKey }))),
    ...holdAlerts(holdsEndingWithin(holdCalendar(positions.map((p) => ({ companyId: p.companyId, lots: p.lots, price: p.price })), asOf), asOf)),
    ...positions.map((p) => priceDropAlert(p.companyId, p.closes)).filter((a): a is AlertDraft => !!a),
  ];
  for (const o of await owedForOrg(orgId)) {
    const a = o.issueDueBy ? issuanceDueAlert(o.companyId, o.invoiceNo, o.issueDueBy, asOf) : null;
    if (a) drafts.push(a);
  }
  // Event alerts: financings and news in the last 7 days for companies held.
  const heldIds = positions.map((p) => p.companyId);
  if (heldIds.length) {
    const recent = await db
      .select()
      .from(s.newsItems)
      .where(and(inArray(s.newsItems.companyId, heldIds), dsql`${s.newsItems.publishedAt} >= ${addDays(asOf, -7)}`));
    for (const n of recent) drafts.push({ type: 'news', companyId: n.companyId, payload: { headline: n.headline, date: n.publishedAt.toISOString().slice(0, 10), url: n.sourceUrl } });
  }
  await db.delete(s.alerts).where(and(eq(s.alerts.orgId, orgId), isNull(s.alerts.readAt)));
  if (drafts.length) await db.insert(s.alerts).values(drafts.map((d) => ({ orgId, type: d.type, companyId: d.companyId, payload: d.payload })));
  return drafts.length;
}
