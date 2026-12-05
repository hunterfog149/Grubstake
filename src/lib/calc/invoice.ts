/** Invoice and issuance calculations: spec Calculations #1-6, #27, #28. Computed once and frozen at approval. */
import { addMonths, addTradingDays, Dec, dec, dsum, round2, round6, sum, type ISODate } from './util';

export type PricingBasis = 'vwap' | 'close' | 'fixed';
export type PricingAnchor = 'invoice_date' | 'approval_date';
export type HoldType = 'statutory' | 'voluntary_escrow' | 'none';
export type IssueFailure = 'pay_cash' | 'defer' | 'terminate';

/**
 * Agreed terms. The optional fields came with the fuller term sheet; left out, each one behaves as the
 * original MVP did: VWAP before approval, no share-count caps, no deemed approval, a hold of hold_months.
 */
export interface Terms {
  sharePct: number; // 0-100
  shareCapAmount: number | null;
  vwapDays: number;
  discountPct: number; // 0-100
  floorPrice: number | null;
  issueWithinBdays: number;
  holdMonths: number;
  pricingBasis?: PricingBasis;
  pricingAnchor?: PricingAnchor;
  fixedPrice?: number | null;
  shareCapShares?: number | null;
  shareCapPctIssued?: number | null; // % of shares on issue
  approvalWithinBdays?: number | null;
  deemedApproval?: boolean;
  holdType?: HoldType;
  issueFailure?: IssueFailure;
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

/** #2 The last close before a date (pricing basis "close"). */
export function closeBefore(prices: DailyPrice[], before: ISODate): number | null {
  const last = prices.filter((p) => p.tradeDate < before).sort((a, b) => (a.tradeDate < b.tradeDate ? 1 : -1))[0];
  return last ? round6(last.close) : null;
}

/** #2 Issue price after the discount; null when it falls below the floor (the share part is then paid in cash). */
export function issuePrice(vwap: number, terms: Pick<Terms, 'discountPct' | 'floorPrice'>): number | null {
  const p = dec(vwap).times(dec(1).minus(dec(terms.discountPct).div(100))).toDecimalPlaces(6);
  if (terms.floorPrice !== null && p.lessThan(terms.floorPrice)) return null;
  return p.toNumber();
}

/**
 * #2 Reference price and issue price for an anchor date. VWAP and close take the discount and floor;
 * a fixed price is the price agreed, with no discount or floor.
 */
export function priceFor(prices: DailyPrice[], anchor: ISODate, terms: Terms): { reference: number | null; price: number | null } {
  const basis = terms.pricingBasis ?? 'vwap';
  if (basis === 'fixed') return { reference: null, price: terms.fixedPrice ?? null };
  const reference = basis === 'close' ? closeBefore(prices, anchor) : vwapBefore(prices, anchor, terms.vwapDays);
  return { reference, price: reference === null ? null : issuePrice(reference, terms) };
}

/**
 * #2, #4 The approval date an invoice is priced and timed from. With deemed approval on, an invoice the
 * junior has not approved counts as approved once approval_within_bdays business days pass after the invoice date.
 */
export function effectiveApproval(invoiceDate: ISODate, approvedOn: ISODate | null, terms: Pick<Terms, 'approvalWithinBdays' | 'deemedApproval'>, asOf: ISODate): { date: ISODate; deemed: boolean } | null {
  if (approvedOn) return { date: approvedOn, deemed: false };
  if (!terms.deemedApproval || terms.approvalWithinBdays == null) return null;
  const deadline = addTradingDays(invoiceDate, terms.approvalWithinBdays);
  return deadline <= asOf ? { date: deadline, deemed: true } : null;
}

/** #3 Whole shares owed, floor(share amount ÷ price) computed exactly; the remainder of the share part is paid in cash. */
export function sharesOwed(shareAmount: number, pricePerShare: number) {
  const shares = dec(shareAmount).div(pricePerShare).floor();
  const remainderCash = round2(dec(shareAmount).minus(shares.times(pricePerShare)));
  return { shares: shares.toNumber(), remainderCash };
}

/** #3 Shares the share-count caps still allow: the lower of share_cap_shares and the % of shares on issue, less shares already owed. */
export function shareRoom(terms: Pick<Terms, 'shareCapShares' | 'shareCapPctIssued'>, priorShares: number, sharesOnIssue: number | null): number | null {
  const caps: number[] = [];
  if (terms.shareCapShares != null) caps.push(terms.shareCapShares);
  if (terms.shareCapPctIssued != null && sharesOnIssue != null) caps.push(dec(sharesOnIssue).times(terms.shareCapPctIssued).div(100).floor().toNumber());
  if (caps.length === 0) return null;
  return Math.max(0, Math.min(...caps) - priorShares);
}

/** #4 Issue due date: approval date plus N business days. */
export function issueDueBy(approvedOn: ISODate, issueWithinBdays: number): ISODate {
  return addTradingDays(approvedOn, issueWithinBdays);
}

/** #5 Hold end per lot. */
export function holdUntil(issueDate: ISODate, holdMonths: number): ISODate {
  return addMonths(issueDate, holdMonths);
}

/**
 * #5 Hold end by hold type. "none" frees the shares from the day after issue. Statutory and escrow holds both
 * run hold_months: statutory periods are not applied automatically until counsel confirms them per exchange.
 */
export function holdEnd(issueDate: ISODate, terms: Pick<Terms, 'holdType' | 'holdMonths'>): ISODate {
  return terms.holdType === 'none' ? issueDate : addMonths(issueDate, terms.holdMonths);
}

/** #6 Issuance check. */
export function issuanceMatch(issued: number, owed: number): 'matched' | 'mismatch' {
  return issued === owed ? 'matched' : 'mismatch';
}

/**
 * #1-#4 together, as frozen on the invoice row at approval.
 * - The share % applies to shareEligibleAmount (the total less cash-only items); everything else is cash.
 * - fxRate converts the invoice currency into the share's currency (1 when they match); the cash remainder
 *   converts back, so shareAmount and cashAmount stay in the invoice currency and still add up to the total.
 * - Share-count caps (shareRoom) can lower the shares owed; the part they cut moves to cash.
 * - issuanceBlocked: shares cannot be issued (suspension, capacity used up). issue_failure "defer" keeps them
 *   owed; "pay_cash" and "terminate" move the share part to cash.
 */
export function computeInvoice(args: {
  totalAmount: number;
  shareEligibleAmount?: number | null;
  invoiceDate?: ISODate;
  approvedOn: ISODate;
  terms: Terms;
  prices: DailyPrice[];
  priorShareAmounts?: number[];
  priorShares?: number;
  sharesOnIssue?: number | null;
  fxRate?: number;
  issuanceBlocked?: boolean;
}) {
  const { totalAmount, approvedOn, terms, prices } = args;
  const eligible = args.shareEligibleAmount ?? totalAmount;
  const fx = args.fxRate ?? 1;
  const anchor = terms.pricingAnchor === 'invoice_date' && args.invoiceDate ? args.invoiceDate : approvedOn;
  const { reference, price } = priceFor(prices, anchor, terms);

  let shareAmount = splitInvoice(eligible, terms, args.priorShareAmounts).shareAmount;
  let cashAmount = round2(dec(totalAmount).minus(shareAmount));
  const toCash = price === null || (args.issuanceBlocked && terms.issueFailure !== 'defer');

  let owed = 0;
  if (toCash) {
    cashAmount = round2(totalAmount);
    shareAmount = 0;
  } else {
    owed = dec(shareAmount).times(fx).div(price!).floor().toNumber();
    const room = shareRoom(terms, args.priorShares ?? 0, args.sharesOnIssue ?? null);
    if (room !== null) owed = Math.min(owed, room);
    // What the shares are worth in the invoice currency; the rest of the share part is paid in cash.
    const remainder = round2(dec(shareAmount).minus(dec(owed).times(price!).div(fx)));
    shareAmount = round2(dec(shareAmount).minus(remainder));
    cashAmount = round2(dec(cashAmount).plus(remainder));
  }

  return {
    vwap: reference,
    pricePerShare: toCash ? null : price,
    shareEligibleAmount: eligible,
    fxRate: fx,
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
