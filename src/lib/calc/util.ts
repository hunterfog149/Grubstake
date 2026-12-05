/** Date and number helpers shared by the calculations. Dates are ISO strings (YYYY-MM-DD), handled in UTC. */
import Decimal from 'decimal.js';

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

/**
 * Exact decimal arithmetic for money, prices and share counts.
 *
 * JavaScript numbers are binary floating point: 0.1 + 0.2 is 0.30000000000000004, and
 * Math.round(1.005 * 100) gives 100, not 101. So every calculation that books or issues
 * something (invoice splits, issue prices, shares owed, lot costs, gains, values, limits)
 * does its arithmetic in Dec and rounds once, at the precision the database stores:
 * money to cents (numeric 18,2), prices to 6 decimals (numeric 12,6), shares down to whole shares.
 *
 * Inputs and outputs stay plain numbers. That is lossless here: a Dec built from a number uses
 * the number's shortest decimal form, so 2- and 6-decimal values round-trip exactly (up to
 * about 15 significant digits, i.e. amounts below A$10 trillion).
 *
 * Rounding is half up, away from zero (commercial rounding): 0.005 → 0.01 and −0.005 → −0.01.
 */
export const Dec = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Dec = Decimal;
export type DecValue = number | string | Decimal;

export const dec = (x: DecValue): Decimal => new Dec(x);

/** Rounds to cents. */
export const round2 = (x: DecValue): number => dec(x).toDecimalPlaces(2).toNumber();

/** Rounds to the 6 decimals prices are stored with. */
export const round6 = (x: DecValue): number => dec(x).toDecimalPlaces(6).toNumber();

/** Exact sum of money or price amounts. */
export const dsum = (xs: DecValue[]): Decimal => xs.reduce<Decimal>((a, b) => a.plus(b), dec(0));

/** Sum of whole numbers (share counts, volumes); exact in floating point below 2^53. */
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
