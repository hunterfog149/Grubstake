/**
 * Grubstake schema. Mirrors the "Data model" table in docs/SPEC.md.
 *
 * Conventions (from the spec):
 * - Every table has id (uuid) and created_at.
 * - Shares are bigint, prices numeric(12,6), money numeric(18,2) in the
 *   organization's reporting currency (A$ for the MVP).
 * - ledger_entries is append-only: positions are a view over it, never typed in.
 * - Tenant tables carry org_id; row-level security by org is applied in a
 *   later migration once auth is wired (see README, Next).
 */
import {
  pgTable,
  uuid,
  text,
  timestamp,
  date,
  integer,
  bigint,
  numeric,
  jsonb,
  pgEnum,
  boolean,
  uniqueIndex,
  index,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const money = (name: string) => numeric(name, { precision: 18, scale: 2 });
const price = (name: string) => numeric(name, { precision: 12, scale: 6 });
const pct = (name: string) => numeric(name, { precision: 6, scale: 3 });
const shares = (name: string) => bigint(name, { mode: 'number' });

export const orgType = pgEnum('org_type', ['contractor', 'junior']);
export const exchangeCode = pgEnum('exchange_code', ['ASX', 'TSXV', 'CSE']);
export const recipientStatus = pgEnum('recipient_status', ['sent', 'viewed', 'declined', 'responded']);
export const programStatus = pgEnum('program_status', ['draft', 'open', 'closed']);
export const agreementStatus = pgEnum('agreement_status', ['negotiating', 'signed', 'active', 'closed', 'cancelled']);
export const stepStatus = pgEnum('step_status', ['pending', 'done']);
export const matchStatus = pgEnum('match_status', ['matched', 'mismatch']);
export const importStatus = pgEnum('import_status', ['uploaded', 'reviewing', 'imported']);
export const importRowStatus = pgEnum('import_row_status', ['matched', 'needs_confirm', 'missing_field', 'no_match', 'confirmed', 'imported']);
export const ledgerEntryType = pgEnum('ledger_entry_type', ['imported', 'issued', 'sold', 'correction']);
export const alertType = pgEnum('alert_type', ['limit', 'hold', 'price', 'news', 'issuance_due']);
// Term sheet fields (docs: Term Sheet Fields draft). A placement-price basis can be added later.
export const pricingBasis = pgEnum('pricing_basis', ['vwap', 'close', 'fixed']);
export const pricingAnchor = pgEnum('pricing_anchor', ['invoice_date', 'approval_date']);
export const fxBasis = pgEnum('fx_basis', ['anchor_date', 'fixed']);
// Hold type is recorded, not enforced: every hold uses hold_months until statutory periods are confirmed by counsel.
export const holdType = pgEnum('hold_type', ['statutory', 'voluntary_escrow', 'none']);
export const issueFailure = pgEnum('issue_failure', ['pay_cash', 'defer', 'terminate']);
export const milestoneStatus = pgEnum('milestone_status', ['pending', 'met', 'waived']);

// ---------- Tenants and people ----------

export const companies = pgTable(
  'companies',
  {
    id: id(),
    createdAt: createdAt(),
    name: text('name').notNull(),
    ticker: text('ticker').notNull(),
    exchange: exchangeCode('exchange').notNull(),
    country: text('country').notNull(),
    region: text('region').notNull(),
    primaryCommodity: text('primary_commodity').notNull(),
    currency: text('currency').notNull(),
    sharesOutstanding: shares('shares_outstanding'),
  },
  (t) => [uniqueIndex('companies_exchange_ticker').on(t.exchange, t.ticker)],
);

export const organizations = pgTable('organizations', {
  id: id(),
  createdAt: createdAt(),
  type: orgType('type').notNull(),
  name: text('name').notNull(),
  companyId: uuid('company_id').references(() => companies.id),
  reportingCurrency: text('reporting_currency').notNull().default('AUD'),
});

export const users = pgTable('users', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull().default('member'),
});

// ---------- Outside data: market data and filings feeds ----------

export const prices = pgTable(
  'prices',
  {
    id: id(),
    createdAt: createdAt(),
    companyId: uuid('company_id').notNull().references(() => companies.id),
    tradeDate: date('trade_date').notNull(),
    close: price('close').notNull(),
    volume: shares('volume').notNull(),
    vwap: price('vwap'),
  },
  (t) => [uniqueIndex('prices_company_date').on(t.companyId, t.tradeDate)],
);

