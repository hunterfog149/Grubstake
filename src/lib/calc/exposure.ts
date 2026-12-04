/** Exposure and liquidity: spec Calculations #14-21 and #25. */
import { addDays, nextTradingDays, round2, sum, type ISODate } from './util';
import type { Lot } from './positions';

export type Dimension = 'company' | 'commodity' | 'country' | 'exchange';

export interface ExposureItem {
  companyId: string;
  companyName: string;
  commodity: string;
  country: string;
  exchange: string;
  value: number;
}

export interface Limits {
  perCompanyPct: number | null;
  perCommodityPct: number | null;
  perCountryPct: number | null;
  maxDaysToSell: number | null;
  volumeParticipationPct: number;
}

export type LimitStatus = 'over' | 'near' | 'ok' | 'none';

export interface GroupShare {
  key: string;
  value: number;
  share: number; // 0-1
  limitPct: number | null;
  status: LimitStatus;
}

const keyOf = (i: ExposureItem, d: Dimension) =>
  d === 'company' ? i.companyName : d === 'commodity' ? i.commodity : d === 'country' ? i.country : i.exchange;

export function limitFor(d: Dimension, limits: Limits): number | null {
  if (d === 'company') return limits.perCompanyPct;
  if (d === 'commodity') return limits.perCommodityPct;
  if (d === 'country') return limits.perCountryPct;
  return null;
}

/** #15 Over when share > limit; near when share ≥ 90% of the limit. */
export function limitStatus(sharePct: number, limitPct: number | null): LimitStatus {
  if (limitPct === null) return 'none';
  if (sharePct > limitPct) return 'over';
  if (sharePct >= limitPct * 0.9) return 'near';
  return 'ok';
}

/** #14 Share of book by group, largest first. */
export function shareOfBook(items: ExposureItem[], d: Dimension, limits: Limits): GroupShare[] {
  const book = sum(items.map((i) => i.value));
  const groups = new Map<string, number>();
  for (const i of items) groups.set(keyOf(i, d), (groups.get(keyOf(i, d)) ?? 0) + i.value);
  const limitPct = limitFor(d, limits);
  return [...groups.entries()]
    .map(([key, value]) => {
      const share = book ? value / book : 0;
      return { key, value: round2(value), share, limitPct, status: limitStatus(round1(share * 100), limitPct) };
    })
    .sort((a, b) => b.value - a.value);
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** #16 Mean daily volume over the last 30 trading days. */
export function averageDailyVolume(volumes: { tradeDate: ISODate; volume: number }[], asOf: ISODate, days = 30): number {
  const recent = volumes
    .filter((v) => v.tradeDate <= asOf)
    .sort((a, b) => (a.tradeDate < b.tradeDate ? 1 : -1))
    .slice(0, days);
  return recent.length ? sum(recent.map((v) => v.volume)) / recent.length : 0;
}

/** #17 Days to sell at a share of daily volume, rounded, minimum 1. */
export function daysToSell(shares: number, adv: number, participationPct: number): number | null {
  const perDay = (adv * participationPct) / 100;
  if (perDay <= 0) return null;
  return Math.max(1, Math.round(shares / perDay));
}

/**
 * #18 Shares sellable in the next 30 trading days for one company. A lot is free on trading days
 * strictly after its hold_until. Each day the company can absorb ADV × participation shares, shared
 * across its lots, so lots of the same company do not double count volume.
 */
export function sellableShares(lots: Lot[], adv: number, participationPct: number, asOf: ISODate, windowDays = 30): number {
  const perDay = (adv * participationPct) / 100;
  let sold = 0;
  const total = sum(lots.map((l) => l.shares));
  for (const day of nextTradingDays(asOf, windowDays)) {
    const free = sum(lots.filter((l) => !l.holdUntil || l.holdUntil < day).map((l) => l.shares));
    sold = Math.min(free, sold + perDay, total);
  }
  return Math.floor(sold);
}

export interface LiquidityInput {
  companyId: string;
  lots: Lot[];
  price: number;
  adv: number;
}

/** #18, #19 Sellable value in the next 30 trading days, and the rest of the book. */
export function liquiditySummary(inputs: LiquidityInput[], participationPct: number, asOf: ISODate) {
  const perCompany = inputs.map((i) => {
    const shares = sellableShares(i.lots, i.adv, participationPct, asOf);
    return { companyId: i.companyId, shares, value: round2(shares * i.price) };
  });
  const book = round2(sum(inputs.map((i) => sum(i.lots.map((l) => l.shares)) * i.price)));
  const sellable = round2(sum(perCompany.map((p) => p.value)));
  return { perCompany, sellable, locked: round2(book - sellable), book };
}

/** #20 Value of shares owed on approved invoices with no issuance yet. */
export function owedValue(owed: { shares: number; price: number }[]): number {
  return round2(sum(owed.map((o) => o.shares * o.price)));
}

export interface HoldEvent {
  date: ISODate;
  companyId: string;
  lotNo: number;
  lotCount: number;
  shares: number;
  value: number;
}

/** #21 Lots whose hold ends after today, by date, one row per lot. */
export function holdCalendar(inputs: { companyId: string; lots: Lot[]; price: number }[], asOf: ISODate): HoldEvent[] {
  const out: HoldEvent[] = [];
  for (const i of inputs) {
    const lots = [...i.lots].sort((a, b) => (a.acquiredOn < b.acquiredOn ? -1 : 1));
    lots.forEach((l, idx) => {
      if (l.holdUntil && l.holdUntil > asOf) {
        out.push({ date: l.holdUntil, companyId: i.companyId, lotNo: idx + 1, lotCount: lots.length, shares: l.shares, value: round2(l.shares * i.price) });
      }
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Holds ending within the next n calendar days (deal desk KPI and alerts). */
export function holdsEndingWithin<T extends HoldEvent>(events: T[], asOf: ISODate, days = 30): T[] {
  const until = addDays(asOf, days);
  return events.filter((e) => e.date > asOf && e.date <= until);
}

/** #25 Exposure if a new deal's share amount is added at today's price. */
export function exposureIfAccepted(items: ExposureItem[], added: ExposureItem, d: Dimension, limits: Limits): GroupShare[] {
  return shareOfBook([...items, added], d, limits);
}
