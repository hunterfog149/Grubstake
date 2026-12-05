'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { addHolding, confirmImport, createImport, InputError, recordSale } from '@/lib/holdings';
import { parseDate, parseNumber, parseSheet, type Field } from '@/lib/import/parse';

// Sign-in is not built yet (README, Next): these run as the one seeded contractor. Once it is, each action
// must check the signed-in user's organization before writing, since server actions accept direct POSTs.

export interface FormState {
  error?: string;
  fields?: Record<string, string>; // per-field messages
  values?: Record<string, string>; // what was submitted, to refill the form
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

function wholeShares(raw: string, fields: Record<string, string>, key = 'shares') {
  const n = parseNumber(raw);
  if (n === null || !Number.isInteger(n) || n <= 0) fields[key] = 'Enter a whole number of shares above zero.';
  return n ?? 0;
}

function amount(raw: string, fields: Record<string, string>, key: string, label: string, allowZero = true) {
  const n = parseNumber(raw);
  if (n === null || n < 0 || (!allowZero && n === 0)) fields[key] = `Enter ${label}.`;
  else if (key !== 'price' && /\.\d{3,}$/.test(raw.replace(/[^0-9.]/g, ''))) fields[key] = 'Use at most 2 decimal places.';
  else if (key === 'price' && /\.\d{7,}$/.test(raw.replace(/[^0-9.]/g, ''))) fields[key] = 'Use at most 6 decimal places.';
  return n ?? 0;
}

export async function addHoldingAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = { companyId: text(fd, 'companyId'), shares: text(fd, 'shares'), cost: text(fd, 'cost'), acquiredOn: text(fd, 'acquiredOn'), holdUntil: text(fd, 'holdUntil'), free: text(fd, 'free') };
  const fields: Record<string, string> = {};
  if (!UUID.test(values.companyId)) fields.companyId = 'Choose a company.';
  const shares = wholeShares(values.shares, fields);
  const cost = amount(values.cost, fields, 'cost', 'the cost in A$');
  const acquiredOn = parseDate(values.acquiredOn);
  if (!acquiredOn) fields.acquiredOn = 'Enter the date the shares were issued to you.';
  const free = values.free === 'on';
  const holdUntil = free ? null : parseDate(values.holdUntil);
  if (!free && !holdUntil) fields.holdUntil = 'Enter the date the hold ends, or tick "Already free to sell".';
  if (Object.keys(fields).length) return { error: 'Check the highlighted fields.', fields, values };

  try {
    await addHolding({ companyId: values.companyId, shares, cost, acquiredOn: acquiredOn!, holdUntil });
  } catch (e) {
    if (e instanceof InputError) return { error: e.message, values };
    throw e;
  }
  revalidatePath('/', 'layout');
  redirect(`/companies/${values.companyId}?tab=position&done=holding`);
}

export async function recordSaleAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = { companyId: text(fd, 'companyId'), tradeDate: text(fd, 'tradeDate'), shares: text(fd, 'shares'), price: text(fd, 'price'), fees: text(fd, 'fees') || '0' };
  const fields: Record<string, string> = {};
  if (!UUID.test(values.companyId)) fields.companyId = 'Choose a position.';
  const tradeDate = parseDate(values.tradeDate);
  if (!tradeDate) fields.tradeDate = 'Enter the trade date from the broker note.';
  const shares = wholeShares(values.shares, fields);
  const price = amount(values.price, fields, 'price', 'the price per share in A$', false);
  const fees = amount(values.fees, fields, 'fees', 'the fees in A$ (0 if none)');
  if (Object.keys(fields).length) return { error: 'Check the highlighted fields.', fields, values };

  try {
    await recordSale({ companyId: values.companyId, tradeDate: tradeDate!, shares, price, fees });
  } catch (e) {
    if (e instanceof InputError) return { error: e.message, values };
    throw e;
  }
  revalidatePath('/', 'layout');
  redirect(`/companies/${values.companyId}?tab=position&done=sale`);
}

const FIELD_LABEL: Record<Field, string> = { name: 'Name', ticker: 'Ticker', shares: 'Shares', cost: 'Cost', acquired: 'Acquired', hold: 'Hold until' };

export async function createImportAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const sheet = String(fd.get('sheet') ?? '');
  const filename = text(fd, 'filename');
  const values = { sheet, filename };
  if (!sheet.trim()) return { error: 'Choose a CSV file or paste the cells from your spreadsheet, including the header row.', values };
  const { rows, missingColumns } = parseSheet(sheet);
  if (missingColumns.length) {
    return { error: `The header row needs these columns: ${missingColumns.map((f) => FIELD_LABEL[f]).join(', ')}. Rename the columns or start from the template.`, values };
  }
  if (rows.length > 500) return { error: 'That is more than 500 rows. Split the sheet and import it in parts.', values };

  let id: string;
  try {
    id = await createImport(filename, rows);
  } catch (e) {
    if (e instanceof InputError) return { error: e.message, values };
    throw e;
  }
  redirect(`/positions/import/${id}`);
}

export async function confirmImportAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const importId = text(fd, 'importId');
  if (!UUID.test(importId)) return { error: 'That import no longer exists.' };
  let added: number;
  try {
    added = await confirmImport(importId, fd.getAll('confirm').map(String));
  } catch (e) {
    if (e instanceof InputError) return { error: e.message };
    throw e;
  }
  revalidatePath('/', 'layout');
  redirect(`/positions?imported=${added}`);
}
