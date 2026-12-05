/**
 * Unit tests for docs/SPEC.md → Calculations. Each test names the spec row (#n) and uses the
 * design's sample data (Ironbark Drilling, Dec 4 2026 close) as the expected result.
 */
import { describe, expect, it } from 'vitest';
import { addMonths, addTradingDays } from './util';
import { capUsed, closeBefore, computeInvoice, effectiveApproval, estimatedShares, holdEnd, holdUntil, issuanceMatch, issueDueBy, issuePrice, priceFor, shareRoom, sharesOwed, splitInvoice, vwapBefore, type DailyPrice } from './invoice';
import { bookSummary, buildLots, buildPosition, freeShares, priceInReporting, type LedgerRow } from './positions';
import { averageDailyVolume, daysToSell, exposureIfAccepted, holdCalendar, holdsEndingWithin, limitStatus, liquiditySummary, owedValue, shareOfBook, type ExposureItem, type Limits } from './exposure';
import { cashRunwayMonths, changeSinceRaise, marketCap, matches, matchFailures } from './screening';
import { changedTerms } from './terms';
import { classifyRow, nameSimilarity, normalizeTicker } from './importMatch';
import { issuanceDueAlert, priceDropAlert } from './alerts';

const ASOF = '2026-12-04';
const limits: Limits = { perCompanyPct: 20, perCommodityPct: 60, perCountryPct: 70, maxDaysToSell: 45, volumeParticipationPct: 10 };

// The six positions on the design's Positions screen.
const book: ExposureItem[] = [
  { companyId: 'SBG', companyName: 'Saltbush Gold', commodity: 'Gold', country: 'Australia', exchange: 'ASX', value: 764_400 },
  { companyId: 'BFG', companyName: 'Banfora Gold', commodity: 'Gold', country: 'Burkina Faso', exchange: 'TSXV', value: 589_000 },
  { companyId: 'CRL', companyName: 'Corella Copper', commodity: 'Copper', country: 'Australia', exchange: 'ASX', value: 461_500 },
  { companyId: 'TCG', companyName: 'Tanami Copper Gold', commodity: 'Copper', country: 'Australia', exchange: 'ASX', value: 410_000 },
  { companyId: 'ARG', companyName: 'Ashanti Ridge Gold', commodity: 'Gold', country: 'Ghana', exchange: 'TSXV', value: 342_000 },
  { companyId: 'KLI', companyName: 'Kalbarri Lithium', commodity: 'Lithium', country: 'Australia', exchange: 'ASX', value: 263_200 },
];