export const fxRates = pgTable(
  'fx_rates',
  {
    id: id(),
    createdAt: createdAt(),
    rateDate: date('rate_date').notNull(),
    fromCcy: text('from_ccy').notNull(),
    toCcy: text('to_ccy').notNull(),
    rate: numeric('rate', { precision: 14, scale: 8 }).notNull(),
  },
  (t) => [uniqueIndex('fx_rates_pair_date').on(t.fromCcy, t.toCcy, t.rateDate)],
);

export const companyFinancials = pgTable('company_financials', {
  id: id(),
  createdAt: createdAt(),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  periodEnd: date('period_end').notNull(),
  cash: money('cash').notNull(),
  quarterlySpend: money('quarterly_spend').notNull(),
  filedOn: date('filed_on').notNull(),
  sourceUrl: text('source_url'),
});

export const financings = pgTable('financings', {
  id: id(),
  createdAt: createdAt(),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  announcedOn: date('announced_on').notNull(),
  amount: money('amount').notNull(),
  currency: text('currency').notNull(),
  price: price('price'),
  sourceUrl: text('source_url'),
});

export const newsItems = pgTable('news_items', {
  id: id(),
  createdAt: createdAt(),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
  kind: text('kind').notNull(),
  headline: text('headline').notNull(),
  sourceUrl: text('source_url'),
});

// ---------- Contractor settings ----------

export const criteria = pgTable('criteria', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().unique().references(() => organizations.id),
  commodities: text('commodities').array().notNull(),
  regions: text('regions').array().notNull(),
  exchanges: text('exchanges').array().notNull(),
  ticketMin: money('ticket_min').notNull(),
  ticketMax: money('ticket_max').notNull(),
  maxSharePct: pct('max_share_pct').notNull(),
  minRunwayMonths: numeric('min_runway_months', { precision: 5, scale: 1 }).notNull(),
});

export const exposureLimits = pgTable('exposure_limits', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().unique().references(() => organizations.id),
  perCompanyPct: pct('per_company_pct'),
  perCommodityPct: pct('per_commodity_pct'),
  perCountryPct: pct('per_country_pct'),
  maxDaysToSell: integer('max_days_to_sell'),
  volumeParticipationPct: pct('volume_participation_pct').notNull().default('10'),
});

// ---------- Requests and screening ----------

export const programs = pgTable('programs', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  project: text('project').notNull(),
  drillType: text('drill_type').notNull(),
  metres: integer('metres').notNull(),
  budget: money('budget').notNull(),
  sharePctRequested: pct('share_pct_requested').notNull(),
  earliestStart: date('earliest_start'),
  expectedMonths: integer('expected_months'),
  status: programStatus('status').notNull().default('open'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
});

