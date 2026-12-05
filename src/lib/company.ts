/**
 * Company profile: everything the contractor has with one listed company. Its position (lots traced
 * to their source), every deal (terms, approvals, invoices, issuances, history) and the public filings.
 * Numbers come from the same calculations as the other screens.
 */
import { and, desc, eq, gte, inArray, lte } from 'drizzle-orm';
import { db, schema as s } from '@/db/client';
import { capUsed, estimatedShares, type HoldType, type IssueFailure, type PricingAnchor, type PricingBasis } from './calc/invoice';
import { buildLots, type LedgerRow } from './calc/positions';
import { cashRunwayMonths, changeSinceRaise, marketCap } from './calc/screening';
import { changedTerms, type TermField, type TermValues } from './calc/terms';
import { addDays, type ISODate } from './calc/util';
import { getExposure, saleFees } from './data';
import { int, price, shortDate } from './format';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: string | null | undefined) => (v === null || v === undefined ? null : Number(v));
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

type Version = typeof s.agreementVersions.$inferSelect;
type Agreement = typeof s.agreements.$inferSelect;

/** Where a deal is: negotiating terms, waiting on exchange approval, drilling and invoicing, or done. */
export type DealStage = 'negotiating' | 'approval' | 'active' | 'closed';
const stageOf = (a: Agreement): DealStage => (a.status === 'negotiating' ? 'negotiating' : a.status === 'signed' ? 'approval' : a.status === 'active' ? 'active' : 'closed');
const STAGE_ORDER: Record<DealStage, number> = { active: 0, approval: 1, negotiating: 2, closed: 3 };

const termValues = (v: Version): TermValues => ({
  metres: v.metres,
  budget: v.budget,
  sharePct: v.sharePct,
  shareCapAmount: v.shareCapAmount,
  vwapDays: v.vwapDays,
  discountPct: v.discountPct,
  floorPrice: v.floorPrice,
  issueWithinBdays: v.issueWithinBdays,
  holdMonths: v.holdMonths,
  invoicingBasis: v.invoicingBasis,
  pricingBasis: v.pricingBasis,
  pricingAnchor: v.pricingAnchor,
  fixedPrice: v.fixedPrice,
  invoiceCurrency: v.invoiceCurrency,
  fxBasis: v.fxBasis,
  fxFixedRate: v.fxFixedRate,
  cashOnlyItems: v.cashOnlyItems,
  cashPaymentDays: v.cashPaymentDays,
  lateInterestPct: v.lateInterestPct,
  shareCapShares: v.shareCapShares,
  shareCapPctIssued: v.shareCapPctIssued,
  approvalWithinBdays: v.approvalWithinBdays,
  deemedApproval: v.deemedApproval,
  holdType: v.holdType,
  shareRecipient: v.shareRecipient,
  requiresShareholderApproval: v.requiresShareholderApproval,
  requiresExchangeAcceptance: v.requiresExchangeAcceptance,
  issueFailure: v.issueFailure,
  issueFailureCashBdays: v.issueFailureCashBdays,
  startDate: v.startDate,
  expectedMonths: v.expectedMonths,
  minMetres: v.minMetres,
});

export interface Terms {
  versionNo: number;
  metres: number;
  budget: number;
  sharePct: number;
  shareCapAmount: number | null;
  vwapDays: number;
  discountPct: number;
  floorPrice: number | null;
  issueWithinBdays: number;
  holdMonths: number;
  invoicingBasis: string;
  pricingBasis: PricingBasis;
  pricingAnchor: PricingAnchor;
  fixedPrice: number | null;
  invoiceCurrency: string;
  fxBasis: 'anchor_date' | 'fixed';
  fxFixedRate: number | null;
  cashOnlyItems: string[];
  cashPaymentDays: number;
  lateInterestPct: number | null;
  shareCapShares: number | null;
  shareCapPctIssued: number | null;
  approvalWithinBdays: number | null;
  deemedApproval: boolean;
  holdType: HoldType;
  shareRecipient: string | null;
  requiresShareholderApproval: boolean;
  requiresExchangeAcceptance: boolean;
  issueFailure: IssueFailure;
  issueFailureCashBdays: number | null;
  startDate: ISODate | null;
  expectedMonths: number | null;
  minMetres: number | null;
  author: string;
}

