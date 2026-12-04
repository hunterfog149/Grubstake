/** Date and number helpers shared by the calculations. Dates are ISO strings (YYYY-MM-DD), handled in UTC. */

export type ISODate = string;

const DAY_MS = 86_400_000;

export function toDate(d: ISODate): Date {
  return new Date(`${d}T00:00:00Z`);
}

export function toISO(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  return toISO(new Date(toDate(d).getTime() + n * DAY_MS));
}

/** Calendar months, clamped to the last day of the month (Jan 31 + 1 month = Feb 28). */
export function addMonths(d: ISODate, n: number): ISODate {
  const x = toDate(d);
  const day = x.getUTCDate();
  const target = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return toISO(target);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);
}

/**
 * Trading days are weekdays for the MVP. A holiday calendar per exchange
 * (ASX, TSXV) is an open item in the spec; plug it in here.
 */
export function isTradingDay(d: ISODate): boolean {
  const wd = toDate(d).getUTCDay();
  return wd !== 0 && wd !== 6;
}

export function addTradingDays(d: ISODate, n: number): ISODate {
  let cur = d;
  let left = n;
  while (left > 0) {
    cur = addDays(cur, 1);
    if (isTradingDay(cur)) left -= 1;
  }
  return cur;
}

/** The next n trading days strictly after d. */
export function nextTradingDays(d: ISODate, n: number): ISODate[] {
  const out: ISODate[] = [];
  let cur = d;
  while (out.length < n) {
    cur = addDays(cur, 1);
    if (isTradingDay(cur)) out.push(cur);
  }
  return out;
}

export const round2 = (x: number) => Math.round(x * 100) / 100;
export const round6 = (x: number) => Math.round(x * 1e6) / 1e6;
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
