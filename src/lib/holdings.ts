/**
 * Writes to the position ledger (spec, Data entry paths): spreadsheet import (1.2), a holding added by hand
 * (a one-row import), and sale entry. Positions are never typed in: each of these appends ledger entries,
 * and ledger_entries is append-only (a database trigger rejects edits).
 *
 * Every function runs as the one seeded contractor until sign-in lands (README, Next); the server actions
 * that call these must check the signed-in organization once it does.
 */
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, schema as s } from '@/db/client';
import { classifyRow, type CompanyRef } from './calc/importMatch';
import { buildLots, freeShares, type LedgerRow } from './calc/positions';
import { dec, round2, round6, type ISODate } from './calc/util';
import { getAsOf, getContractor, saleFees } from './data';
import type { ParsedRow } from './import/parse';

const num = (v: string | null | undefined) => (v === null || v === undefined ? null : Number(v));
const today = (): ISODate => new Date().toISOString().slice(0, 10);

export class InputError extends Error {}

type RowStatus = (typeof s.importRowStatus.enumValues)[number];

async function companyRefs() {
  const rows = await db.select().from(s.companies);
  return rows.map((c): CompanyRef & { row: typeof c } => ({ id: c.id, name: c.name, ticker: c.ticker, exchange: c.exchange, row: c }));
}

// ---------- Spreadsheet import ----------

/** Saves an uploaded sheet for review: each row is matched to a listed company (#31) but nothing reaches the ledger yet. */
export async function createImport(filename: string, rows: ParsedRow[]): Promise<string> {
  if (rows.length === 0) throw new InputError('The sheet has a header row but no positions under it.');
  const org = await getContractor();
  const companies = await companyRefs();
  return db.transaction(async (tx) => {
    const [imp] = await tx.insert(s.imports).values({ orgId: org.id, filename: filename || 'Pasted positions', uploadedAt: new Date(), status: 'reviewing' }).returning();
    await tx.insert(s.importRows).values(
      rows.map((r) => {
        const c = classifyRow(r, companies);
        // An unreadable cell blocks the row like a missing one.
        const status: RowStatus = c.status === 'no_match' ? 'no_match' : r.problems.length ? 'missing_field' : c.status;
        return {
          importId: imp.id,
          rowNo: r.rowNo,
          raw: { ...r.raw, _name: r.name, _ticker: r.ticker, _holdFree: r.holdFree, _problems: r.problems },
          companyId: c.company?.id ?? null,
          shares: r.shares,
          costAmount: r.cost !== null ? String(r.cost) : null,
          acquiredOn: r.acquiredOn,
          holdUntil: r.holdUntil,
          matchStatus: status,
        };
      }),
    );
    return imp.id;
  });
}

/** An import with each row's match, what is missing, and whether it looks like a position already in the ledger. */
export async function getImport(importId: string) {
  const org = await getContractor();
  const [imp] = await db.select().from(s.imports).where(and(eq(s.imports.id, importId), eq(s.imports.orgId, org.id)));
  if (!imp) return null;
  const rows = await db.select({ row: s.importRows, company: s.companies }).from(s.importRows).leftJoin(s.companies, eq(s.importRows.companyId, s.companies.id)).where(eq(s.importRows.importId, importId)).orderBy(s.importRows.rowNo);
  const companyIds = rows.flatMap((r) => (r.company ? [r.company.id] : []));
  const existing = companyIds.length
    ? await db
        .select()
        .from(s.ledgerEntries)
        .where(and(eq(s.ledgerEntries.orgId, org.id), inArray(s.ledgerEntries.companyId, companyIds), eq(s.ledgerEntries.entryType, 'imported')))
    : [];
  const uploadedOn = imp.uploadedAt.toISOString().slice(0, 10);

  return {
    import: imp,
    uploadedOn,
    rows: rows.map(({ row, company }) => {
      const raw = row.raw as Record<string, unknown>;
      const holdFree = raw._holdFree === true;
      const problems = (raw._problems as string[] | undefined) ?? [];
      const fileCells = Object.fromEntries(Object.entries(raw).filter(([k]) => !k.startsWith('_'))) as Record<string, string>;
      const missing = [row.shares === null ? 'shares' : null, row.costAmount === null ? 'cost' : null, !row.holdUntil && !holdFree ? 'hold date (or "free")' : null].filter((x): x is string => x !== null);
      const duplicate =
        !!company &&
        row.matchStatus !== 'imported' &&
        existing.some((e) => e.companyId === company.id && e.shares === row.shares && (!row.acquiredOn || e.entryDate === row.acquiredOn) && e.sourceId !== row.id);
      return {
        id: row.id,
        rowNo: row.rowNo,
        status: row.matchStatus,
        company,
        fileName: String(raw._name ?? ''),
        fileTicker: String(raw._ticker ?? ''),
        fileCells,
        shares: row.shares,
        cost: num(row.costAmount),
        acquiredOn: row.acquiredOn,
        holdUntil: row.holdUntil,
        holdFree,
        problems,
        missing,
        duplicate,
      };
    }),
  };
}

