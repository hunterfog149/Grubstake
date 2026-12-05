import { ArrowRight, Check, Circle } from 'lucide-react';
import { tableClass } from '@/components/Page';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Deal, DealStage, Terms } from '@/lib/company';
import type { TermField } from '@/lib/calc/terms';
import { int, mediumDate, price, shortDate } from '@/lib/format';
import { cn } from '@/lib/utils';

export const stageBadge: Record<DealStage, { label: string; variant: 'success' | 'warning' | 'outline' | 'secondary' }> = {
  negotiating: { label: 'Negotiating', variant: 'outline' },
  approval: { label: 'Exchange approval', variant: 'warning' },
  active: { label: 'Active', variant: 'success' },
  closed: { label: 'Closed', variant: 'secondary' },
};

const STAGES: { id: DealStage; label: string }[] = [
  { id: 'negotiating', label: 'Terms' },
  { id: 'approval', label: 'Exchange approval' },
  { id: 'active', label: 'Drilling and issuance' },
  { id: 'closed', label: 'Closed' },
];

/** The term sheet as rows; each row lists the fields that, when changed, mark it as changed. */
function termRows(t: Terms): { label: string; fields: TermField[]; value: string }[] {
  return [
    { label: 'Program', fields: ['metres', 'budget'], value: `${int(t.metres)} m, up to A$${int(t.budget)}` },
    { label: 'Paid in shares', fields: ['sharePct'], value: `${t.sharePct}% · A$${int((t.budget * t.sharePct) / 100)}` },
    { label: 'Share price', fields: ['vwapDays', 'discountPct'], value: `${t.vwapDays}-day VWAP before each invoice${t.discountPct ? `, less ${t.discountPct}%` : ''}` },
    { label: 'Floor price', fields: ['floorPrice'], value: t.floorPrice !== null ? `A$${price(t.floorPrice)}; below it, the share part is paid in cash` : 'None' },
    { label: 'Most shares issued', fields: ['shareCapAmount'], value: t.shareCapAmount !== null ? `A$${int(t.shareCapAmount)} of shares at most` : 'No cap' },
    { label: 'Issue shares within', fields: ['issueWithinBdays'], value: `${t.issueWithinBdays} business days of invoice approval` },
    { label: 'Hold period', fields: ['holdMonths'], value: `${t.holdMonths} months from each issue` },
    { label: 'Invoicing', fields: ['invoicingBasis'], value: t.invoicingBasis === 'monthly_by_metres' ? 'Monthly, by metres drilled' : t.invoicingBasis.replace(/_/g, ' ') },
  ];
}

