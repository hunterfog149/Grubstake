/**
 * Reading a contractor's positions spreadsheet (screen 1.2): CSV or cells pasted from Excel or Google Sheets.
 * Pure functions; matching rows to listed companies is calc #31 (src/lib/calc/importMatch.ts).
 */
import type { ImportRowInput } from '../calc/importMatch';
import type { ISODate } from '../calc/util';

export type Field = 'name' | 'ticker' | 'shares' | 'cost' | 'acquired' | 'hold';

/** Header names each field is recognized by (lower case, spaces and punctuation ignored). */
const ALIASES: Record<Field, string[]> = {
  name: ['name', 'company', 'companyname', 'issuer', 'holding'],
  ticker: ['ticker', 'code', 'symbol', 'asxcode', 'tsxvcode', 'stockcode', 'tickersymbol'],
  shares: ['shares', 'quantity', 'qty', 'units', 'numberofshares', 'sharesheld', 'shareholding'],
  cost: ['cost', 'costbasis', 'totalcost', 'costa', 'costaud', 'valueofservices', 'servicesvalue', 'bookcost'],
  acquired: ['acquired', 'dateacquired', 'acquiredon', 'issuedate', 'issued', 'date', 'purchasedate'],
  hold: ['hold', 'holduntil', 'holdexpiry', 'holdends', 'escrowuntil', 'escrow', 'restricteduntil', 'freefrom', 'holdend'],
};

export const REQUIRED_FIELDS: Field[] = ['name', 'ticker', 'shares', 'cost', 'hold'];

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Splits CSV (commas, quoted fields) or tab-separated text (pasted cells) into rows of cells. */
export function parseTable(text: string): string[][] {
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const firstLine = clean.split('\n', 1)[0] ?? '';
  const sep = firstLine.includes('\t') ? '\t' : firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c !== ''));
}

/** Which column holds each field, from the header row. */
export function mapColumns(headers: string[]): { columns: Partial<Record<Field, number>>; missing: Field[] } {
  const columns: Partial<Record<Field, number>> = {};
  headers.forEach((h, i) => {
    const k = key(h);
    for (const f of Object.keys(ALIASES) as Field[]) {
      if (columns[f] === undefined && ALIASES[f].includes(k)) columns[f] = i;
    }
  });
  return { columns, missing: REQUIRED_FIELDS.filter((f) => columns[f] === undefined) };
}

/** "1,400,000", "A$210,000.00", "$ 520 000" → number; blank or unreadable → null. */
export function parseNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const t = raw.replace(/[A-Za-z$\s,_]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

function valid(y: number, m: number, d: number): ISODate | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
}

/**
 * Dates as Australian and Canadian spreadsheets write them: 2026-12-21, 21/12/2026 (day first),
 * 21-Dec-2026, 21 Dec 2026, Dec 21, 2026. Slashed dates are read day first, as in Australia.
 */
export function parseDate(raw: string | undefined): ISODate | null {
  if (!raw) return null;
  const t = raw.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})$/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = t.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{4})$/);
  if (m && MONTHS.includes(m[2].toLowerCase())) return valid(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  m = t.match(/^([A-Za-z]{3})[A-Za-z]*\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MONTHS.includes(m[1].toLowerCase())) return valid(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  return null;
}

/** Words in a hold column that mean the shares are already free to sell. */
const FREE = ['free', 'none', 'nil', 'n/a', 'na', '-', '—', 'released', 'no hold', 'unrestricted', 'freetrading', 'free trading'];

export interface ParsedRow extends ImportRowInput {
  rowNo: number; // spreadsheet row number, counting the header as row 1
  acquiredOn: ISODate | null;
  raw: Record<string, string>;
  problems: string[]; // cells present but unreadable
}

/** Reads a whole sheet: header row, then one ParsedRow per data row. */
export function parseSheet(text: string): { rows: ParsedRow[]; missingColumns: Field[]; headers: string[] } {
  const [headers = [], ...body] = parseTable(text);
  const { columns, missing } = mapColumns(headers);
  const cellOf = (r: string[], f: Field) => (columns[f] === undefined ? '' : (r[columns[f]!] ?? '').trim());
  const rows = body.map((r, i): ParsedRow => {
    const problems: string[] = [];
    const sharesText = cellOf(r, 'shares');
    const costText = cellOf(r, 'cost');
    const acquiredText = cellOf(r, 'acquired');
    const holdText = cellOf(r, 'hold');
    const shares = parseNumber(sharesText);
    const cost = parseNumber(costText);
    const acquiredOn = parseDate(acquiredText);
    const holdFree = FREE.includes(holdText.toLowerCase());
    const holdUntil = holdFree ? null : parseDate(holdText);
    if (sharesText && (shares === null || !Number.isInteger(shares) || shares <= 0)) problems.push(`shares "${sharesText}" is not a whole number above zero`);
    if (costText && (cost === null || cost < 0)) problems.push(`cost "${costText}" is not an amount`);
    if (acquiredText && !acquiredOn) problems.push(`acquired date "${acquiredText}" is not a date`);
    if (holdText && !holdFree && !holdUntil) problems.push(`hold "${holdText}" is not a date or "free"`);
    return {
      rowNo: i + 2,
      name: cellOf(r, 'name'),
      ticker: cellOf(r, 'ticker'),
      shares: shares !== null && Number.isInteger(shares) && shares > 0 ? shares : null,
      cost: cost !== null && cost >= 0 ? cost : null,
      acquiredOn,
      holdUntil,
      holdFree,
      raw: Object.fromEntries(headers.map((h, j) => [h || `Column ${j + 1}`, (r[j] ?? '').trim()])),
      problems,
    };
  });
  return { rows, missingColumns: missing, headers };
}