export type ImportReview = NonNullable<Awaited<ReturnType<typeof getImport>>>;

/** Whether a row needs the user to tick it: a doubtful match, or a lot that looks like one already in the ledger. */
export const needsConfirming = (status: RowStatus, duplicate: boolean) => status === 'needs_confirm' || (status === 'matched' && duplicate);

/** Rows that can go to the ledger: clean matches, and rows needing confirmation that the user ticked. */
export const importable = (status: RowStatus, duplicate: boolean, confirmed: boolean) =>
  (status === 'matched' && !duplicate) || (needsConfirming(status, duplicate) && confirmed);

/** Adds the importable rows to the ledger, one `imported` entry each. Blocked rows stay in the import, untouched. */
export async function confirmImport(importId: string, confirmedRowIds: string[]): Promise<number> {
  const review = await getImport(importId);
  if (!review) throw new InputError('That import no longer exists.');
  if (review.import.status === 'imported') throw new InputError('This import has already been added to your positions.');
  const org = await getContractor();
  const picked = review.rows.filter((r) => importable(r.status, r.duplicate, confirmedRowIds.includes(r.id)));
  if (picked.length === 0) throw new InputError('No rows are ready to add. Confirm at least one row, or fix the file and upload it again.');

  await db.transaction(async (tx) => {
    for (const r of picked) {
      await tx.insert(s.ledgerEntries).values({
        orgId: org.id,
        companyId: r.company!.id,
        entryType: 'imported',
        entryDate: r.acquiredOn ?? review.uploadedOn,
        shares: r.shares!,
        price: String(round6(dec(r.cost!).div(r.shares!))),
        costAmount: String(r.cost),
        holdUntil: r.holdFree ? null : r.holdUntil,
        sourceType: 'import_row',
        sourceId: r.id,
      });
    }
    await tx.update(s.importRows).set({ matchStatus: 'imported' }).where(inArray(s.importRows.id, picked.map((r) => r.id)));
    await tx.update(s.imports).set({ status: 'imported' }).where(eq(s.imports.id, importId));
  });
  return picked.length;
}

// ---------- A holding added by hand ----------

export interface HoldingInput {
  companyId: string;
  shares: number;
  cost: number; // A$, the value of the services paid in these shares
  acquiredOn: ISODate;
  holdUntil: ISODate | null; // null: already free to sell
}

/** A one-row import typed into a form: same records as a spreadsheet row, so the lot traces back to it. */
export async function addHolding(input: HoldingInput): Promise<void> {
  const org = await getContractor();
  const [company] = await db.select().from(s.companies).where(eq(s.companies.id, input.companyId));
  if (!company) throw new InputError('Choose a listed company.');
  if (input.holdUntil && input.holdUntil < input.acquiredOn) throw new InputError('The hold ends before the shares were acquired.');
  await db.transaction(async (tx) => {
    const [imp] = await tx.insert(s.imports).values({ orgId: org.id, filename: 'Added by hand', uploadedAt: new Date(), status: 'imported' }).returning();
    const [row] = await tx
      .insert(s.importRows)
      .values({
        importId: imp.id,
        rowNo: 1,
        raw: { company: `${company.exchange}:${company.ticker}`, shares: input.shares, cost: input.cost, acquired: input.acquiredOn, hold: input.holdUntil ?? 'free' },
        companyId: company.id,
        shares: input.shares,
        costAmount: String(input.cost),
        acquiredOn: input.acquiredOn,
        holdUntil: input.holdUntil,
        matchStatus: 'imported',
      })
      .returning();
    await tx.insert(s.ledgerEntries).values({
      orgId: org.id,
      companyId: company.id,
      entryType: 'imported',
      entryDate: input.acquiredOn,
      shares: input.shares,
      price: String(round6(dec(input.cost).div(input.shares))),
      costAmount: String(input.cost),
      holdUntil: input.holdUntil,
      sourceType: 'import_row',
      sourceId: row.id,
    });
  });
}

