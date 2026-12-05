import { AlertTriangle, FileClock, Lock, Scale, Timer } from 'lucide-react';
import { CompanyLink, PageHeader, SectionCard, StatCard, StatGrid, tableClass } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getExposure } from '@/lib/data';
import { aud, int, mediumDate, pct, shortDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ShareOfBook } from './ShareOfBook';

export const dynamic = 'force-dynamic';

export default async function Exposure() {
  const d = await getExposure();
  const overs = d.groups.company.filter((g) => g.status === 'over');
  const nears = (['commodity', 'country'] as const).flatMap((k) => d.groups[k].filter((g) => g.status === 'near'));
  const owedShares = d.owed.reduce((a, o) => a + (o.sharesOwed ?? 0), 0);
  const owedValue = d.owed.reduce((a, o) => a + o.value, 0);
  const sellableById = new Map(d.liquidity.perCompany.map((p) => [p.companyId, p.value]));
  const lockedCount = d.positions.filter((p) => (sellableById.get(p.companyId) ?? 0) < p.value).length;

  return (
    <Shell orgName={d.org.name} overLimits={d.overCount} asOf={d.asOf}>
      <PageHeader title="Exposure" description={`Book A$${int(d.summary.book)} across ${d.positions.length} positions, at the ${shortDate(d.asOf)} close.`} />

      {overs.length > 0 && (
        <div role="status" className="flex gap-3 rounded-xl border border-destructive/20 bg-destructive-soft px-5 py-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-destructive">
              {overs.length} limit breach{overs.length > 1 ? 'es' : ''}
            </p>
            <p className="text-foreground/80">
              {overs.map((o) => `${o.key} ${pct(o.share)}`).join(' and ')} of book, above your {overs[0].limitPct}% per-company limit.
              {nears.map((n) => ` ${n.key} is at ${pct(n.share)}, just under your ${n.limitPct}% limit.`).join('')}
            </p>
          </div>
        </div>
      )}

      <StatGrid>
        <StatCard
          icon={Timer}
          label="Sellable in next 30 trading days"
          value={aud(d.liquidity.sellable)}
          sub={`${pct(d.liquidity.sellable / d.liquidity.book)} of book, at ${d.limits.volumeParticipationPct}% of daily volume`}
        />
        <StatCard icon={Lock} label="Locked in holds" value={aud(d.liquidity.locked)} sub={`${pct(d.liquidity.locked / d.liquidity.book)} of book; can't be sold in 30 days`} />
        <StatCard
          icon={FileClock}
          label="Owed, not yet issued"
          value={aud(owedValue)}
          sub={`${(owedShares / 1e6).toFixed(1)}M shares${d.owed[0] ? `, ${d.owed.map((o) => o.invoiceNo).join(', ')}` : ''}`}
        />
        <StatCard
          icon={Scale}
          label="Taking shares vs cash"
          value={`${d.summary.pct >= 0 ? '+' : '−'}${Math.abs(d.summary.pct * 100).toFixed(1)}%`}
          tone={d.summary.pct >= 0 ? 'good' : 'bad'}
          sub={`${aud(d.summary.cost)} of services now worth ${aud(d.summary.book)}`}
        />
      </StatGrid>

      <ShareOfBook groups={d.groups} />

      <div className="grid gap-6 xl:grid-cols-5">
        <SectionCard
          title="How fast each position could be sold"
          className="xl:col-span-3"
          footer={
            <>
              Days to sell assume you sell no more than {d.limits.volumeParticipationPct}% of the 30-day average daily volume.
              {d.limits.maxDaysToSell !== null ? ` Your limit is ${d.limits.maxDaysToSell} days.` : ''} {lockedCount} positions can&apos;t be fully sold in the next 30 trading days. Values in A$.
            </>
          }
        >
          <Table className={cn(tableClass, 'min-w-[640px]')}>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead className="text-right">Days to sell</TableHead>
                <TableHead>Hold ends</TableHead>
                <TableHead className="w-48">Sellable, 30 days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {d.positions.map((p) => {
                const sellable = sellableById.get(p.companyId) ?? 0;
                const slow = d.limits.maxDaysToSell !== null && (p.daysToSell ?? 0) > d.limits.maxDaysToSell;
                const share = p.value ? Math.min(1, sellable / p.value) : 0;
                return (
                  <TableRow key={p.companyId}>
                    <TableCell>
                      <CompanyLink id={p.companyId} name={p.company.name} />
                    </TableCell>
                    <TableCell className="text-right">{int(p.value)}</TableCell>
                    <TableCell className="text-right">
                      {slow ? <Badge variant="danger">{p.daysToSell} days</Badge> : (p.daysToSell ?? '—')}
                    </TableCell>
                    <TableCell>{p.nextHoldEnd ? mediumDate(p.nextHoldEnd) : <Badge variant="success">Free</Badge>}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <div className="h-full rounded-full bg-chart-1" style={{ width: `${share * 100}%` }} />
                        </div>
                        <span className={cn('w-20 text-right', !sellable && 'text-muted-foreground')}>{int(sellable)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter className="tabular-nums">
              <TableRow className="hover:bg-transparent">
                <TableCell className="font-semibold">Total</TableCell>
                <TableCell className="text-right font-semibold">{int(d.liquidity.book)}</TableCell>
                <TableCell colSpan={2} />
                <TableCell className="text-right font-semibold">{int(d.liquidity.sellable)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </SectionCard>

        <SectionCard title="When holds end" description="Shares that become free to sell, by date." className="xl:col-span-2">
          <ol className="divide-y">
            {d.calendar.map((e) => (
              <li key={`${e.companyId}-${e.lotNo}`} className="flex items-center gap-4 px-6 py-3 text-sm">
                <span className="flex w-14 shrink-0 flex-col items-center rounded-lg border bg-muted/40 py-1 leading-tight">
                  <span className="text-[10px] font-medium text-muted-foreground uppercase">{shortDate(e.date).split(' ')[0]}</span>
                  <span className="text-base font-semibold tabular-nums">{shortDate(e.date).split(' ')[1]}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <CompanyLink id={e.companyId} name={e.companyName} className="block truncate" />
                  <span className="text-xs text-muted-foreground">
                    {e.date.slice(0, 4)}
                    {e.lotCount > 1 ? ` · lot ${e.lotNo} of ${e.lotCount}` : ''}
                  </span>
                </span>
                <span className="font-medium tabular-nums">{aud(e.value)}</span>
              </li>
            ))}
          </ol>
        </SectionCard>
      </div>
    </Shell>
  );
}