describe('invoices', () => {
  const terms = { sharePct: 50, shareCapAmount: 850_000, vwapDays: 5, discountPct: 10, floorPrice: 0.12, issueWithinBdays: 10, holdMonths: 6 };

  it('#1 splits INV-0412 into share and cash parts', () => {
    expect(splitInvoice(396_000, terms)).toEqual({ shareAmount: 198_000, cashAmount: 198_000 });
  });

  it('#1 caps the share part at the agreement cap', () => {
    expect(splitInvoice(100_000, terms, [630_000, 198_000])).toEqual({ shareAmount: 22_000, cashAmount: 78_000 });
  });

  it('#2 takes the volume-weighted average of the 5 trading days before approval, less the discount', () => {
    const prices: DailyPrice[] = [
      { tradeDate: '2026-11-20', close: 0.21, volume: 1_000_000, vwap: 0.21 },
      { tradeDate: '2026-11-23', close: 0.2, volume: 1_000_000, vwap: 0.2 },
      { tradeDate: '2026-11-24', close: 0.2, volume: 2_000_000, vwap: 0.2 },
      { tradeDate: '2026-11-25', close: 0.2, volume: 1_000_000, vwap: 0.2 },
      { tradeDate: '2026-11-26', close: 0.19, volume: 1_000_000, vwap: 0.19 },
      { tradeDate: '2026-11-27', close: 0.5, volume: 9_000_000, vwap: 0.5 }, // approval day: excluded
    ];
    const vwap = vwapBefore(prices, '2026-11-27', 5);
    expect(vwap).toBeCloseTo(0.2, 6);
    expect(issuePrice(vwap!, terms)).toBeCloseTo(0.18, 6);
  });

  it('#2 pays the share part in cash when the price is below the floor', () => {
    expect(issuePrice(0.1, terms)).toBeNull();
    const r = computeInvoice({ totalAmount: 100_000, approvedOn: '2026-11-27', terms, prices: [{ tradeDate: '2026-11-26', close: 0.1, volume: 1, vwap: 0.1 }] });
    expect(r).toMatchObject({ sharesOwed: 0, shareAmount: 0, cashAmount: 100_000 });
  });

  it('#3 owes 1,100,000 shares on INV-0412', () => {
    expect(sharesOwed(198_000, 0.18)).toEqual({ shares: 1_100_000, remainderCash: 0 });
    expect(sharesOwed(210_000, 0.15).shares).toBe(1_400_000);
  });

  it('#3 pays a fraction of a share in cash', () => {
    expect(sharesOwed(100, 0.3)).toEqual({ shares: 333, remainderCash: 0.1 });
  });

  it('#4 counts business days for the issue due date', () => {
    expect(issueDueBy('2026-11-27', 10)).toBe('2026-12-11');
    expect(addTradingDays('2026-12-04', 1)).toBe('2026-12-07');
  });

  it('#5 holds for 6 calendar months', () => {
    expect(holdUntil('2026-07-15', 6)).toBe('2027-01-15');
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
  });

  it('#6 flags a mismatch', () => {
    expect(issuanceMatch(1_100_000, 1_100_000)).toBe('matched');
    expect(issuanceMatch(1_000_000, 1_100_000)).toBe('mismatch');
  });

  it('#27 share cap used and metres drilled for Saltbush', () => {
    const r = capUsed([210_000, 210_000, 210_000, 198_000], 850_000, [3500, 3500, 3500, 3300]);
    expect(r.used).toBe(828_000);
    expect(Math.round(r.pct! * 100)).toBe(97);
    expect(r.metres).toBe(13_800);
  });

  it('#28 estimates about 700,000 Banfora shares per planned invoice', () => {
    expect(estimatedShares(120_000, 0.19, 10).display).toBe(700_000);
  });
});

describe('positions', () => {
  const sbg: LedgerRow[] = [
    { id: 'i1', companyId: 'SBG', entryType: 'issued', entryDate: '2026-07-15', shares: 1_400_000, price: 0.15, costAmount: 210_000, holdUntil: '2027-01-15' },
    { id: 'i2', companyId: 'SBG', entryType: 'issued', entryDate: '2026-08-14', shares: 1_400_000, price: 0.15, costAmount: 210_000, holdUntil: '2027-02-14' },
    { id: 'i3', companyId: 'SBG', entryType: 'issued', entryDate: '2026-09-15', shares: 1_400_000, price: 0.15, costAmount: 210_000, holdUntil: '2027-03-15' },
  ];
  const arg: LedgerRow[] = [
    { id: 'm1', companyId: 'ARG', entryType: 'imported', entryDate: '2025-12-01', shares: 2_800_000, price: 0.2, costAmount: 560_000, holdUntil: '2026-06-01' },
    { id: 's1', companyId: 'ARG', entryType: 'sold', entryDate: '2026-11-18', shares: -900_000, price: 0.19, costAmount: null, holdUntil: null, fees: 0 },
  ];

  it('#7 #9 #11 Saltbush: 4,200,000 shares at 0.150, worth 764,400, up 134,400', () => {
    const p = buildPosition('SBG', sbg, 0.182, ASOF)!;
    expect(p.shares).toBe(4_200_000);
    expect(p.costBasis).toBe(630_000);
    expect(p.costPerShare).toBe(0.15);
    expect(p.value).toBe(764_400);
    expect(p.gain).toBe(134_400);
    expect(p.nextHoldEnd).toBe('2027-01-15');
  });

  it('#8 #12 Ashanti Ridge: FIFO leaves 380,000 cost and realizes −9,000', () => {
    const { lots, sales } = buildLots(arg);
    expect(lots[0].shares).toBe(1_900_000);
    expect(lots[0].costAmount).toBe(380_000);
    expect(sales[0].realizedGain).toBe(-9_000);
  });

  it('#12 takes sale fees off the proceeds before the realized gain', () => {
    const rows: LedgerRow[] = [
      { id: 'c', companyId: 'CRL', entryType: 'imported', entryDate: '2025-11-03', shares: 6_500_000, price: 0.08, costAmount: 520_000, holdUntil: '2026-05-03' },
      { id: 's', companyId: 'CRL', entryType: 'sold', entryDate: '2026-12-04', shares: -500_000, price: 0.075, costAmount: null, holdUntil: null, fees: 100 },
    ];
    expect(buildLots(rows).sales[0]).toMatchObject({ proceeds: 37_400, costOfSharesSold: 40_000, realizedGain: -2_600 });
  });

  it('rejects a ledger that sells more than it holds', () => {
    expect(() => buildLots([{ ...arg[1], shares: -3_000_000 }])).toThrow();
  });

  it('only counts shares whose hold has ended as free to sell', () => {
    const { lots } = buildLots(sbg);
    expect(freeShares(lots, '2027-01-16')).toBe(1_400_000);
    expect(freeShares(lots, '2027-01-15')).toBe(0);
  });

  it('#10 converts C$ prices to A$ at the stored precision', () => {
    expect(priceInReporting(0.172727, 1.1)).toBe(0.19);
    expect(priceInReporting(0.163636, 1.1)).toBe(0.18);
  });

  it('#13 book value is 2,830,100, up 115,100 (+4.2%) on services value', () => {
    const costs = [630_000, 465_000, 520_000, 300_000, 380_000, 420_000];
    const s = bookSummary(book.map((b, i) => ({ value: b.value, costBasis: costs[i] })));
    expect(s.book).toBe(2_830_100);
    expect(s.cost).toBe(2_715_000);
    expect(s.difference).toBe(115_100);
    expect(Math.round(s.pct * 1000) / 10).toBe(4.2);
  });
});

