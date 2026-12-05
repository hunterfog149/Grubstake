import { describe, expect, it } from 'vitest';
import { mapColumns, parseDate, parseNumber, parseSheet, parseTable } from './parse';

describe('reading a positions spreadsheet', () => {
  it('splits CSV with quoted commas and pasted tab-separated cells', () => {
    expect(parseTable('Name,Shares\n"Corella, Cu",6500000\n')).toEqual([
      ['Name', 'Shares'],
      ['Corella, Cu', '6500000'],
    ]);
    expect(parseTable('Name\tShares\r\nTanami CG\t5,000,000')).toEqual([
      ['Name', 'Shares'],
      ['Tanami CG', '5,000,000'],
    ]);
    expect(parseTable('a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('recognizes common header names and reports the missing ones', () => {
    const { columns, missing } = mapColumns(['Company', 'ASX Code', 'Qty', 'Cost (A$)', 'Issue date']);
    expect(columns).toEqual({ name: 0, ticker: 1, shares: 2, cost: 3, acquired: 4 });
    expect(missing).toEqual(['hold']);
  });

  it('reads amounts and dates the way Australian sheets write them', () => {
    expect(parseNumber('A$210,000.00')).toBe(210_000);
    expect(parseNumber('1 400 000')).toBe(1_400_000);
    expect(parseNumber('n/a')).toBeNull();
    expect(parseDate('2026-12-21')).toBe('2026-12-21');
    expect(parseDate('21/12/2026')).toBe('2026-12-21');
    expect(parseDate('3/11/25')).toBe('2025-11-03');
    expect(parseDate('21-Dec-2026')).toBe('2026-12-21');
    expect(parseDate('Dec 21, 2026')).toBe('2026-12-21');
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('soon')).toBeNull();
  });

  it('turns rows into import rows, with "free" holds and unreadable cells flagged', () => {
    const sheet = ['Name,Ticker,Shares,Cost,Acquired,Hold until', 'Ashanti Ridge,ARG.V,"2,800,000",560000,1/12/2025,Free', 'Kalbarri Li,KLI,2800000,,2/9/2026,2/3/2027', 'Odd Co,ODD,lots,1,,next year'].join('\n');
    const { rows, missingColumns } = parseSheet(sheet);
    expect(missingColumns).toEqual([]);
    expect(rows[0]).toMatchObject({ rowNo: 2, name: 'Ashanti Ridge', ticker: 'ARG.V', shares: 2_800_000, cost: 560_000, acquiredOn: '2025-12-01', holdUntil: null, holdFree: true, problems: [] });
    expect(rows[1]).toMatchObject({ cost: null, holdUntil: '2027-03-02', holdFree: false });
    expect(rows[2].problems).toEqual(['shares "lots" is not a whole number above zero', 'hold "next year" is not a date or "free"']);
  });
});
