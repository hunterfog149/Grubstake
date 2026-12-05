'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Field, FieldInput, FormError, Select, SubmitButton } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { parseNumber } from '@/lib/import/parse';
import { addHoldingAction, type FormState } from '../actions';

interface CompanyOption {
  id: string;
  name: string;
  ticker: string;
  exchange: string;
}

export function HoldingForm({ companies, defaultCompanyId, today }: { companies: CompanyOption[]; defaultCompanyId?: string; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(addHoldingAction, {});
  const v = state.values ?? {};
  const f = state.fields ?? {};
  const [free, setFree] = useState(v.free === 'on');
  const [shares, setShares] = useState(v.shares ?? '');
  const [cost, setCost] = useState(v.cost ?? '');
  const s = parseNumber(shares);
  const c = parseNumber(cost);
  const perShare = s && c !== null && s > 0 ? c / s : null;

  return (
    <form action={action} className="grid gap-5" noValidate>
      <FormError message={state.error} />
      <Field id="companyId" label="Company" error={f.companyId} hint="The listed company that issued the shares.">
        <Select id="companyId" error={f.companyId} defaultValue={v.companyId ?? defaultCompanyId ?? ''} required>
          <option value="" disabled>
            Choose a company
          </option>
          {companies.map((co) => (
            <option key={co.id} value={co.id}>
              {co.name} · {co.exchange}:{co.ticker}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="shares" label="Shares" error={f.shares}>
          <FieldInput id="shares" inputMode="numeric" placeholder="1,400,000" value={shares} onChange={(e) => setShares(e.target.value)} error={f.shares} required />
        </Field>
        <Field id="cost" label="Cost basis (A$)" error={f.cost} hint={perShare !== null ? `A$${perShare.toFixed(6).replace(/0{1,3}$/, '')} per share` : 'The value of the services you were paid in these shares.'}>
          <FieldInput id="cost" inputMode="decimal" placeholder="210,000" value={cost} onChange={(e) => setCost(e.target.value)} error={f.cost} hint required />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="acquiredOn" label="Acquired on" error={f.acquiredOn} hint="The issue date on the registry statement.">
          <FieldInput id="acquiredOn" type="date" max={today} defaultValue={v.acquiredOn} error={f.acquiredOn} hint required />
        </Field>
        <Field id="holdUntil" label="Hold ends" error={f.holdUntil} hint="Shares can be sold from the day after.">
          <FieldInput id="holdUntil" type="date" defaultValue={v.holdUntil} disabled={free} error={f.holdUntil} hint />
          <label className="mt-1 flex items-center gap-2 text-sm">
            <input type="checkbox" name="free" checked={free} onChange={(e) => setFree(e.target.checked)} className="size-4 accent-[var(--primary)]" />
            Already free to sell
          </label>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t pt-5">
        <SubmitButton pendingText="Adding…">Add holding</SubmitButton>
        <Button variant="ghost" asChild>
          <Link href="/positions">Cancel</Link>
        </Button>
        <p className="text-xs text-muted-foreground sm:ml-auto">Recorded as an imported lot, so it traces back to this entry.</p>
      </div>
    </form>
  );
}
