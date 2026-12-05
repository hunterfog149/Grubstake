import { ArrowRight, Check, Circle } from 'lucide-react';
import { tableClass } from '@/components/Page';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Deal, DealStage, Terms } from '@/lib/company';
import type { TermField } from '@/lib/calc/terms';
import { int, mediumDate, pct, price, shortDate } from '@/lib/format';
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

const ccySign = (c: string) => (c === 'AUD' ? 'A$' : c === 'CAD' ? 'C$' : `${c} `);
const ITEM: Record<string, string> = { mobilisation: 'Mobilisation', standby: 'Standby', consumables: 'Consumables', gst: 'GST' };
const HOLD: Record<string, string> = { statutory: 'Statutory hold', voluntary_escrow: 'Voluntary escrow', none: 'No hold' };
const FAILURE: Record<string, string> = { pay_cash: 'Share part paid in cash', defer: 'Shares stay owed until they can be issued', terminate: 'Either side can end the agreement' };

type Row = { label: string; fields: TermField[]; value: React.ReactNode; text: string };
type Section = { title: string; rows: Row[] };
const row = (label: string, fields: TermField[], text: string, value?: React.ReactNode): Row => ({ label, fields, text, value: value ?? text });

function capText(t: Terms, ic: string): string {
  const caps = [
    t.shareCapAmount !== null ? `${ic}${int(t.shareCapAmount)} of shares` : null,
    t.shareCapShares !== null ? `${int(t.shareCapShares)} shares` : null,
    t.shareCapPctIssued !== null ? `${t.shareCapPctIssued}% of shares on issue` : null,
  ].filter((c): c is string => c !== null);
  if (caps.length === 0) return 'No cap';
  return caps.length === 1 ? `${caps[0]} at most` : `${caps.join(' or ')}, whichever is lower`;
}

