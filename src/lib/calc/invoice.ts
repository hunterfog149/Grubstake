/** Invoice and issuance calculations: spec Calculations #1-6, #27, #28. Computed once and frozen at approval. */
import { addMonths, addTradingDays, Dec, dec, dsum, round2, round6, sum, type ISODate } from './util';

export interface Terms {
  sharePct: number; // 0-100
  shareCapAmount: number | null;
  vwapDays: number;
  discountPct: number; // 0-100
  floorPrice: number | null;
  issueWithinBdays: number;
  holdMonths: number;
}

/** #1 Share part of an invoice, capped so the agreement's total share part stays within share_cap_amount. */
export function splitInvoice(totalAmount: number, terms: Pick<Terms, 'sharePct' | 'shareCapAmount'>, priorShareAmounts: number[] = []) {
  let shareAmount = dec(totalAmount).times(terms.sharePct).div(100).toDecimalPlaces(2);
  if (terms.shareCapAmount !== null) {
    const room = Dec.max(0, dec(terms.shareCapAmount).minus(dsum(priorShareAmounts)));
    shareAmount = Dec.min(shareAmount, room.toDecimalPlaces(2));
  }
  return { shareAmount: shareAmount.toNumber(), cashAmount: round2(dec(totalAmount).minus(shareAmount)) };
}

export interface DailyPrice {
  tradeDate: ISODate;
  close: number;
  volume: number;
  vwap?: number | null; // the vendor's daily VWAP; falls back to close
}

/** #2 VWAP over the n trading days before a date: Σ(daily vwap × volume) ÷ Σ volume. */
export function vwapBefore(prices: DailyPrice[], before: ISODate, days: number): number | null {
  const window = prices
    .filter((p) => p.tradeDate < before)
    .sort((a, b) => (a.tradeDate < b.tradeDate ? 1 : -1))
    .slice(0, days);
  const vol = sum(window.map((p) => p.volume));
  if (window.length === 0 || vol === 0) return null;
  return round6(dsum(window.map((p) => dec(p.vwap ?? p.close).times(p.volume))).div(vol));
}

/** #2 Issue price after the discount; null when it falls below the floor (the share part is then paid in cash). */
export function issuePrice(vwap: number, terms: Pick<Terms, 'discountPct' | 'floorPrice'>): number | null {
  const p = dec(vwap).times(dec(1).minus(dec(terms.discountPct).div(100))).toDecimalPlaces(6);
  if (terms.floorPrice !== null && p.lessThan(terms.floorPrice)) return null;
  return p.toNumber();
}

/** #3 Whole shares owed, floor(share amount ÷ price) computed exactly; the remainder of the share part is paid in cash. */
export function sharesOwed(shareAmount: number, pricePerShare: number) {
  const shares = dec(shareAmount).div(pricePerShare).floor();
  const remainderCash = round2(dec(shareAmount).minus(shares.times(pricePerShare)));
  return { shares: shares.toNumber(), remainderCash };
}

/** #4 Issue due date: approval date plus N business days. */
export function issueDueBy(approvedOn: ISODate, issueWithinBdays: number): ISODate {
  return addTradingDays(approvedOn, issueWithinBdays);
}

/** #5 Hold end per lot. */
export function holdUntil(issueDate: ISODate, holdMonths: number): ISODate {
  return addMonths(issueDate, holdMonths);
}

/** #6 Issuance check. */
export function issuanceMatch(issued: number, owed: number): 'matched' | 'mismatch' {
  return issued === owed ? 'matched' : 'mismatch';
}

/** #1-#4 together, as frozen on the invoice row when the junior approves it. */
export function computeInvoice(args: {
  totalAmount: number;
  approvedOn: ISODate;
  terms: Terms;
  prices: DailyPrice[];
  priorShareAmounts?: number[];
}) {
  const { totalAmount, approvedOn, terms, prices } = args;
  const vwap = vwapBefore(prices, approvedOn, terms.vwapDays);
  let { shareAmount, cashAmount } = splitInvoice(totalAmount, terms, args.priorShareAmounts);
  const price = vwap === null ? null : issuePrice(vwap, terms);
  let owed = 0;
  if (price === null) {
    cashAmount = round2(dec(cashAmount).plus(shareAmount));
    shareAmount = 0;
  } else {
    const r = sharesOwed(shareAmount, price);
    owed = r.shares;
    shareAmount = round2(dec(shareAmount).minus(r.remainderCash));
    cashAmount = round2(dec(cashAmount).plus(r.remainderCash));
  }
  return {
    vwap,
    pricePerShare: price,
    shareAmount,
    cashAmount,
    sharesOwed: owed,
    issueDueBy: issueDueBy(approvedOn, terms.issueWithinBdays),
  };
}

/** #27 Share cap used and metres drilled. */
export function capUsed(shareAmounts: number[], shareCapAmount: number | null, metres: number[]) {
  const used = round2(dsum(shareAmounts));
  return {
    used,
    pct: shareCapAmount ? dec(used).div(shareCapAmount).toNumber() : null,
    metres: sum(metres),
  };
}

/** #28 Estimated shares for a planned invoice, rounded to the nearest 100,000 for display. An estimate, so plain numbers. */
export function estimatedShares(plannedShareAmount: number, latestClose: number, discountPct: number) {
  const exact = plannedShareAmount / (latestClose * (1 - discountPct / 100));
  return { exact, display: Math.round(exact / 100_000) * 100_000 };
}