describe('exposure', () => {
  it('#14 #15 by company: Saltbush and Banfora are over the 20% limit', () => {
    const g = shareOfBook(book, 'company', limits);
    expect(g[0]).toMatchObject({ key: 'Saltbush Gold', status: 'over' });
    expect(Math.round(g[0].share * 1000) / 10).toBe(27.0);
    expect(Math.round(g[1].share * 1000) / 10).toBe(20.8);
    expect(g[1].status).toBe('over');
    expect(g.filter((x) => x.status === 'over')).toHaveLength(2);
  });

  it('#14 #15 by commodity: gold is 59.9%, near the 60% limit', () => {
    const g = shareOfBook(book, 'commodity', limits);
    expect(g[0].key).toBe('Gold');
    expect(Math.round(g[0].share * 1000) / 10).toBe(59.9);
    expect(g[0].status).toBe('near');
  });

  it('#14 by country and exchange', () => {
    const c = shareOfBook(book, 'country', limits);
    expect(Math.round(c[0].share * 1000) / 10).toBe(67.1);
    const e = shareOfBook(book, 'exchange', limits);
    expect(e.map((x) => x.status)).toEqual(['none', 'none']);
    expect(limitStatus(10, null)).toBe('none');
  });

  it('#16 #17 days to sell', () => {
    const vols = Array.from({ length: 40 }, (_, i) => ({ tradeDate: `2026-10-${String(i + 1).padStart(2, '0')}`, volume: i < 10 ? 1 : 1_400_000 }));
    expect(averageDailyVolume(vols, '2026-12-31')).toBe(1_400_000);
    expect(daysToSell(2_966_102, 1_400_000, 10)).toBe(21); // Yarrie stake
    expect(daysToSell(4_200_000, 1_920_000, 10)).toBe(22); // Saltbush
    expect(daysToSell(2_800_000, 600_000, 10)).toBe(47); // Kalbarri, over the 45-day limit
  });

  it('#18 #19 sellable in the next 30 trading days is 1,213,500; the rest is locked', () => {
    const lot = (shares: number, holdUntil: string | null, acquiredOn = '2026-01-01') => ({ sourceId: 'x', acquiredOn, shares, costAmount: 0, holdUntil });
    const r = liquiditySummary(
      [
        { companyId: 'SBG', price: 0.182, adv: 1_920_000, lots: [lot(1_400_000, '2027-01-15'), lot(1_400_000, '2027-02-14'), lot(1_400_000, '2027-03-15')] },
        { companyId: 'BFG', price: 0.19, adv: 1_000_000, lots: [lot(3_100_000, '2027-02-10')] },
        { companyId: 'CRL', price: 0.071, adv: 3_250_000, lots: [lot(6_500_000, '2026-05-03')] },
        { companyId: 'TCG', price: 0.082, adv: 4_200_000, lots: [lot(5_000_000, '2026-12-21')] },
        { companyId: 'ARG', price: 0.18, adv: 1_270_000, lots: [lot(1_900_000, '2026-06-01')] },
        { companyId: 'KLI', price: 0.094, adv: 600_000, lots: [lot(2_800_000, '2027-03-02')] },
      ],
      10,
      ASOF,
    );
    expect(r.book).toBe(2_830_100);
    expect(r.sellable).toBe(1_213_500);
    expect(r.locked).toBe(1_616_600);
  });

  it('#20 owed but not issued: 1,100,000 × 0.182 = 200,200', () => {
    expect(owedValue([{ shares: 1_100_000, price: 0.182 }])).toBe(200_200);
  });

  it('#21 hold calendar lists each Saltbush lot separately', () => {
    const lots = [
      { sourceId: 'a', acquiredOn: '2026-07-15', shares: 1_400_000, costAmount: 0, holdUntil: '2027-01-15' },
      { sourceId: 'b', acquiredOn: '2026-08-14', shares: 1_400_000, costAmount: 0, holdUntil: '2027-02-14' },
      { sourceId: 'c', acquiredOn: '2026-09-15', shares: 1_400_000, costAmount: 0, holdUntil: '2027-03-15' },
    ];
    const cal = holdCalendar([{ companyId: 'SBG', lots, price: 0.182 }], ASOF);
    expect(cal.map((e) => [e.date, e.lotNo, e.value])).toEqual([
      ['2027-01-15', 1, 254_800],
      ['2027-02-14', 2, 254_800],
      ['2027-03-15', 3, 254_800],
    ]);
    expect(holdsEndingWithin(cal, ASOF)).toHaveLength(0);
  });

  it('#25 accepting Yarrie v2 takes gold to 67.9% and Australia to 73.6%', () => {
    const yarrie: ExposureItem = { companyId: 'YRG', companyName: 'Yarrie Gold', commodity: 'Gold', country: 'Australia', exchange: 'ASX', value: 700_000 };
    const gold = exposureIfAccepted(book, yarrie, 'commodity', limits)[0];
    expect(Math.round(gold.share * 1000) / 10).toBe(67.9);
    expect(gold.status).toBe('over');
    const aus = exposureIfAccepted(book, yarrie, 'country', limits)[0];
    expect(Math.round(aus.share * 1000) / 10).toBe(73.6);
    const co = exposureIfAccepted(book, yarrie, 'company', limits).find((x) => x.key === 'Yarrie Gold')!;
    expect(Math.round(co.share * 1000) / 10).toBe(19.8);
    expect(co.status).toBe('near');
  });
});

