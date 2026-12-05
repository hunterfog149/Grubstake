/**
 * Search index for the top bar: one document per company, per position and per deal, with the words a user
 * might type (name, ticker, exchange, commodity, place, deal title, stage, invoice numbers).
 * Built on the server per request and matched in the browser (cmdk's fuzzy ranking), which is instant
 * at a contractor's scale (tens to hundreds of documents). If that grows to thousands, move matching to
 * Postgres with a pg_trgm index over the same fields and keep this shape.
 */
import { and, eq, inArray, lte, sql as dsql } from 'drizzle-orm';
import { db, schema as s } from '@/db/client';
import { getAsOf, getContractor } from './data';
import { int } from './format';

export interface SearchDoc {
  id: string; // unique across types
  type: 'company' | 'position' | 'deal';
  title: string;
  subtitle: string;
  ticker: string;
  keywords: string[];
  href: string;
}

const STAGE: Record<string, string> = { negotiating: 'Negotiating', signed: 'Exchange approval', active: 'Active', closed: 'Closed', cancelled: 'Cancelled' };

export async function getSearchIndex(): Promise<SearchDoc[]> {
  const org = await getContractor();
  const asOf = await getAsOf();

  const companyFields = (c: typeof s.companies.$inferSelect) => [c.name, c.ticker, `${c.exchange}:${c.ticker}`, c.exchange, c.primaryCommodity, c.country, c.region];

  // Positions: companies where the ledger nets to shares held.
  const held = await db
    .select({ company: s.companies, shares: dsql<string>`sum(${s.ledgerEntries.shares})` })
    .from(s.ledgerEntries)
    .innerJoin(s.companies, eq(s.ledgerEntries.companyId, s.companies.id))
    .where(and(eq(s.ledgerEntries.orgId, org.id), lte(s.ledgerEntries.entryDate, asOf)))
    .groupBy(s.companies.id)
    .having(dsql`sum(${s.ledgerEntries.shares}) > 0`);

  const positions: SearchDoc[] = held.map(({ company: c, shares }) => ({
    id: `position:${c.id}`,
    type: 'position',
    title: c.name,
    subtitle: `${int(Number(shares))} shares · ${c.primaryCommodity} · ${c.region}`,
    ticker: `${c.exchange}:${c.ticker}`,
    keywords: [...companyFields(c), 'position', 'holding', 'shares'],
    href: `/companies/${c.id}?tab=position`,
  }));

  // Deals: every agreement, with its stage and invoice numbers.
  const agreements = await db
    .select({ agreement: s.agreements, company: s.companies, versionNo: s.agreementVersions.versionNo })
    .from(s.agreements)
    .innerJoin(s.companies, eq(s.agreements.companyId, s.companies.id))
    .leftJoin(s.agreementVersions, eq(s.agreements.currentVersionId, s.agreementVersions.id))
    .where(eq(s.agreements.contractorOrgId, org.id));
  const invoices = agreements.length
    ? await db
        .select({ agreementId: s.invoices.agreementId, invoiceNo: s.invoices.invoiceNo })
        .from(s.invoices)
        .where(inArray(s.invoices.agreementId, agreements.map((a) => a.agreement.id)))
    : [];

  const deals: SearchDoc[] = agreements.map(({ agreement: a, company: c, versionNo }) => {
    const nos = invoices.filter((i) => i.agreementId === a.id).map((i) => i.invoiceNo);
    return {
      id: `deal:${a.id}`,
      type: 'deal',
      title: a.title,
      subtitle: `${c.name} · ${STAGE[a.status]}${versionNo ? ` · v${versionNo}` : ''}${nos.length ? ` · ${nos.length} invoice${nos.length > 1 ? 's' : ''}` : ''}`,
      ticker: `${c.exchange}:${c.ticker}`,
      keywords: [...companyFields(c), STAGE[a.status], 'deal', 'agreement', ...nos],
      href: `/companies/${c.id}?tab=deals#deal-${a.id}`,
    };
  });

  // Companies: every listed company on file (the filings feed), with the contractor's relationship to it.
  const [allCompanies, requested] = await Promise.all([
    db.select().from(s.companies),
    db
      .select({ companyId: s.programs.companyId })
      .from(s.programRecipients)
      .innerJoin(s.programs, eq(s.programRecipients.programId, s.programs.id))
      .where(and(eq(s.programRecipients.contractorOrgId, org.id), inArray(s.programRecipients.status, ['sent', 'viewed']))),
  ]);
  const heldIds = new Set(held.map((h) => h.company.id));
  const requestIds = new Set(requested.map((r) => r.companyId));
  const companies: SearchDoc[] = allCompanies
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => {
      const dealCount = agreements.filter((a) => a.company.id === c.id).length;
      const ties = [
        heldIds.has(c.id) ? 'Position held' : null,
        dealCount ? `${dealCount} deal${dealCount > 1 ? 's' : ''}` : null,
        requestIds.has(c.id) ? 'Request open' : null,
      ].filter(Boolean);
      return {
        id: `company:${c.id}`,
        type: 'company',
        title: c.name,
        subtitle: [c.primaryCommodity, `${c.region}, ${c.country}`, ...ties].join(' · '),
        ticker: `${c.exchange}:${c.ticker}`,
        keywords: [...companyFields(c), 'company', ...(requestIds.has(c.id) ? ['request'] : [])],
        href: `/companies/${c.id}`,
      };
    });

  return [...companies, ...positions, ...deals];
}
