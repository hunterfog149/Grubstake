/** Display formatting. Values are A$ (the MVP's reporting currency). */

const intFmt = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 0 });

export const int = (n: number) => intFmt.format(Math.round(n));

/** Signed whole number with a true minus sign: +134,400 / −58,500. */
export const signed = (n: number) => `${n < 0 ? '−' : '+'}${int(Math.abs(n))}`;

/** Compact A$: A$2.83M, A$410K, A$200K. */
export function aud(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  // Round in whole units first so binary floats don't round 2.715 down to 2.71.
  if (abs >= 1_000_000) return `${sign}A$${(Math.round(abs / 10_000) / 100).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}A$${Math.round(abs / 1_000)}K`;
  return `${sign}A$${int(abs)}`;
}

export const audSigned = (n: number) => `${n < 0 ? '−' : '+'}${aud(Math.abs(n))}`;

export const price = (n: number | null) => (n === null ? '—' : n.toFixed(3));

/** 0.2701 → "27.0%" */
export const pct = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2026-12-21 → "Dec 21" */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${months[Number(m) - 1]} ${Number(d)}`;
}

/** 2026-12-21 → "Dec 21, 2026" (when the year matters, e.g. ledger dates and hold ends) */
export function mediumDate(iso: string): string {
  return `${shortDate(iso)}, ${iso.slice(0, 4)}`;
}

/** 2026-12-04 → "Friday 4 December 2026" */
export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