describe('term sheet fields', () => {
  const base = { sharePct: 50, shareCapAmount: null, vwapDays: 5, discountPct: 10, floorPrice: null, issueWithinBdays: 10, holdMonths: 6 };
  const prices: DailyPrice[] = [
    { tradeDate: '2026-11-24', close: 0.2, volume: 1_000_000, vwap: 0.2 },
    { tradeDate: '2026-11-25', close: 0.22, volume: 1_000_000, vwap: 0.21 },
    { tradeDate: '2026-11-26', close: 0.25, volume: 1_000_000, vwap: 0.24 },
  ];

  it('defaults reproduce the original terms (INV-0412: 1,100,000 shares)', () => {
    const p = [{ tradeDate: '2026-11-26', close: 0.2, volume: 1, vwap: 0.2 }];
    const r = computeInvoice({ totalAmount: 396_000, approvedOn: '2026-11-27', terms: base, prices: p });
    expect(r).toMatchObject({ pricePerShare: 0.18, shareAmount: 198_000, cashAmount: 198_000, sharesOwed: 1_100_000 });
  });

  it('#1 applies the share % to the share-eligible amount; cash-only items stay cash', () => {
    const r = computeInvoice({ totalAmount: 100_000, shareEligibleAmount: 88_000, approvedOn: '2026-11-27', terms: { ...base, floorPrice: 0.15 }, prices: [{ tradeDate: '2026-11-26', close: 0.236, volume: 1, vwap: 0.236 }] });
    expect(r).toMatchObject({ pricePerShare: 0.2124, sharesOwed: 207_156, shareAmount: 43_999.93, cashAmount: 56_000.07 });
    expect(r.shareAmount + r.cashAmount).toBe(100_000);
  });

  it('#2 prices on the last close, or on a fixed price with no discount', () => {
    expect(priceFor(prices, '2026-11-27', { ...base, pricingBasis: 'close' })).toEqual({ reference: 0.25, price: 0.225 });
    expect(priceFor(prices, '2026-11-27', { ...base, pricingBasis: 'fixed', fixedPrice: 0.19 })).toEqual({ reference: null, price: 0.19 });
    expect(closeBefore(prices, '2026-11-24')).toBeNull();
  });

  it('#2 anchors the price window on the invoice date when the terms say so', () => {
    const onApproval = computeInvoice({ totalAmount: 10_000, invoiceDate: '2026-11-25', approvedOn: '2026-11-27', terms: { ...base, pricingBasis: 'close' }, prices });
    const onInvoice = computeInvoice({ totalAmount: 10_000, invoiceDate: '2026-11-25', approvedOn: '2026-11-27', terms: { ...base, pricingBasis: 'close', pricingAnchor: 'invoice_date' }, prices });
    expect(onApproval.vwap).toBe(0.25);
    expect(onInvoice.vwap).toBe(0.2);
  });

  it('#2 #4 deems an invoice approved once the deadline passes, only when the terms allow it', () => {
    const terms = { ...base, approvalWithinBdays: 5, deemedApproval: true };
    expect(effectiveApproval('2026-11-27', null, terms, '2026-12-04')).toEqual({ date: '2026-12-04', deemed: true });
    expect(effectiveApproval('2026-11-27', null, terms, '2026-12-03')).toBeNull();
    expect(effectiveApproval('2026-11-27', null, { ...terms, deemedApproval: false }, '2026-12-31')).toBeNull();
    expect(effectiveApproval('2026-11-27', '2026-11-30', terms, '2026-12-04')).toEqual({ date: '2026-11-30', deemed: false });
  });

  it('#3 converts the share part into the share currency and the remainder back', () => {
    // A$10,000 share part; shares in C$ at C$0.15; A$1 = C$0.909091.
    const r = computeInvoice({ totalAmount: 20_000, approvedOn: '2026-11-27', terms: { ...base, pricingBasis: 'fixed', fixedPrice: 0.15 }, prices: [], fxRate: 0.909091 });
    expect(r.sharesOwed).toBe(60_606);
    expect(r.shareAmount + r.cashAmount).toBe(20_000);
    expect(r.cashAmount).toBeCloseTo(10_000, 0);
  });

  it('#3 caps shares at the lower of the share-count and % of issued capital caps', () => {
    expect(shareRoom({ shareCapShares: 5_000_000, shareCapPctIssued: 2 }, 1_000_000, 162_711_864)).toBe(2_254_237);
    expect(shareRoom({ shareCapShares: 1_500_000 }, 1_000_000, null)).toBe(500_000);
    expect(shareRoom({}, 0, 100)).toBeNull();
    const r = computeInvoice({ totalAmount: 396_000, approvedOn: '2026-11-27', terms: { ...base, pricingBasis: 'fixed', fixedPrice: 0.18, shareCapShares: 4_500_000 }, prices: [], priorShares: 4_200_000 });
    expect(r).toMatchObject({ sharesOwed: 300_000, shareAmount: 54_000, cashAmount: 342_000 });
  });

  it('pays the share part in cash when shares cannot be issued, unless the terms defer it', () => {
    const terms = { ...base, pricingBasis: 'fixed' as const, fixedPrice: 0.18 };
    expect(computeInvoice({ totalAmount: 396_000, approvedOn: '2026-11-27', terms, prices: [], issuanceBlocked: true })).toMatchObject({ sharesOwed: 0, cashAmount: 396_000 });
    expect(computeInvoice({ totalAmount: 396_000, approvedOn: '2026-11-27', terms: { ...terms, issueFailure: 'defer' }, prices: [], issuanceBlocked: true }).sharesOwed).toBe(1_100_000);
  });

  it('#5 frees shares the day after issue when there is no hold', () => {
    expect(holdEnd('2026-07-15', { holdType: 'none', holdMonths: 6 })).toBe('2026-07-15');
    expect(holdEnd('2026-07-15', { holdType: 'statutory', holdMonths: 4 })).toBe('2026-11-15');
    expect(holdEnd('2026-07-15', { holdMonths: 6 })).toBe('2027-01-15');
  });

  it('#29 compares the new fields, lists in any order', () => {
    const v1 = { sharePct: 50, cashOnlyItems: ['standby', 'mobilisation'], deemedApproval: false, holdType: 'voluntary_escrow' };
    expect(changedTerms(v1, { ...v1, cashOnlyItems: ['mobilisation', 'standby'] })).toEqual([]);
    expect(changedTerms(v1, { ...v1, deemedApproval: true, holdType: 'none' })).toEqual(['deemedApproval', 'holdType']);
    expect(changedTerms({ cashOnlyItems: [] }, {})).toEqual([]);
  });
});