/** The term sheet in the order the agreement reads. Each row names the fields that mark it as changed (#29). */
function termSections(t: Terms, shareCurrency: string): Section[] {
  const ic = ccySign(t.invoiceCurrency);
  const basis =
    t.pricingBasis === 'fixed'
      ? `Fixed at ${ccySign(shareCurrency)}${price(t.fixedPrice)}`
      : `${t.pricingBasis === 'close' ? 'Last close' : `${t.vwapDays}-day VWAP`} before the ${t.pricingAnchor === 'invoice_date' ? 'invoice date' : 'day the invoice is approved'}${t.discountPct ? `, less ${t.discountPct}%` : ''}`;
  const schedule = [t.startDate ? `Starts ${mediumDate(t.startDate)}` : null, t.expectedMonths ? `about ${t.expectedMonths} months` : null].filter(Boolean).join(', ');
  return [
    {
      title: 'Program and schedule',
      rows: [
        row('Program', ['metres', 'budget'], `${int(t.metres)} m, up to ${ic}${int(t.budget)}`),
        row('Schedule', ['startDate', 'expectedMonths'], schedule || 'Not set'),
        row('Minimum metres', ['minMetres'], t.minMetres ? `${int(t.minMetres)} m committed` : 'None'),
      ],
    },
    {
      title: 'Payment split',
      rows: [
        row('Paid in shares', ['sharePct'], `${t.sharePct}% of share-eligible amounts · up to ${ic}${int((t.budget * t.sharePct) / 100)}`),
        row(
          'Always paid in cash',
          ['cashOnlyItems'],
          t.cashOnlyItems.map((i) => ITEM[i] ?? i).join(', ') || 'Nothing',
          t.cashOnlyItems.length ? (
            <span className="flex flex-wrap gap-1.5">
              {t.cashOnlyItems.map((i) => (
                <Badge key={i} variant="secondary">
                  {ITEM[i] ?? i}
                </Badge>
              ))}
            </span>
          ) : (
            'Nothing'
          ),
        ),
        row('Cash part due', ['cashPaymentDays', 'lateInterestPct'], `${t.cashPaymentDays} days from invoice approval${t.lateInterestPct ? `; ${t.lateInterestPct}% a year on late payments` : ''}`),
        row(
          'Currency',
          ['invoiceCurrency', 'fxBasis', 'fxFixedRate'],
          t.invoiceCurrency === shareCurrency
            ? `Invoiced in ${ic}, the shares' currency`
            : `Invoiced in ${ic}; converted to ${ccySign(shareCurrency)} ${t.fxBasis === 'fixed' ? `at a fixed ${t.fxFixedRate}` : 'at the rate on the pricing date'}`,
        ),
        row('Invoicing', ['invoicingBasis'], t.invoicingBasis === 'monthly_by_metres' ? 'Monthly, by metres drilled' : t.invoicingBasis.replace(/_/g, ' ')),
      ],
    },
    {
      title: 'Share price',
      rows: [
        row('Price', ['pricingBasis', 'pricingAnchor', 'fixedPrice', 'vwapDays', 'discountPct'], basis),
        ...(t.pricingBasis === 'fixed' ? [] : [row('Floor price', ['floorPrice'], t.floorPrice !== null ? `${ccySign(shareCurrency)}${price(t.floorPrice)}; below it, the share part is paid in cash` : 'None')]),
      ],
    },
    {
      title: 'Limits',
      rows: [
        row('Most shares issued', ['shareCapAmount', 'shareCapShares', 'shareCapPctIssued'], capText(t, ic)),
      ],
    },
    {
      title: 'Issuance and hold',
      rows: [
        row(
          'Invoice approval',
          ['approvalWithinBdays', 'deemedApproval'],
          t.approvalWithinBdays !== null ? `Within ${t.approvalWithinBdays} business days${t.deemedApproval ? '; deemed approved after that' : ''}` : 'No deadline',
        ),
        row('Issue shares within', ['issueWithinBdays'], `${t.issueWithinBdays} business days of approval`),
        row('Hold', ['holdType', 'holdMonths'], t.holdType === 'none' ? 'None; free to sell once issued' : `${HOLD[t.holdType]}, ${t.holdMonths} months from each issue`),
        row('Shares issued to', ['shareRecipient'], t.shareRecipient ?? 'You'),
      ],
    },
    {
      title: 'Conditions and fallback',
      rows: [
        row(
          'Conditions',
          ['requiresShareholderApproval', 'requiresExchangeAcceptance'],
          [t.requiresShareholderApproval ? 'Shareholder approval' : null, t.requiresExchangeAcceptance ? 'Exchange acceptance' : null].filter(Boolean).join(' and ') || 'None',
        ),
        row('If shares can\'t be issued', ['issueFailure', 'issueFailureCashBdays'], `${FAILURE[t.issueFailure]}${t.issueFailure === 'pay_cash' && t.issueFailureCashBdays ? ` within ${t.issueFailureCashBdays} business days` : ''}`),
      ],
    },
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
  const prevRows = deal.prevTerms ? new Map(termSections(deal.prevTerms, deal.shareCurrency).flatMap((x) => x.rows.map((r) => [r.label, r.text] as const))) : null;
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
          <div className="space-y-5">
            {termSections(t, deal.shareCurrency).map((section) => (
              <div key={section.title}>
                <h5 className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{section.title}</h5>
                <dl className="divide-y text-sm">
                  {section.rows.map((r) => {
                    const changed = r.fields.some((f) => deal.changes.includes(f));
                    const was = prevRows?.get(r.label);
                    return (
                      <div key={r.label} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-3 py-2.5">
                        <dt className="text-muted-foreground">{r.label}</dt>
                        <dd className="min-w-0">
                          <span className={cn(changed && 'font-medium')}>{r.value}</span>
                          {changed && (
                            <>
                              {' '}
                              <Badge variant="outline" className="ml-1 border-primary/30 bg-primary/10 text-primary">
                                Changed in v{t.versionNo}
                              </Badge>
                              {was && was !== r.text && <div className="mt-0.5 text-xs text-muted-foreground line-through">{was}</div>}
                            </>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            ))}
          </div>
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

          {deal.milestones.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold">
                Milestones · {deal.milestones.filter((m) => m.status === 'met').length} of {deal.milestones.length} met
              </h4>
              <ol className="space-y-2.5 text-sm">
                {deal.milestones.map((m) => (
                  <li key={m.seq} className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block">{m.title}</span>
                      <span className="text-xs text-muted-foreground">{m.dueBy ? `Due ${mediumDate(m.dueBy)}` : 'No date'}</span>
                    </span>
                    {m.status === 'met' ? (
                      <Badge variant="success">Met {m.metOn ? shortDate(m.metOn) : ''}</Badge>
                    ) : m.status === 'waived' ? (
                      <Badge variant="secondary">Waived</Badge>
                    ) : m.overdue ? (
                      <Badge variant="danger">Overdue</Badge>
                    ) : (
                      <Badge variant="outline">Pending</Badge>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {deal.stage !== 'closed' && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">{deal.exchange} checks</h4>
              <ul className="space-y-2 text-sm">
                {deal.checks.capShares !== null && deal.checks.capPctIssued !== null && deal.checks.capacityShares !== null && (
                  <CheckLine ok={deal.checks.capShares <= deal.checks.capacityShares}>
                    The cap is about {int(deal.checks.capShares)} shares at today&apos;s price, {pct(deal.checks.capPctIssued)} of shares on issue
                    {deal.checks.capShares <= deal.checks.capacityShares ? ', inside a 15% placement capacity.' : ', above a 15% placement capacity: shareholder approval likely needed.'}
                  </CheckLine>
                )}
                {t.pricingBasis !== 'fixed' && (
                  <CheckLine ok={deal.checks.discountOk}>
                    {t.discountPct}% discount{deal.checks.discountOk ? ', within the usual 25% maximum.' : ', above the usual 25% maximum.'}
                  </CheckLine>
                )}
                <CheckLine ok={t.holdType !== 'statutory'}>
                  {t.holdType === 'statutory'
                    ? 'Statutory hold: confirm the period for this exchange with counsel.'
                    : t.holdType === 'none'
                      ? 'No hold on the shares.'
                      : `Voluntary escrow of ${t.holdMonths} months; confirm it is intended.`}
                </CheckLine>
              </ul>
              <p className="text-xs text-muted-foreground">Prompts for review, not legal advice.</p>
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
                  <TableCell className="text-right">
                    {int(i.total)}
                    {i.shareEligible !== null && i.shareEligible < i.total && <div className="text-xs text-muted-foreground">{int(i.total - i.shareEligible)} cash-only</div>}
                  </TableCell>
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
                      <span className="inline-flex items-center gap-1.5">
                        <Badge variant="warning">Due {shortDate(i.issueDueBy ?? i.approvedOn)}</Badge>
                        {i.deemedApproved && <Badge variant="outline">Deemed approved</Badge>}
                      </span>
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
            Price: {termSections(t, deal.shareCurrency)[2].rows[0].text.replace(/^./, (c) => c.toLowerCase())}. Computed and frozen when the invoice is approved, with the terms version that applied. Values in A$.
          </p>
        </div>
      )}
    </Card>
  );
}

function CheckLine({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className={cn('mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold', ok ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')} aria-label={ok ? 'Passes' : 'Check'}>
        {ok ? <Check className="size-3" /> : '!'}
      </span>
      <span>{children}</span>
    </li>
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
