/** #30 Alert rules. The nightly job runs these after prices load; event alerts run when news or invoices change. */
import { addTradingDays, type ISODate } from './util';
import type { GroupShare } from './exposure';
import type { HoldEvent } from './exposure';

export type AlertType = 'limit' | 'hold' | 'price' | 'news' | 'issuance_due';

export interface AlertDraft {
  type: AlertType;
  companyId: string | null;
  payload: Record<string, unknown>;
}

/** Limits over (#15) for the per-company, per-commodity and per-country groupings. */
export function limitAlerts(groups: { dimension: string; shares: GroupShare[]; companyIdByKey?: Record<string, string> }[]): AlertDraft[] {
  const out: AlertDraft[] = [];
  for (const g of groups) {
    for (const s of g.shares) {
      if (s.status === 'over') {
        out.push({
          type: 'limit',
          companyId: g.companyIdByKey?.[s.key] ?? null,
          payload: { dimension: g.dimension, key: s.key, sharePct: Math.round(s.share * 1000) / 10, limitPct: s.limitPct },
        });
      }
    }
  }
  return out;
}

/** Holds ending within 30 days, one alert per date and company. */
export function holdAlerts(events: HoldEvent[]): AlertDraft[] {
  return events.map((e) => ({ type: 'hold', companyId: e.companyId, payload: { date: e.date, value: e.value, shares: e.shares } }));
}

/** Price down by 15% or more over 30 trading days. */
export function priceDropAlert(companyId: string, closes: { tradeDate: ISODate; close: number }[], threshold = -0.15, days = 30): AlertDraft | null {
  const sorted = [...closes].sort((a, b) => (a.tradeDate < b.tradeDate ? 1 : -1));
  if (sorted.length <= days) return null;
  const latest = sorted[0];
  const then = sorted[days];
  const change = latest.close / then.close - 1;
  if (change > threshold) return null;
  return { type: 'price', companyId, payload: { change: Math.round(change * 1000) / 1000, close: latest.close, since: then.tradeDate } };
}

/** Issuance due within 3 business days, or overdue. */
export function issuanceDueAlert(companyId: string, invoiceNo: string, dueBy: ISODate, asOf: ISODate, withinBdays = 3): AlertDraft | null {
  const horizon = addTradingDays(asOf, withinBdays);
  if (dueBy > horizon) return null;
  return { type: 'issuance_due', companyId, payload: { invoiceNo, dueBy, overdue: dueBy < asOf } };
}
