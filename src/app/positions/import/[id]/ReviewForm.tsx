'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { FormError, SubmitButton } from '@/components/forms';
import { tableClass } from '@/components/Page';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { confirmImportAction, type FormState } from '../../actions';

export interface ReviewRow {
  id: string;
  rowNo: number;
  fileName: string;
  fileTicker: string;
  company: { id: string; name: string; code: string } | null;
  shares: number | null;
  cost: number | null;
  acquiredOn: string | null;
  hold: string | null;
  state: 'ready' | 'confirm' | 'blocked' | 'added';
  notes: string[];
}

const fmt = (n: number | null, digits = 0) => (n === null ? '—' : n.toLocaleString('en-AU', { minimumFractionDigits: digits, maximumFractionDigits: digits }));

const STATE: Record<ReviewRow['state'], { label: string; variant: 'success' | 'warning' | 'danger' | 'secondary' }> = {
  ready: { label: 'Ready', variant: 'success' },
  confirm: { label: 'Confirm', variant: 'warning' },
  blocked: { label: 'Blocked', variant: 'danger' },
  added: { label: 'Added', variant: 'secondary' },
};

export function ReviewForm({ importId, rows, done }: { importId: string; rows: ReviewRow[]; done: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(confirmImportAction, {});
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const count = (s: ReviewRow['state']) => rows.filter((r) => r.state === s).length;
  const toAdd = count('ready') + rows.filter((r) => r.state === 'confirm' && confirmed.has(r.id)).length;
  const toggle = (id: string) =>
    setConfirmed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="importId" value={importId} />
      <FormError message={state.error} />

      {!done && (
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant="success">{count('ready')} ready</Badge>
          <Badge variant="warning">{count('confirm')} to confirm</Badge>
          <Badge variant="danger">{count('blocked')} blocked</Badge>
        </div>
      )}

      <Card className="gap-0 overflow-hidden py-0">
        <Table className={cn(tableClass, 'min-w-[900px]')}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">Row</TableHead>
              <TableHead>In the file</TableHead>
              <TableHead>Matched to</TableHead>
              <TableHead className="text-right">Shares</TableHead>
              <TableHead className="text-right">Cost (A$)</TableHead>
              <TableHead>Acquired</TableHead>
              <TableHead>Hold</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((r) => (
              <TableRow key={r.id} className={cn(r.state === 'blocked' && 'bg-destructive-soft/40')}>
                <TableCell className="align-top text-muted-foreground">{r.rowNo}</TableCell>
                <TableCell className="align-top">
                  <div className="font-medium">{r.fileName || '—'}</div>
                  <div className="font-mono text-xs text-muted-foreground">{r.fileTicker || 'no ticker'}</div>
                </TableCell>
                <TableCell className="align-top">
                  {r.company ? (
                    <>
                      <Link href={`/companies/${r.company.id}`} className="font-medium hover:text-primary hover:underline">
                        {r.company.name}
                      </Link>
                      <div className="font-mono text-xs text-muted-foreground">{r.company.code}</div>
                    </>
                  ) : (
                    <span className="text-muted-foreground">No match</span>
                  )}
                </TableCell>
                <TableCell className="text-right align-top">{fmt(r.shares)}</TableCell>
                <TableCell className="text-right align-top">{fmt(r.cost, 2)}</TableCell>
                <TableCell className="align-top">{r.acquiredOn ?? '—'}</TableCell>
                <TableCell className="align-top">{r.hold ?? '—'}</TableCell>
                <TableCell className="max-w-72 align-top whitespace-normal">
                  <div className="flex items-center gap-2">
                    <Badge variant={STATE[r.state].variant}>{STATE[r.state].label}</Badge>
                    {r.state === 'confirm' && !done && (
                      <label className="flex items-center gap-1.5 text-sm">
                        <input type="checkbox" name="confirm" value={r.id} checked={confirmed.has(r.id)} onChange={() => toggle(r.id)} className="size-4 accent-[var(--primary)]" />
                        Add this row
                      </label>
                    )}
                  </div>
                  {r.notes.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                      {r.notes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {!done && (
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pendingText="Adding…">{toAdd ? `Add ${toAdd} row${toAdd === 1 ? '' : 's'} to positions` : 'Add rows to positions'}</SubmitButton>
          <p className="text-sm text-muted-foreground">Blocked rows are left out. Each added row becomes a lot that traces back to this file and row.</p>
        </div>
      )}
    </form>
  );
}
