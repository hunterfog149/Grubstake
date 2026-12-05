/** Screening a junior's request: spec Calculations #22-24 and #26. */
import { dec } from './util';

/** #22 Months of cash at the latest quarterly spend. #22-#24 are screening estimates, so they use plain numbers. */
export function cashRunwayMonths(cash: number, quarterlySpend: number): number | null {
  if (quarterlySpend <= 0) return null;
  return cash / (quarterlySpend / 3);
}

/** #23 Market cap. */
export function marketCap(sharesOutstanding: number, close: number): number {
  return sharesOutstanding * close;
}

/** #24 Change in price since the last raise. */
export function changeSinceRaise(close: number, raisePrice: number): number {
  return close / raisePrice - 1;
}

export interface Criteria {
  commodities: string[];
  regions: string[];
  exchanges: string[];
  ticketMin: number;
  ticketMax: number;
  maxSharePct: number;
  minRunwayMonths: number;
}

export interface RequestFacts {
  commodity: string;
  region: string;
  exchange: string;
  budget: number;
  sharePct: number;
  runwayMonths: number | null;
}

/** #26 Does a contractor's criteria match a request? Returns the reasons it fails, empty when it matches. */
export function matchFailures(c: Criteria, r: RequestFacts): string[] {
  const fails: string[] = [];
  if (!c.commodities.includes(r.commodity)) fails.push('commodity');
  if (!c.regions.includes(r.region)) fails.push('region');
  if (!c.exchanges.includes(r.exchange)) fails.push('exchange');
  const inShares = dec(r.budget).times(r.sharePct).div(100);
  if (inShares.lessThan(c.ticketMin) || inShares.greaterThan(c.ticketMax)) fails.push('ticket size');
  if (r.sharePct > c.maxSharePct) fails.push('share of program');
  if (r.runwayMonths === null || r.runwayMonths < c.minRunwayMonths) fails.push('cash runway');
  return fails;
}

export const matches = (c: Criteria, r: RequestFacts) => matchFailures(c, r).length === 0;