function StageTrack({ stage }: { stage: DealStage }) {
  const at = STAGES.findIndex((s) => s.id === stage);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs" aria-label="Deal stage">
      {STAGES.map((s, i) => {
        const done = i < at || stage === 'closed';
        const current = i === at && stage !== 'closed';
        return (
          <li key={s.id} className="flex items-center gap-2" aria-current={current ? 'step' : undefined}>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium',
                done && 'border-success/20 bg-success-soft text-success',
                current && 'border-primary/30 bg-primary/10 text-primary',
                !done && !current && 'text-muted-foreground',
              )}
            >
              {done ? <Check className="size-3" /> : <Circle className={cn('size-2', current && 'fill-current')} />}
              {s.label}
            </span>
            {i < STAGES.length - 1 && <span className="h-px w-4 bg-border" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function Meter({ label, value, of, display }: { label: string; value: number; of: number | null; display: string }) {
  const share = of ? Math.min(1, value / of) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{display}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className={cn('h-full rounded-full', share >= 0.95 ? 'bg-warning' : 'bg-chart-1')} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}

export function DealCard({ deal }: { deal: Deal }) {
  const t = deal.terms;
  const prevRows = deal.prevTerms ? termRows(deal.prevTerms) : null;
  const badge = stageBadge[deal.stage];
  const owedTotal = deal.invoices.reduce((a, i) => a + (i.approvedOn && !i.issuance ? (i.sharesOwed ?? 0) : 0), 0);
  const issuedTotal = deal.invoices.reduce((a, i) => a + (i.issuance?.shares ?? 0), 0);

  return (
    <Card id={`deal-${deal.id}`} className="scroll-mt-20 gap-0 overflow-hidden py-0">
      <div className="space-y-4 border-b px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold tracking-tight">{deal.title}</h3>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Agreement v{t.versionNo}
              {deal.versionCount > 1 && ` · ${deal.versionCount} versions`}
              {deal.signedOn ? ` · signed ${mediumDate(deal.signedOn)}` : ''}
            </p>
          </div>
          <StageTrack stage={deal.stage} />
        </div>
        {deal.stage !== 'closed' && (
          <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="font-medium">Next: </span>
              {deal.nextStep}
            </span>
          </div>
        )}
      </div>

      <div className="grid gap-0 lg:grid-cols-5">
        <div className="border-b px-6 py-5 lg:col-span-3 lg:border-r lg:border-b-0">
          <h4 className="mb-3 text-sm font-semibold">
            Terms, v{t.versionNo}
            <span className="font-normal text-muted-foreground"> · from {t.author}</span>
          </h4>
          <dl className="divide-y text-sm">
            {termRows(t).map((row, i) => {
              const changed = row.fields.some((f) => deal.changes.includes(f));
              return (
                <div key={row.label} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-3 py-2.5">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="min-w-0">
                    <span className={cn(changed && 'font-medium')}>{row.value}</span>
                    {changed && (
                      <>
                        {' '}
                        <Badge variant="outline" className="ml-1 border-primary/30 bg-primary/10 text-primary">
                          Changed in v{t.versionNo}
                        </Badge>
                        {prevRows && <div className="mt-0.5 text-xs text-muted-foreground line-through">{prevRows[i].value}</div>}
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        <div className="space-y-6 px-6 py-5 lg:col-span-2">
          {(deal.stage === 'active' || deal.stage === 'closed') && (
            <div className="space-y-4">
              <Meter
                label="Share cap used"
                value={deal.cap.used}
                of={t.shareCapAmount}
                display={t.shareCapAmount !== null ? `A$${int(deal.cap.used)} of A$${int(t.shareCapAmount)}` : `A$${int(deal.cap.used)}`}
              />
              <Meter label="Metres drilled" value={deal.cap.metres} of={t.metres} display={`${int(deal.cap.metres)} of ${int(t.metres)}`} />
            </div>
          )}

          {deal.stage === 'negotiating' && (
            <div className="space-y-2 text-sm">
              <h4 className="font-semibold">Approvals on v{t.versionNo}</h4>
              <ApprovalLine who="You" on={deal.approvedBy.you} />
              <ApprovalLine who={deal.junior} on={deal.approvedBy.them} />
              <p className="text-xs text-muted-foreground">Export for signature unlocks when both sides approve the same version.</p>
            </div>
          )}

          {deal.steps.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold">
                {deal.steps[0].exchange} approval · {deal.steps.filter((s) => s.status === 'done').length} of {deal.steps.length} done
              </h4>
              <ol className="space-y-3">
                {deal.steps.map((s) => (
                  <li key={s.id} className="flex gap-3 text-sm">
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        s.status === 'done' ? 'bg-success text-white' : 'border-2 border-foreground/70',
                      )}
                    >
                      {s.status === 'done' ? <Check className="size-3.5" /> : s.stepNo}
                    </span>
                    <span>
                      <span className="block font-medium">{s.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {s.status === 'done' ? `Done ${mediumDate(s.completedOn!)}` : s.expectedBy ? `Expected by ${mediumDate(s.expectedBy)}` : 'Pending'}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-muted-foreground">Shares count in your position only once they are issued, not when they are promised.</p>
            </div>
          )}

          {deal.history.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold">History</h4>
              <ol className="relative space-y-3 border-l pl-4 text-sm">
                {deal.history.slice(0, 6).map((h) => (
                  <li key={h.at + h.text} className="relative">
                    <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border ring-4 ring-card" aria-hidden="true" />
                    <span className="block text-xs text-muted-foreground tabular-nums">{mediumDate(h.date)}</span>
                    {h.text}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>

      {deal.invoices.length > 0 && (
        <div className="border-t">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-4 pb-2">
            <h4 className="text-sm font-semibold">Invoices and share issuance</h4>
            <span className="text-xs text-muted-foreground">
              {int(issuedTotal)} shares issued{owedTotal ? ` · ${int(owedTotal)} owed` : ''}
            </span>
          </div>
          <Table className={cn(tableClass, 'min-w-[880px]')}>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead className="text-right">Metres</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Cash</TableHead>
                <TableHead className="text-right">Share part</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Shares owed</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Hold ends</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {deal.invoices.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <div className="font-medium">{i.invoiceNo}</div>
                    <div className="text-xs text-muted-foreground">
                      {shortDate(i.periodStart)} – {mediumDate(i.periodEnd)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{int(i.metres)}</TableCell>
                  <TableCell className="text-right">{int(i.total)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{i.cash !== null ? int(i.cash) : '—'}</TableCell>
                  <TableCell className="text-right">{i.shareAmount !== null ? int(i.shareAmount) : '—'}</TableCell>
                  <TableCell className="text-right">{price(i.pricePerShare)}</TableCell>
                  <TableCell className="text-right font-medium">{i.sharesOwed !== null ? int(i.sharesOwed) : '—'}</TableCell>
                  <TableCell>
                    {i.issuance ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Badge variant={i.issuance.matchStatus === 'matched' ? 'success' : 'danger'}>{i.issuance.matchStatus === 'matched' ? 'Matched' : 'Mismatch'}</Badge>
                        <span className="text-muted-foreground">{shortDate(i.issuance.issueDate)}</span>
                      </span>
                    ) : i.approvedOn ? (
                      <Badge variant="warning">Due {shortDate(i.issueDueBy ?? i.approvedOn)}</Badge>
                    ) : (
                      <span className="text-muted-foreground">Awaiting approval</span>
                    )}
                  </TableCell>
                  <TableCell>{i.issuance ? mediumDate(i.issuance.holdUntil) : <span className="text-muted-foreground">—</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="tabular-nums">
              <TableRow className="hover:bg-transparent">
                <TableCell className="font-semibold">Total</TableCell>
                <TableCell className="text-right">{int(deal.cap.metres)}</TableCell>
                <TableCell className="text-right">{int(deal.invoices.reduce((a, i) => a + i.total, 0))}</TableCell>
                <TableCell className="text-right">{int(deal.invoices.reduce((a, i) => a + (i.cash ?? 0), 0))}</TableCell>
                <TableCell className="text-right">{int(deal.cap.used)}</TableCell>
                <TableCell />
                <TableCell className="text-right font-semibold">{int(deal.invoices.reduce((a, i) => a + (i.sharesOwed ?? 0), 0))}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
          <p className="border-t bg-muted/30 px-6 py-3 text-xs text-muted-foreground">
            Price is the {t.vwapDays}-day VWAP before each invoice{t.discountPct ? `, less ${t.discountPct}%` : ''}. Computed and frozen when the junior approves the invoice. Values in A$.
          </p>
        </div>
      )}
    </Card>
  );
}

function ApprovalLine({ who, on }: { who: string; on: string | null }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{who}</span>
      {on ? <Badge variant="success">Approved {shortDate(on)}</Badge> : <Badge variant="outline">Not yet</Badge>}
    </div>
  );
}