export interface HistoryItem {
  at: string; // ISO timestamp, for sorting
  date: ISODate;
  text: string;
}

export async function getCompanyProfile(companyId: string) {
  if (!UUID.test(companyId)) return null;
  const [company] = await db.select().from(s.companies).where(eq(s.companies.id, companyId));
  if (!company) return null;

  const ex = await getExposure();
  const { org, asOf, limits } = ex;

  // ---------- Position ----------
  const position = ex.positions.find((p) => p.companyId === companyId) ?? null;
  const companyShare = ex.groups.company.find((g) => g.key === company.name) ?? null;
  const commodityShare = ex.groups.commodity.find((g) => g.key === company.primaryCommodity) ?? null;
  const sellable = ex.liquidity.perCompany.find((p) => p.companyId === companyId) ?? null;
  const owed = ex.owed.filter((o) => o.companyId === companyId);

  const entries = await db
    .select()
    .from(s.ledgerEntries)
    .where(and(eq(s.ledgerEntries.orgId, org.id), eq(s.ledgerEntries.companyId, companyId), lte(s.ledgerEntries.entryDate, asOf)))
    .orderBy(desc(s.ledgerEntries.entryDate));

  // Each ledger entry traces to an issuance (and so an invoice and agreement), a spreadsheet row, a sale or a correction.
  const idsOf = (type: string) => entries.filter((e) => e.sourceType === type && e.sourceId).map((e) => e.sourceId!);
  const issuanceIds = idsOf('issuance');
  const importRowIds = idsOf('import_row');
  const [issuanceSources, importSources] = await Promise.all([
    issuanceIds.length
      ? db
          .select({ id: s.issuances.id, invoiceNo: s.invoices.invoiceNo, agreementId: s.agreements.id, agreementTitle: s.agreements.title })
          .from(s.issuances)
          .innerJoin(s.invoices, eq(s.issuances.invoiceId, s.invoices.id))
          .innerJoin(s.agreements, eq(s.invoices.agreementId, s.agreements.id))
          .where(inArray(s.issuances.id, issuanceIds))
      : [],
    importRowIds.length
      ? db
          .select({ id: s.importRows.id, rowNo: s.importRows.rowNo, filename: s.imports.filename })
          .from(s.importRows)
          .innerJoin(s.imports, eq(s.importRows.importId, s.imports.id))
          .where(inArray(s.importRows.id, importRowIds))
      : [],
  ]);

  const fees = await saleFees(entries);
  const rows: LedgerRow[] = entries.map((e) => ({ id: e.id, companyId: e.companyId, entryType: e.entryType, entryDate: e.entryDate, shares: e.shares, price: num(e.price), costAmount: num(e.costAmount), holdUntil: e.holdUntil, fees: fees.get(e.id) }));
  const realized = new Map(buildLots(rows).sales.map((x) => [x.sourceId, x.realizedGain]));

  const sourceOf = (e: (typeof entries)[number]): { label: string; dealId: string | null } => {
    if (e.sourceType === 'issuance') {
      const src = issuanceSources.find((x) => x.id === e.sourceId);
      return src ? { label: `${src.invoiceNo} · ${src.agreementTitle}`, dealId: src.agreementId } : { label: 'Issuance', dealId: null };
    }
    if (e.sourceType === 'import_row') {
      const src = importSources.find((x) => x.id === e.sourceId);
      return { label: src ? `${src.filename}, row ${src.rowNo}` : 'Spreadsheet import', dealId: null };
    }
    if (e.entryType === 'sold') return { label: 'Broker note', dealId: null };
    return { label: e.reason ?? 'Correction', dealId: null };
  };
  const ledger = entries.map((e) => ({
    id: e.id,
    date: e.entryDate,
    type: e.entryType,
    shares: e.shares,
    price: num(e.price),
    realizedGain: realized.get(e.id) ?? null,
    ...sourceOf(e),
  }));
  const lots = (position?.lots ?? []).map((l, i) => {
    const entry = ledger.find((e) => e.id === l.sourceId);
    return { ...l, lotNo: i + 1, costPerShare: l.shares ? l.costAmount / l.shares : 0, free: !l.holdUntil || l.holdUntil < asOf, source: entry?.label ?? '', dealId: entry?.dealId ?? null };
  });

  // ---------- Deals ----------
  const agreements = await db.select().from(s.agreements).where(and(eq(s.agreements.contractorOrgId, org.id), eq(s.agreements.companyId, companyId)));
  const agIds = agreements.map((a) => a.id);
  const [versions, steps, invoiceRows, events, progress] = agIds.length
    ? await Promise.all([
        db.select().from(s.agreementVersions).where(inArray(s.agreementVersions.agreementId, agIds)),
        db.select().from(s.approvalSteps).where(inArray(s.approvalSteps.agreementId, agIds)),
        db.select({ invoice: s.invoices, issuance: s.issuances }).from(s.invoices).leftJoin(s.issuances, eq(s.issuances.invoiceId, s.invoices.id)).where(inArray(s.invoices.agreementId, agIds)),
        db.select().from(s.agreementEvents).where(inArray(s.agreementEvents.agreementId, agIds)),
        db.select().from(s.milestoneProgress).where(inArray(s.milestoneProgress.agreementId, agIds)),
      ])
    : [[], [], [], [], []];
  const currentIds = agreements.flatMap((a) => (a.currentVersionId ? [a.currentVersionId] : []));
  const milestoneRows = currentIds.length ? await db.select().from(s.milestones).where(inArray(s.milestones.agreementVersionId, currentIds)) : [];
  // Today's close, for the cap check (an estimate: the real price is set before each invoice).
  const [lastClose] = await db
    .select({ close: s.prices.close })
    .from(s.prices)
    .where(and(eq(s.prices.companyId, companyId), lte(s.prices.tradeDate, asOf)))
    .orderBy(desc(s.prices.tradeDate))
    .limit(1);
  const todayClose = lastClose ? Number(lastClose.close) : null;
  const orgIds = [...new Set([...versions.map((v) => v.authorOrgId), ...events.flatMap((e) => (e.actorOrgId ? [e.actorOrgId] : []))])];
  const orgNames = new Map((orgIds.length ? await db.select({ id: s.organizations.id, name: s.organizations.name }).from(s.organizations).where(inArray(s.organizations.id, orgIds)) : []).map((o) => [o.id, o.id === org.id ? 'You' : o.name]));
  const short = (name: string) => (name === 'You' ? name : name.split(' ')[0]); // "Yarrie Gold" → "Yarrie"

  const deals = agreements
    .map((a) => {
      const vs = versions.filter((v) => v.agreementId === a.id).sort((x, y) => x.versionNo - y.versionNo);
      const current = vs.find((v) => v.id === a.currentVersionId) ?? vs.at(-1)!;
      const prev = vs[vs.indexOf(current) - 1];
      const toTerms = (v: Version): Terms => ({
        versionNo: v.versionNo,
        metres: v.metres,
        budget: Number(v.budget),
        sharePct: Number(v.sharePct),
        shareCapAmount: num(v.shareCapAmount),
        vwapDays: v.vwapDays,
        discountPct: Number(v.discountPct),
        floorPrice: num(v.floorPrice),
        issueWithinBdays: v.issueWithinBdays,
        holdMonths: v.holdMonths,
        invoicingBasis: v.invoicingBasis,
        pricingBasis: v.pricingBasis,
        pricingAnchor: v.pricingAnchor,
        fixedPrice: num(v.fixedPrice),
        invoiceCurrency: v.invoiceCurrency,
        fxBasis: v.fxBasis,
        fxFixedRate: num(v.fxFixedRate),
        cashOnlyItems: v.cashOnlyItems,
        cashPaymentDays: v.cashPaymentDays,
        lateInterestPct: num(v.lateInterestPct),
        shareCapShares: v.shareCapShares,
        shareCapPctIssued: num(v.shareCapPctIssued),
        approvalWithinBdays: v.approvalWithinBdays,
        deemedApproval: v.deemedApproval,
        holdType: v.holdType,
        shareRecipient: v.shareRecipient,
        requiresShareholderApproval: v.requiresShareholderApproval,
        requiresExchangeAcceptance: v.requiresExchangeAcceptance,
        issueFailure: v.issueFailure,
        issueFailureCashBdays: v.issueFailureCashBdays,
        startDate: v.startDate,
        expectedMonths: v.expectedMonths,
        minMetres: v.minMetres,
        author: orgNames.get(v.authorOrgId) ?? '',
      });
      const changes: TermField[] = prev ? changedTerms(termValues(prev), termValues(current)) : [];
      const mySteps = steps.filter((x) => x.agreementId === a.id).sort((x, y) => x.stepNo - y.stepNo);
      const invoices = invoiceRows
        .filter((r) => r.invoice.agreementId === a.id)
        .sort((x, y) => (x.invoice.periodStart < y.invoice.periodStart ? -1 : 1))
        .map(({ invoice: i, issuance }) => ({
          id: i.id,
          invoiceNo: i.invoiceNo,
          periodStart: i.periodStart,
          periodEnd: i.periodEnd,
          metres: i.metres,
          total: Number(i.totalAmount),
          cash: num(i.cashAmount),
          shareAmount: num(i.shareAmount),
          pricePerShare: num(i.pricePerShare),
          sharesOwed: i.sharesOwed,
          shareEligible: num(i.shareEligibleAmount),
          fxRate: num(i.fxRate),
          deemedApproved: i.deemedApproved,
          approvedOn: i.approvedOn,
          issueDueBy: i.issueDueBy,
          issuance: issuance ? { shares: issuance.shares, issueDate: issuance.issueDate, holdUntil: issuance.holdUntil, matchStatus: issuance.matchStatus } : null,
        }));
      const approvedInvoices = invoices.filter((i) => i.approvedOn);
      const terms = toTerms(current);
      const cap = capUsed(
        approvedInvoices.map((i) => i.shareAmount ?? 0),
        terms.shareCapAmount,
        invoices.map((i) => i.metres),
      );
      const stage = stageOf(a);
      const pendingStep = mySteps.find((x) => x.status === 'pending');
      const owedInvoices = invoices.filter((i) => i.approvedOn && !i.issuance && (i.sharesOwed ?? 0) > 0);
      const junior = short(orgNames.get(a.juniorOrgId) ?? company.name);

      let nextStep: string;
      if (stage === 'negotiating') {
        const waitingOnJunior = current.contractorApprovedAt && !current.juniorApprovedAt;
        nextStep = waitingOnJunior ? `Waiting on ${junior} to approve v${current.versionNo}` : `Your turn: review v${current.versionNo} from ${short(terms.author)}`;
      } else if (stage === 'approval') nextStep = pendingStep ? `${pendingStep.title}${pendingStep.expectedBy ? `, expected by ${shortDate(pendingStep.expectedBy)}` : ''}` : 'Mark the deal active';
      else if (stage === 'active') nextStep = owedInvoices.length ? `Record the issuance for ${owedInvoices.map((i) => `${i.invoiceNo} (due ${shortDate(i.issueDueBy ?? asOf)})`).join(', ')}` : 'Log the next invoice';
      else nextStep = a.status === 'cancelled' ? 'Cancelled' : 'Closed';

      // History: recorded events plus the dated facts on the deal itself.
      const history: HistoryItem[] = [
        ...events
          .filter((e) => e.agreementId === a.id)
          .map((e) => {
            const d = (e.detail ?? {}) as { versionNo?: number; changes?: number };
            const who = orgNames.get(e.actorOrgId ?? '') ?? '';
            const text =
              e.event === 'version_sent'
                ? `${who} sent v${d.versionNo}${d.changes ? `: ${d.changes} change${d.changes > 1 ? 's' : ''}` : ''}`
                : e.event === 'responded'
                  ? `${who} responded; names now visible to both sides`
                  : `${who} ${e.event.replace(/_/g, ' ')}`;
            return { at: e.at.toISOString(), date: isoDay(e.at), text };
          }),
        ...(a.signedOn ? [{ at: `${a.signedOn}T12:00:00Z`, date: a.signedOn, text: `Agreement v${current.versionNo} signed by both sides` }] : []),
        ...mySteps.filter((x) => x.completedOn && x.stepNo > 1).map((x) => ({ at: `${x.completedOn}T12:00:01Z`, date: x.completedOn!, text: x.title })),
        ...approvedInvoices.map((i) => ({ at: `${i.approvedOn}T12:00:02Z`, date: i.approvedOn!, text: `${i.invoiceNo} approved: ${int(i.sharesOwed ?? 0)} shares owed at ${price(i.pricePerShare)}` })),
        ...invoices
          .filter((i) => i.issuance)
          .map((i) => ({
            at: `${i.issuance!.issueDate}T12:00:03Z`,
            date: i.issuance!.issueDate,
            text: `${int(i.issuance!.shares)} shares issued for ${i.invoiceNo}${i.issuance!.matchStatus === 'mismatch' ? ' (does not match the shares owed)' : ''}`,
          })),
      ].sort((x, y) => (x.at < y.at ? 1 : -1));

      // Milestones as agreed in the current version, with progress tracked on the agreement.
      const milestones = milestoneRows
        .filter((m) => m.agreementVersionId === current.id)
        .sort((x, y) => x.seq - y.seq)
        .map((m) => {
          const pr = progress.find((x) => x.agreementId === a.id && x.seq === m.seq);
          const status = pr?.status ?? 'pending';
          return { seq: m.seq, title: m.title, dueBy: m.dueBy, metresTarget: m.metresTarget, status, metOn: pr?.metOn ?? null, overdue: status === 'pending' && !!m.dueBy && m.dueBy < asOf };
        });

      // Review prompts for the term sheet (not legal advice): how many shares the cap could mean at today's
      // price, as a share of the company, against a 15% placement capacity; and the discount against 25%.
      const capEstimate =
        terms.shareCapAmount !== null && todayClose
          ? terms.pricingBasis === 'fixed' && terms.fixedPrice
            ? terms.shareCapAmount / terms.fixedPrice
            : estimatedShares(terms.shareCapAmount, todayClose, terms.discountPct).exact
          : null;
      const checks = {
        capShares: capEstimate !== null ? Math.floor(capEstimate) : null,
        capPctIssued: capEstimate !== null && company.sharesOutstanding ? capEstimate / company.sharesOutstanding : null,
        capacityShares: company.sharesOutstanding ? Math.floor(company.sharesOutstanding * 0.15) : null,
        discountOk: terms.discountPct <= 25,
      };

      return {
        id: a.id,
        title: a.title,
        status: a.status,
        stage,
        signedOn: a.signedOn,
        junior,
        terms,
        prevTerms: prev ? toTerms(prev) : null,
        changes,
        versionCount: vs.length,
        approvedBy: { you: current.contractorApprovedAt ? isoDay(current.contractorApprovedAt) : null, them: current.juniorApprovedAt ? isoDay(current.juniorApprovedAt) : null },
        steps: mySteps.map((x) => ({ id: x.id, stepNo: x.stepNo, title: x.title, status: x.status, completedOn: x.completedOn, expectedBy: x.expectedBy, exchange: x.exchange })),
        invoices,
        cap,
        nextStep,
        history,
        milestones,
        checks,
        exchange: company.exchange,
        shareCurrency: company.currency,
      };
    })
    .sort((x, y) => STAGE_ORDER[x.stage] - STAGE_ORDER[y.stage]);

  // Requests this company sent the contractor that have no agreement yet.
  const programIdsWithDeals = agreements.flatMap((a) => (a.programId ? [a.programId] : []));
  const requests = (
    await db
      .select({ program: s.programs, status: s.programRecipients.status })
      .from(s.programRecipients)
      .innerJoin(s.programs, eq(s.programRecipients.programId, s.programs.id))
      .where(and(eq(s.programRecipients.contractorOrgId, org.id), eq(s.programs.companyId, companyId), inArray(s.programRecipients.status, ['sent', 'viewed'])))
  )
    .filter((r) => !programIdsWithDeals.includes(r.program.id))
    .map(({ program: p, status }) => ({
      id: p.id,
      project: p.project,
      drillType: p.drillType,
      metres: p.metres,
      budget: Number(p.budget),
      sharePct: Number(p.sharePctRequested),
      earliestStart: p.earliestStart,
      expectedMonths: p.expectedMonths,
      submittedOn: p.submittedAt ? isoDay(p.submittedAt) : null,
      status,
    }));

  // ---------- Market and filings ----------
  const localPrices = await db
    .select({ tradeDate: s.prices.tradeDate, close: s.prices.close, volume: s.prices.volume })
    .from(s.prices)
    .where(and(eq(s.prices.companyId, companyId), lte(s.prices.tradeDate, asOf), gte(s.prices.tradeDate, addDays(asOf, -90))))
    .orderBy(desc(s.prices.tradeDate));
  const latestClose = localPrices[0] ? Number(localPrices[0].close) : null;
  const ccy = company.currency === 'AUD' ? 'A$' : company.currency === 'CAD' ? 'C$' : `${company.currency} `;

  // The chart shows A$ against cost for a held position (converted at the latest rate, as on Positions),
  // and the company's own currency otherwise.
  const chart = position
    ? (() => {
        const rate = position.closes[0]?.close ? position.price / position.closes[0].close : 1;
        return { currency: 'A$', costPerShare: position.costPerShare as number | null, points: [...position.closes].reverse().map((c) => ({ date: c.tradeDate, price: c.close * rate })) };
      })()
    : { currency: ccy, costPerShare: null, points: [...localPrices].reverse().map((p) => ({ date: p.tradeDate, price: Number(p.close) })) };

  const [financials, financingRows, news] = await Promise.all([
    db.select().from(s.companyFinancials).where(eq(s.companyFinancials.companyId, companyId)).orderBy(desc(s.companyFinancials.periodEnd)).limit(1),
    db.select().from(s.financings).where(eq(s.financings.companyId, companyId)).orderBy(desc(s.financings.announcedOn)),
    db.select().from(s.newsItems).where(eq(s.newsItems.companyId, companyId)).orderBy(desc(s.newsItems.publishedAt)).limit(10),
  ]);
  const f = financials[0];
  const facts = {
    currency: ccy,
    latestClose,
    sharesOutstanding: company.sharesOutstanding,
    marketCap: company.sharesOutstanding && latestClose !== null ? marketCap(company.sharesOutstanding, latestClose) : null,
    financials: f ? { periodEnd: f.periodEnd, cash: Number(f.cash), quarterlySpend: Number(f.quarterlySpend), runway: cashRunwayMonths(Number(f.cash), Number(f.quarterlySpend)), filedOn: f.filedOn, sourceUrl: f.sourceUrl } : null,
    financings: financingRows.map((x) => ({
      id: x.id,
      announcedOn: x.announcedOn,
      amount: Number(x.amount),
      currency: x.currency === 'AUD' ? 'A$' : x.currency === 'CAD' ? 'C$' : `${x.currency} `,
      price: num(x.price),
      sinceRaise: x.price && latestClose !== null && x.currency === company.currency ? changeSinceRaise(latestClose, Number(x.price)) : null,
      sourceUrl: x.sourceUrl,
    })),
    news: news.map((n) => ({ id: n.id, date: isoDay(n.publishedAt), kind: n.kind, headline: n.headline, sourceUrl: n.sourceUrl })),
  };

  return {
    org,
    asOf,
    limits,
    overCount: ex.overCount,
    company,
    position,
    companyShare,
    commodityShare,
    sellable,
    owed,
    lots,
    ledger,
    deals,
    requests,
    chart,
    facts,
  };
}

export type CompanyProfile = NonNullable<Awaited<ReturnType<typeof getCompanyProfile>>>;
export type Deal = CompanyProfile['deals'][number];
