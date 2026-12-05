'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Field, FieldInput, FormError, Select, SubmitButton } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { parseNumber } from '@/lib/import/parse';
import { recordSaleAction, type FormState } from '../actions';

interface HeldOption {
  id: string;
  name: string;
  ticker: string;
  exchange: string;
  shares: number;
  free: number;
}

const fmt = (n: number) => n.toLocaleString('en-AU');

export function SaleForm({ held, defaultCompanyId, today }: { held: HeldOption[]; defaultCompanyId?: string; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(recordSaleAction, {});
  const v = state.values ?? {};
  const f = state.fields ?? {};
  const [companyId, setCompanyId] = useState(v.companyId ?? defaultCompanyId ?? held[0]?.id ?? '');
  const [shares, setShares] = useState(v.shares ?? '');
  const [price, setPrice] = useState(v.price ?? '');
  const [fees, setFees] = useState(v.fees ?? '0');
  const pos = held.find((h) => h.id === companyId);
  const n = parseNumber(shares);
  const p = parseNumber(price);
  const fe = parseNumber(fees) ?? 0;
  const proceeds = n && p ? n * p - fe : null;

  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormError message={state.error} />
      <Field id="companyId" label="Position" error={f.companyId}>
        <Select id="companyId" value={companyId} onChange={(e) => setCompanyId(e.target.value)} error={f.companyId}>
          {held.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name} · {h.exchange}:{h.ticker}
            </option>
          ))}
        </Select>
      </Field>
      {pos && (
        <p className="-mt-2 text-sm text-muted-foreground">
          You hold {fmt(pos.shares)} shares; {pos.free === pos.shares ? 'all are' : `${fmt(pos.free)} are`} free to sell today.{' '}
          {pos.free > 0 && (
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => setShares(String(pos.free))}>
              Sell all free shares
            </button>
          )}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="tradeDate" label="Trade date" error={f.tradeDate}>
          <FieldInput id="tradeDate" type="date" max={today} defaultValue={v.tradeDate ?? today} error={f.tradeDate} required />
        </Field>
        <Field id="shares" label="Shares sold" error={f.shares}>
          <FieldInput id="shares" inputMode="numeric" placeholder="900,000" value={shares} onChange={(e) => setShares(e.target.value)} error={f.shares} required />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="price" label="Price per share (A$)" error={f.price} hint="As on the broker note. Convert C$ sales at the trade date's rate.">
          <FieldInput id="price" inputMode="decimal" placeholder="0.190" value={price} onChange={(e) => setPrice(e.target.value)} error={f.price} hint required />
        </Field>
        <Field id="fees" label="Brokerage and fees (A$)" error={f.fees}>
          <FieldInput id="fees" inputMode="decimal" value={fees} onChange={(e) => setFees(e.target.value)} error={f.fees} />
        </Field>
      </div>

      {proceeds !== null && (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm tabular-nums">
          Proceeds <span className="font-semibold">A${proceeds.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="text-muted-foreground"> · the realized gain is worked out against your oldest lots first and shown in the ledger.</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t pt-5">
        <SubmitButton pendingText="Recording…">Record sale</SubmitButton>
        <Button variant="ghost" asChild>
          <Link href={companyId ? `/companies/${companyId}?tab=position` : '/positions'}>Cancel</Link>
        </Button>
        <p className="text-xs text-muted-foreground sm:ml-auto">Attaching the broker note comes with document uploads.</p>
      </div>
    </form>
  );
}
