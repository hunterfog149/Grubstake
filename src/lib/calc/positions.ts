/** Positions from the append-only ledger: spec Calculations #7-13. Lots are consumed oldest first (FIFO). */
import { dec, dsum, round2, round6, sum, type ISODate } from './util';

export interface LedgerRow {
  id: string;
  companyId: string;
  entryType: 'imported' | 'issued' | 'sold' | 'correction';
  entryDate: ISODate;
  shares: number; // signed
  price: number | null;
  costAmount: number | null; // lot cost for imported/issued rows
  holdUntil: ISODate | null;
  fees?: number; // sales only
}

export interface Lot {
  sourceId: string;
  acquiredOn: ISODate;
  shares: number;
  costAmount: number;
  holdUntil: ISODate | null;
}

export interface SaleResult {
  sourceId: string;
  tradeDate: ISODate;
  shares: number;
  proceeds: number;
  costOfSharesSold: number;
  realizedGain: number;
}

/** #7, #8, #12 Remaining lots and realized gains for one company, FIFO. */
export function buildLots(rows: LedgerRow[]): { lots: Lot[]; sales: SaleResult[] } {
  const sorted = [...rows].sort((a, b) => (a.entryDate === b.entryDate ? 0 : a.entryDate < b.entryDate ? -1 : 1));
  const lots: Lot[] = [];
  const sales: SaleResult[] = [];
  for (const r of sorted) {
    if (r.shares > 0) {
      lots.push({ sourceId: r.id, acquiredOn: r.entryDate, shares: r.shares, costAmount: r.costAmount ?? 0, holdUntil: r.holdUntil });
      continue;
    }
    // Negative rows (sales, or corrections that remove shares) consume the oldest lots.
    let toRemove = -r.shares;
    let cost = dec(0);
    for (const lot of lots) {
      if (toRemove === 0) break;
      if (lot.shares === 0) continue;
      const take = Math.min(lot.shares, toRemove);
      // The lot's cost moves out in proportion to the shares taken; taking the whole lot takes its whole cost.
      const lotCost = dec(lot.costAmount).times(take).div(lot.shares).toDecimalPlaces(2);
      lot.costAmount = round2(dec(lot.costAmount).minus(lotCost));
      lot.shares -= take;
      toRemove -= take;
      cost = cost.plus(lotCost);
    }
    if (toRemove > 0) throw new Error(`Ledger removes ${toRemove} more shares than held (entry ${r.id})`);
    if (r.entryType === 'sold') {
      const shares = -r.shares;
      const proceeds = round2(dec(shares).times(r.price ?? 0).minus(r.fees ?? 0));
      sales.push({ sourceId: r.id, tradeDate: r.entryDate, shares, proceeds, costOfSharesSold: round2(cost), realizedGain: round2(dec(proceeds).minus(cost)) });
    }
  }
  return { lots: lots.filter((l) => l.shares > 0), sales };
}

/** Shares free to sell on a date: lots whose hold ended before that date. Used to validate a sale entry. */
export function freeShares(lots: Lot[], on: ISODate): number {
  return sum(lots.filter((l) => !l.holdUntil || l.holdUntil < on).map((l) => l.shares));
}

/** #10 Price in the reporting currency, rounded to the 6 decimals prices are stored with. */
export function priceInReporting(close: number, fxRate: number): number {
  return round6(dec(close).times(fxRate));
}

export interface Position {
  companyId: string;
  shares: number; // #7
  costBasis: number; // #8
  costPerShare: number; // #9
  price: number; // #10
  value: number; // #11
  gain: number; // #11
  gainPct: number;
  lots: Lot[];
  nextHoldEnd: ISODate | null;
}

/** #7-#11 One position from its ledger rows and today's price. */
export function buildPosition(companyId: string, rows: LedgerRow[], price: number, asOf: ISODate): Position | null {
  const { lots } = buildLots(rows);
  const shares = sum(lots.map((l) => l.shares));
  if (shares === 0) return null;
  const costBasis = round2(dsum(lots.map((l) => l.costAmount)));
  const value = round2(dec(shares).times(price));
  const holds = lots.map((l) => l.holdUntil).filter((h): h is ISODate => !!h && h >= asOf).sort();
  return {
    companyId,
    shares,
    costBasis,
    costPerShare: round6(dec(costBasis).div(shares)),
    price,
    value,
    gain: round2(dec(value).minus(costBasis)),
    gainPct: costBasis ? dec(value).minus(costBasis).div(costBasis).toNumber() : 0,
    lots,
    nextHoldEnd: holds[0] ?? null,
  };
}

/** #13 Book value and the gain from taking shares instead of cash. */
export function bookSummary(positions: Pick<Position, 'value' | 'costBasis'>[]) {
  const book = round2(dsum(positions.map((p) => p.value)));
  const cost = round2(dsum(positions.map((p) => p.costBasis)));
  return { book, cost, difference: round2(dec(book).minus(cost)), pct: cost ? dec(book).div(cost).minus(1).toNumber() : 0 };
}
