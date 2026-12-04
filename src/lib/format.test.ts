import { describe, expect, it } from 'vitest';
import { aud, mediumDate, pct, shortDate, signed } from './format';

describe('format', () => {
  it('rounds compact A$ amounts half up', () => {
    expect(aud(2_715_000)).toBe('A$2.72M');
    expect(aud(2_830_100)).toBe('A$2.83M');
    expect(aud(410_000)).toBe('A$410K');
    expect(aud(254_800)).toBe('A$255K');
  });
  it('formats signed numbers, percentages and dates', () => {
    expect(signed(-58_500)).toBe('−58,500');
    expect(pct(0.2701)).toBe('27.0%');
    expect(shortDate('2026-12-21')).toBe('Dec 21');
    expect(mediumDate('2027-06-03')).toBe('Jun 3, 2027');
  });
});