// Each case below gave the wrong answer when the calculations used floating point.
describe('exact decimal arithmetic', () => {
  it('#1 rounds the share part half up to the cent (float gave 33,301.66)', () => {
    expect(splitInvoice(100_005, { sharePct: 33.3, shareCapAmount: null })).toEqual({ shareAmount: 33_301.67, cashAmount: 66_703.33 });
  });

  it('#2 rounds the issue price half up at 6 decimals (float gave 0.090076)', () => {
    expect(issuePrice(0.100085, { discountPct: 10, floorPrice: null })).toBe(0.090077);
  });

  it('#3 never issues more shares than the share part pays for (float gave 40,001)', () => {
    // 40,001 shares at 3.150001 would cost 126,003.190001, a fraction of a cent more than the share part.
    expect(sharesOwed(126_003.19, 3.150001)).toEqual({ shares: 40_000, remainderCash: 3.15 });
  });

  it('#8 selling a lot in thirds moves out exactly its whole cost', () => {
    const rows: LedgerRow[] = [
      { id: 'b', companyId: 'X', entryType: 'issued', entryDate: '2026-01-01', shares: 3, price: 1, costAmount: 100, holdUntil: null },
      ...[1, 2, 3].map((n) => ({ id: `s${n}`, companyId: 'X', entryType: 'sold' as const, entryDate: `2026-02-0${n}`, shares: -1, price: 40, costAmount: null, holdUntil: null })),
    ];
    const { lots, sales } = buildLots(rows);
    expect(lots).toHaveLength(0);
    expect(sales.map((s) => s.costOfSharesSold)).toEqual([33.33, 33.34, 33.33]);
    expect(sales.map((s) => s.realizedGain)).toEqual([6.67, 6.66, 6.67]);
  });

  it('#15 a share at exactly 90% of the limit is near (float said ok for a 13% limit)', () => {
    expect(limitStatus(11.7, 13)).toBe('near');
    expect(limitStatus(20, 20)).toBe('near');
    expect(limitStatus(20.1, 20)).toBe('over');
  });
});