export const programRecipients = pgTable(
  'program_recipients',
  {
    id: id(),
    createdAt: createdAt(),
    programId: uuid('program_id').notNull().references(() => programs.id),
    contractorOrgId: uuid('contractor_org_id').notNull().references(() => organizations.id),
    matchedAt: timestamp('matched_at', { withTimezone: true }).notNull(),
    status: recipientStatus('status').notNull().default('sent'),
    revealedAt: timestamp('revealed_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('program_recipients_unique').on(t.programId, t.contractorOrgId)],
);

export const screenings = pgTable('screenings', {
  id: id(),
  createdAt: createdAt(),
  programId: uuid('program_id').notNull().references(() => programs.id),
  contractorOrgId: uuid('contractor_org_id').notNull().references(() => organizations.id),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull(),
  inputs: jsonb('inputs').notNull(),
  flags: jsonb('flags').notNull(),
});

// ---------- Deals ----------

export const agreements = pgTable('agreements', {
  id: id(),
  createdAt: createdAt(),
  programId: uuid('program_id').references(() => programs.id),
  contractorOrgId: uuid('contractor_org_id').notNull().references(() => organizations.id),
  juniorOrgId: uuid('junior_org_id').notNull().references(() => organizations.id),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  title: text('title').notNull(),
  status: agreementStatus('status').notNull().default('negotiating'),
  currentVersionId: uuid('current_version_id').references((): AnyPgColumn => agreementVersions.id),
  signedOn: date('signed_on'),
});

export const agreementVersions = pgTable(
  'agreement_versions',
  {
    id: id(),
    createdAt: createdAt(),
    agreementId: uuid('agreement_id').notNull().references(() => agreements.id),
    versionNo: integer('version_no').notNull(),
    authorOrgId: uuid('author_org_id').notNull().references(() => organizations.id),
    metres: integer('metres').notNull(),
    budget: money('budget').notNull(),
    sharePct: pct('share_pct').notNull(),
    shareCapAmount: money('share_cap_amount'),
    vwapDays: integer('vwap_days').notNull().default(5),
    discountPct: pct('discount_pct').notNull().default('0'),
    floorPrice: price('floor_price'),
    issueWithinBdays: integer('issue_within_bdays').notNull(),
    holdMonths: integer('hold_months').notNull(),
    invoicingBasis: text('invoicing_basis').notNull().default('monthly_by_metres'),
    // Pricing (#2): basis, the date the window ends before, and the price for fixed-price deals.
    pricingBasis: pricingBasis('pricing_basis').notNull().default('vwap'),
    pricingAnchor: pricingAnchor('pricing_anchor').notNull().default('approval_date'),
    fixedPrice: price('fixed_price'),
    // Currency (#1-3): what the work is billed in, and the rate that converts it to the share's currency.
    invoiceCurrency: text('invoice_currency').notNull().default('AUD'),
    fxBasis: fxBasis('fx_basis').notNull().default('anchor_date'),
    fxFixedRate: numeric('fx_fixed_rate', { precision: 14, scale: 8 }),
    // Scope and payment (#1): invoice items always paid in cash, and when cash is due.
    cashOnlyItems: text('cash_only_items').array().notNull().default([]),
    cashPaymentDays: integer('cash_payment_days').notNull().default(30),
    lateInterestPct: pct('late_interest_pct'),
    // Limits (#1, #3): caps in shares and as a % of shares on issue, besides share_cap_amount. The lowest applies.
    shareCapShares: shares('share_cap_shares'),
    shareCapPctIssued: pct('share_cap_pct_issued'),
    // Invoice approval (#2, #4): deadline, and whether an invoice counts as approved when it passes.
    approvalWithinBdays: integer('approval_within_bdays'),
    deemedApproval: boolean('deemed_approval').notNull().default(false),
    // Issuance (#5): the kind of hold (hold_months sets its length) and who receives the shares.
    holdType: holdType('hold_type').notNull().default('voluntary_escrow'),
    shareRecipient: text('share_recipient'),
    // Conditions and fallback.
    requiresShareholderApproval: boolean('requires_shareholder_approval').notNull().default(false),
    requiresExchangeAcceptance: boolean('requires_exchange_acceptance').notNull().default(false),
    issueFailure: issueFailure('issue_failure').notNull().default('pay_cash'),
    issueFailureCashBdays: integer('issue_failure_cash_bdays'),
    // Schedule.
    startDate: date('start_date'),
    expectedMonths: integer('expected_months'),
    minMetres: integer('min_metres'),
    contractorApprovedAt: timestamp('contractor_approved_at', { withTimezone: true }),
    juniorApprovedAt: timestamp('junior_approved_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('agreement_versions_no').on(t.agreementId, t.versionNo)],
);

export const agreementEvents = pgTable('agreement_events', {
  id: id(),
  createdAt: createdAt(),
  agreementId: uuid('agreement_id').notNull().references(() => agreements.id),
  at: timestamp('at', { withTimezone: true }).notNull(),
  actorOrgId: uuid('actor_org_id').references(() => organizations.id),
  event: text('event').notNull(),
  detail: jsonb('detail'),
});

export const documents = pgTable('documents', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  kind: text('kind').notNull(),
  filename: text('filename').notNull(),
  storageKey: text('storage_key').notNull(),
  uploadedBy: uuid('uploaded_by').references(() => users.id),
  relatedType: text('related_type'),
  relatedId: uuid('related_id'),
});

export const approvalSteps = pgTable('approval_steps', {
  id: id(),
  createdAt: createdAt(),
  agreementId: uuid('agreement_id').notNull().references(() => agreements.id),
  exchange: exchangeCode('exchange').notNull(),
  stepNo: integer('step_no').notNull(),
  title: text('title').notNull(),
  status: stepStatus('status').notNull().default('pending'),
  completedOn: date('completed_on'),
  expectedBy: date('expected_by'),
  documentId: uuid('document_id').references(() => documents.id),
});

export const invoices = pgTable(
  'invoices',
  {
    id: id(),
    createdAt: createdAt(),
    agreementId: uuid('agreement_id').notNull().references(() => agreements.id),
    invoiceNo: text('invoice_no').notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    metres: integer('metres').notNull(),
    totalAmount: money('total_amount').notNull(),
    approvedOn: date('approved_on'),
    // Computed and frozen at approval (spec Calculations #1-4).
    vwap: price('vwap'),
    pricePerShare: price('price_per_share'),
    shareAmount: money('share_amount'),
    cashAmount: money('cash_amount'),
    sharesOwed: shares('shares_owed'),
    issueDueBy: date('issue_due_by'),
    // Also frozen at approval: which version's terms priced it, the amount the share % applied to
    // (total less cash-only items; null = the whole total), the FX rate used, and whether approval was deemed.
    termsVersionId: uuid('terms_version_id').references(() => agreementVersions.id),
    shareEligibleAmount: money('share_eligible_amount'),
    fxRate: numeric('fx_rate', { precision: 14, scale: 8 }),
    deemedApproved: boolean('deemed_approved').notNull().default(false),
  },
  (t) => [uniqueIndex('invoices_agreement_no').on(t.agreementId, t.invoiceNo)],
);

export const issuances = pgTable('issuances', {
  id: id(),
  createdAt: createdAt(),
  invoiceId: uuid('invoice_id').notNull().references(() => invoices.id),
  shares: shares('shares').notNull(),
  issueDate: date('issue_date').notNull(),
  holdUntil: date('hold_until').notNull(),
  registryDocumentId: uuid('registry_document_id').references(() => documents.id),
  matchStatus: matchStatus('match_status').notNull(),
});

// Milestones as agreed in one version (tracking only: dates and status, no share or cash release).
export const milestones = pgTable(
  'milestones',
  {
    id: id(),
    createdAt: createdAt(),
    agreementVersionId: uuid('agreement_version_id').notNull().references(() => agreementVersions.id),
    seq: integer('seq').notNull(),
    title: text('title').notNull(),
    dueBy: date('due_by'),
    metresTarget: integer('metres_target'),
  },
  (t) => [uniqueIndex('milestones_version_seq').on(t.agreementVersionId, t.seq)],
);

// Whether each milestone was met, once per agreement across versions (matched on seq).
export const milestoneProgress = pgTable(
  'milestone_progress',
  {
    id: id(),
    createdAt: createdAt(),
    agreementId: uuid('agreement_id').notNull().references(() => agreements.id),
    seq: integer('seq').notNull(),
    status: milestoneStatus('status').notNull().default('pending'),
    metOn: date('met_on'),
    documentId: uuid('document_id').references(() => documents.id),
  },
  (t) => [uniqueIndex('milestone_progress_agreement_seq').on(t.agreementId, t.seq)],
);

// ---------- Imports, sales and the ledger ----------

export const imports = pgTable('imports', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  filename: text('filename').notNull(),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull(),
  status: importStatus('status').notNull().default('uploaded'),
});

export const importRows = pgTable('import_rows', {
  id: id(),
  createdAt: createdAt(),
  importId: uuid('import_id').notNull().references(() => imports.id),
  rowNo: integer('row_no').notNull(),
  raw: jsonb('raw').notNull(),
  companyId: uuid('company_id').references(() => companies.id),
  shares: shares('shares'),
  costAmount: money('cost_amount'),
  acquiredOn: date('acquired_on'),
  holdUntil: date('hold_until'),
  matchStatus: importRowStatus('match_status').notNull(),
});

export const sales = pgTable('sales', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  tradeDate: date('trade_date').notNull(),
  shares: shares('shares').notNull(),
  price: price('price').notNull(),
  fees: money('fees').notNull().default('0'),
  brokerNoteDocumentId: uuid('broker_note_document_id').references(() => documents.id),
});

export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: id(),
    createdAt: createdAt(),
    orgId: uuid('org_id').notNull().references(() => organizations.id),
    companyId: uuid('company_id').notNull().references(() => companies.id),
    entryType: ledgerEntryType('entry_type').notNull(),
    entryDate: date('entry_date').notNull(),
    shares: shares('shares').notNull(), // signed: negative for sales
    price: price('price'),
    costAmount: money('cost_amount'), // lot cost for imported/issued entries
    holdUntil: date('hold_until'),
    sourceType: text('source_type').notNull(), // import_row | issuance | sale | correction
    sourceId: uuid('source_id'),
    reason: text('reason'),
    correctsId: uuid('corrects_id').references((): AnyPgColumn => ledgerEntries.id),
  },
  (t) => [index('ledger_entries_org_company').on(t.orgId, t.companyId, t.entryDate)],
);

export const alerts = pgTable('alerts', {
  id: id(),
  createdAt: createdAt(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  type: alertType('type').notNull(),
  companyId: uuid('company_id').references(() => companies.id),
  payload: jsonb('payload').notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
});