// ---------- Sales ----------

export interface SaleInput {
  companyId: string;
  tradeDate: ISODate;
  shares: number;
  price: number; // A$ per share
  fees: number; // A$
}

async function ledgerRows(orgId: string, companyId: string): Promise<LedgerRow[]> {
  const entries = await db.select().from(s.ledgerEntries).where(and(eq(s.ledgerEntries.orgId, orgId), eq(s.ledgerEntries.companyId, companyId))).orderBy(desc(s.ledgerEntries.entryDate));
  const fees = await saleFees(entries);
  return entries.map((e) => ({ id: e.id, companyId: e.companyId, entryType: e.entryType, entryDate: e.entryDate, shares: e.shares, price: num(e.price), costAmount: num(e.costAmount), holdUntil: e.holdUntil, fees: fees.get(e.id) }));
}

/** Shares of a company free to sell on a date: lots held by then whose hold ended before it. */
export async function freeToSell(companyId: string, on: ISODate): Promise<number> {
  const org = await getContractor();
  const rows = await ledgerRows(org.id, companyId);
  return freeShares(buildLots(rows.filter((r) => r.entryDate <= on)).lots, on);
}

/**
 * Records a sale (sales row plus a negative `sold` ledger entry). Refuses to sell more than the shares free
 * of holds on the trade date, or a sale that would leave a later entry selling shares no longer held.
 * Returns the realized gain (#12), FIFO against the oldest lots.
 */
export async function recordSale(input: SaleInput): Promise<{ realizedGain: number }> {
  const org = await getContractor();
  if (input.tradeDate > today()) throw new InputError('The trade date is in the future.');
  const rows = await ledgerRows(org.id, input.companyId);
  if (rows.length === 0) throw new InputError('You hold no shares in that company.');
  const free = freeShares(buildLots(rows.filter((r) => r.entryDate <= input.tradeDate)).lots, input.tradeDate);
  if (input.shares > free) throw new InputError(`Only ${free.toLocaleString('en-AU')} shares were free to sell on that date; the rest were still in a hold or not yet held.`);

  const probe: LedgerRow = { id: 'new-sale', companyId: input.companyId, entryType: 'sold', entryDate: input.tradeDate, shares: -input.shares, price: input.price, costAmount: null, holdUntil: null, fees: input.fees };
  let realizedGain: number;
  try {
    const result = buildLots([...rows, probe]);
    realizedGain = result.sales.find((x) => x.sourceId === 'new-sale')!.realizedGain;
  } catch {
    throw new InputError('That sale would leave a later sale in the ledger selling shares you no longer held.');
  }

  await db.transaction(async (tx) => {
    const [sale] = await tx
      .insert(s.sales)
      .values({ orgId: org.id, companyId: input.companyId, tradeDate: input.tradeDate, shares: input.shares, price: String(input.price), fees: String(round2(input.fees)) })
      .returning();
    await tx.insert(s.ledgerEntries).values({
      orgId: org.id,
      companyId: input.companyId,
      entryType: 'sold',
      entryDate: input.tradeDate,
      shares: -input.shares,
      price: String(input.price),
      sourceType: 'sale',
      sourceId: sale.id,
    });
  });
  return { realizedGain };
}

/** Companies for the holding form's picker, and the held ones with shares free to sell today, for the sale form. */
export async function formOptions() {
  const org = await getContractor();
  const asOf = await getAsOf();
  const companies = (await db.select().from(s.companies)).sort((a, b) => a.name.localeCompare(b.name));
  const held: { id: string; name: string; ticker: string; exchange: string; shares: number; free: number }[] = [];
  for (const c of companies) {
    const rows = await ledgerRows(org.id, c.id);
    if (!rows.length) continue;
    const lots = buildLots(rows).lots;
    const shares = lots.reduce((a, l) => a + l.shares, 0);
    if (shares > 0) held.push({ id: c.id, name: c.name, ticker: c.ticker, exchange: c.exchange, shares, free: freeShares(lots, today() > asOf ? today() : asOf) });
  }
  return { org, asOf, today: today(), companies: companies.map((c) => ({ id: c.id, name: c.name, ticker: c.ticker, exchange: c.exchange, currency: c.currency })), held };
}