describe('screening and matching', () => {
  it('#22 Yarrie has about 5 months of cash', () => {
    expect(cashRunwayMonths(2_900_000, 1_700_000)).toBeCloseTo(5.12, 2);
  });

  it('#23 #24 market cap and change since the last raise', () => {
    expect(marketCap(162_711_864, 0.236)).toBeCloseTo(38_400_000, -4);
    expect(Math.round(changeSinceRaise(0.236, 0.21) * 100)).toBe(12);
  });

  const ironbark = { commodities: ['Gold', 'Copper', 'Lithium'], regions: ['Western Australia', 'Queensland', 'New South Wales', 'West Africa'], exchanges: ['ASX', 'TSXV'], ticketMin: 250_000, ticketMax: 1_500_000, maxSharePct: 50, minRunwayMonths: 3 };

  it('#26 Yarrie at 50% matches Ironbark; at 60% it does not', () => {
    const r = { commodity: 'Gold', region: 'Western Australia', exchange: 'ASX', budget: 1_400_000, sharePct: 50, runwayMonths: 5.1 };
    expect(matches(ironbark, r)).toBe(true);
    expect(matchFailures(ironbark, { ...r, sharePct: 60 })).toEqual(['share of program']);
    expect(matchFailures(ironbark, { ...r, commodity: 'Uranium', runwayMonths: 2 })).toEqual(['commodity', 'cash runway']);
  });
});

