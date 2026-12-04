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
] as const;

export type TermField = (typeof TERM_FIELDS)[number];
export type TermValues = Record<TermField, string | number | null>;

export function changedTerms(prev: TermValues, next: TermValues): TermField[] {
  return TERM_FIELDS.filter((f) => normalize(prev[f]) !== normalize(next[f]));
}

const normalize = (v: string | number | null) => (v === null || v === undefined ? null : Number.isNaN(Number(v)) ? String(v) : Number(v));
