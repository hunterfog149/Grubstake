/** #29 Term changes between agreement versions. */

export const TERM_FIELDS = [
  'metres',
  'budget',
  'sharePct',
  'shareCapAmount',
  'vwapDays',
  'discountPct',
  'floorPrice',
  'issueWithinBdays',
  'holdMonths',
  'invoicingBasis',
  // The fuller term sheet.
  'pricingBasis',
  'pricingAnchor',
  'fixedPrice',
  'invoiceCurrency',
  'fxBasis',
  'fxFixedRate',
  'cashOnlyItems',
  'cashPaymentDays',
  'lateInterestPct',
  'shareCapShares',
  'shareCapPctIssued',
  'approvalWithinBdays',
  'deemedApproval',
  'holdType',
  'shareRecipient',
  'requiresShareholderApproval',
  'requiresExchangeAcceptance',
  'issueFailure',
  'issueFailureCashBdays',
  'startDate',
  'expectedMonths',
  'minMetres',
] as const;

export type TermField = (typeof TERM_FIELDS)[number];
export type TermValue = string | number | boolean | string[] | null | undefined;
export type TermValues = Partial<Record<TermField, TermValue>>;

/** Fields whose value differs between two versions. A field missing from one side counts as empty. */
export function changedTerms(prev: TermValues, next: TermValues): TermField[] {
  return TERM_FIELDS.filter((f) => normalize(prev[f]) !== normalize(next[f]));
}

/** Compares numbers by value ("850000.00" = 850000), lists regardless of order, and empty lists as empty. */
function normalize(v: TermValue): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) return v.length ? [...v].sort().join('|') : null;
  if (typeof v === 'boolean') return v;
  return Number.isNaN(Number(v)) ? String(v) : Number(v);
}