describe('terms, imports and alerts', () => {
  it('#29 marks the five terms Ironbark changed in v2', () => {
    const v1 = { metres: 12000, budget: 1_400_000, sharePct: 60, shareCapAmount: null, vwapDays: 5, discountPct: 0, floorPrice: null, issueWithinBdays: 20, holdMonths: 6, invoicingBasis: 'monthly_by_metres' };
    const v2 = { ...v1, sharePct: 50, shareCapAmount: 700_000, discountPct: 10, floorPrice: 0.15, issueWithinBdays: 10 };
    expect(changedTerms(v1, v2)).toEqual(['sharePct', 'shareCapAmount', 'discountPct', 'floorPrice', 'issueWithinBdays']);
  });

  it('#31 normalizes tickers and scores names', () => {
    expect(normalizeTicker('ARG.V')).toEqual({ exchange: 'TSXV', code: 'ARG', wasCanonical: false });
    expect(normalizeTicker('asx:crl')).toEqual({ exchange: 'ASX', code: 'CRL', wasCanonical: true });
    expect(nameSimilarity('Tanami CG', 'Tanami Copper Gold')).toBe(1);
    expect(nameSimilarity('Kalbarri Li', 'Kalbarri Lithium')).toBe(1);
  });

  it('#31 classifies the import rows from the design', () => {
    const companies = [
      { id: '1', name: 'Ashanti Ridge Gold', ticker: 'ARG', exchange: 'TSXV' as const },
      { id: '2', name: 'Kalbarri Lithium', ticker: 'KLI', exchange: 'ASX' as const },
      { id: '3', name: 'Tanami Copper Gold', ticker: 'TCG', exchange: 'ASX' as const },
    ];
    expect(classifyRow({ name: 'Ashanti Ridge', ticker: 'ARG.V', shares: 2_800_000, cost: 560_000, holdUntil: null, holdFree: true }, companies).status).toBe('needs_confirm');
    expect(classifyRow({ name: 'Kalbarri Li', ticker: 'KLI', shares: 2_800_000, cost: 420_000, holdUntil: null }, companies).status).toBe('missing_field');
    expect(classifyRow({ name: 'Tanami CG', ticker: 'TCG', shares: 5_000_000, cost: 300_000, holdUntil: '2026-12-21' }, companies).status).toBe('matched');
    expect(classifyRow({ name: 'Unknown', ticker: 'ZZZ', shares: 1, cost: 1, holdUntil: '2026-01-01' }, companies).status).toBe('no_match');
  });

  it('#30 flags Kalbarri down 18% over 30 trading days', () => {
    const closes = Array.from({ length: 31 }, (_, i) => ({ tradeDate: `2026-11-${String(i).padStart(2, '0')}`, close: i === 0 ? 0.114634 : 0.094 }));
    const a = priceDropAlert('KLI', closes);
    expect(a?.payload.change).toBe(-0.18);
    expect(priceDropAlert('X', closes.map((c) => ({ ...c, close: 0.1 })))).toBeNull();
  });

  it('#30 issuance due alert fires within 3 business days or when overdue', () => {
    expect(issuanceDueAlert('SBG', 'INV-0412', '2026-12-11', ASOF)).toBeNull();
    expect(issuanceDueAlert('SBG', 'INV-0412', '2026-12-09', ASOF)?.payload.overdue).toBe(false);
    expect(issuanceDueAlert('SBG', 'INV-0412', '2026-12-01', ASOF)?.payload.overdue).toBe(true);
  });
});
