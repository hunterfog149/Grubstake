/** #31 Matching spreadsheet rows to listed companies. */

export type Exchange = 'ASX' | 'TSXV' | 'CSE';

const SUFFIX: Record<string, Exchange> = { AX: 'ASX', ASX: 'ASX', V: 'TSXV', VN: 'TSXV', CN: 'CSE' };

/** Normalizes "ARG.V", "TSXV:ARG", "asx:crl" or "CRL" to { exchange?, code, wasCanonical }. */
export function normalizeTicker(raw: string): { exchange: Exchange | null; code: string; wasCanonical: boolean } {
  const t = raw.trim().toUpperCase();
  const prefixed = t.match(/^(ASX|TSXV|CSE)\s*:\s*([A-Z0-9]+)$/);
  if (prefixed) return { exchange: prefixed[1] as Exchange, code: prefixed[2], wasCanonical: true };
  const suffixed = t.match(/^([A-Z0-9]+)\.([A-Z]+)$/);
  if (suffixed && SUFFIX[suffixed[2]]) return { exchange: SUFFIX[suffixed[2]], code: suffixed[1], wasCanonical: false };
  return { exchange: null, code: t, wasCanonical: true };
}

const ABBREVIATIONS: Record<string, string> = { cu: 'copper', au: 'gold', li: 'lithium', ni: 'nickel', ag: 'silver', zn: 'zinc', ree: 'rare earths' };

function words(name: string): string[] {
  const raw = name.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const w of raw) {
    if (ABBREVIATIONS[w]) out.push(...ABBREVIATIONS[w].split(' '));
    else out.push(w);
  }
  return out;
}

/** Similarity 0-1: share of the company's name words found in the file's name (abbreviations and initials expanded). */
export function nameSimilarity(fileName: string, companyName: string): number {
  const fileWords = words(fileName);
  const coWords = words(companyName).filter((w) => !['ltd', 'limited', 'corp', 'inc', 'plc'].includes(w));
  if (coWords.length === 0) return 0;
  let hits = 0;
  let i = 0;
  while (i < coWords.length) {
    if (fileWords.includes(coWords[i])) {
      hits += 1;
      i += 1;
      continue;
    }
    // Initials: "CG" in the file covers "Copper Gold" in the company name.
    const initials = fileWords.find((w) => w.length > 1 && coWords.slice(i, i + w.length).map((c) => c[0]).join('') === w);
    if (initials) {
      hits += initials.length;
      i += initials.length;
      continue;
    }
    i += 1;
  }
  return hits / coWords.length;
}

export interface CompanyRef {
  id: string;
  name: string;
  ticker: string;
  exchange: Exchange;
}

export interface ImportRowInput {
  name: string;
  ticker: string;
  shares: number | null;
  cost: number | null;
  holdUntil: string | null;
  holdFree?: boolean; // the file says the shares are already free to sell
}

export type RowStatus = 'matched' | 'needs_confirm' | 'missing_field' | 'no_match';

/** Classifies one row: missing fields block it; a non-canonical ticker or a weak name match needs confirming. */
export function classifyRow(row: ImportRowInput, companies: CompanyRef[], threshold = 0.8): { status: RowStatus; company: CompanyRef | null; similarity: number } {
  const t = normalizeTicker(row.ticker);
  const candidates = companies.filter((c) => c.ticker === t.code && (t.exchange === null || c.exchange === t.exchange));
  const company = candidates.length === 1 ? candidates[0] : null;
  if (!company) return { status: 'no_match', company: null, similarity: 0 };
  const similarity = nameSimilarity(row.name, company.name);
  if (row.shares === null || row.cost === null || (!row.holdUntil && !row.holdFree)) return { status: 'missing_field', company, similarity };
  if (!t.wasCanonical || similarity < threshold) return { status: 'needs_confirm', company, similarity };
  return { status: 'matched', company, similarity };
}
