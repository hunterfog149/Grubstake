import Link from 'next/link';
import { AlertTriangle, Briefcase, FileClock, Inbox, LockOpen, Newspaper, ShieldAlert, TrendingDown, type LucideIcon } from 'lucide-react';
import { CompanyCell, PageHeader, SectionCard, StatCard, StatGrid, tableClass } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getDealDesk } from '@/lib/data';
import { aud, audSigned, int, pct, shortDate } from '@/lib/format';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const dimLabel: Record<string, string> = { company: 'per company', commodity: 'per commodity', country: 'per country' };

const alertStyle: Record<string, { icon: LucideIcon; tone: string; label: string }> = {
  limit: { icon: AlertTriangle, tone: 'bg-destructive-soft text-destructive', label: 'Limit' },
  hold: { icon: LockOpen, tone: 'bg-muted text-foreground', label: 'Hold' },
  price: { icon: TrendingDown, tone: 'bg-warning-soft text-warning', label: 'Price' },
  issuance_due: { icon: FileClock, tone: 'bg-warning-soft text-warning', label: 'Issuance' },
  news: { icon: Newspaper, tone: 'bg-muted text-foreground', label: 'News' },
};

const regionShort = (region: string | null, country: string) => (region === 'Western Australia' ? 'WA' : region === 'New South Wales' ? 'NSW' : country);

export default async function DealDesk() {
  const d = await getDealDesk();
  const newRequests = d.requests.filter((r) => r.statusLabel === 'New').length;
  const holdValue = d.holdsSoon.reduce((a, h) => a + h.value, 0);
  const firstHold = d.holdsSoon[0];

  return (
    <Shell orgName={d.org.name} overLimits={d.overCount} asOf={d.asOf}>
      <PageHeader title="Deal desk" description="New requests, open alerts and signed deals in one place." />

      <StatGrid>
        <StatCard
          href="/positions"
          icon={Briefcase}
          label={`Book value · ${d.positions.length} positions`}
          value={aud(d.summary.book)}
          sub={`${audSigned(d.summary.difference)} vs services value`}
          subTone={d.summary.difference >= 0 ? 'good' : 'bad'}
        />
        <StatCard
          href="/exposure"
          icon={ShieldAlert}
          label="Limit breaches"
          value={d.overs.length}
          tone={d.overs.length ? 'bad' : 'default'}
          sub={d.overs.length ? d.overs.map((o) => `${o.key.split(' ')[0]} ${pct(o.share)}`).join(', ') + ` (limit ${d.overs[0].limitPct}%)` : 'All within your limits'}
        />
        <StatCard
          href="/exposure"
          icon={LockOpen}
          label="Holds ending in 30 days"
          value={aud(holdValue)}
          sub={firstHold ? `${firstHold.companyName} · ${shortDate(firstHold.date)}` : 'None'}
        />
        <StatCard icon={Inbox} label="New requests" value={newRequests} sub="Match your criteria" />
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-5">
        <SectionCard title="Requests matching your criteria" description="Programs juniors have sent you, with their latest terms." className="xl:col-span-3">
          <Table className={cn(tableClass, 'min-w-[640px]')}>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>Program</TableHead>
                <TableHead className="text-right">In shares</TableHead>
                <TableHead>Cash runway</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.requests.map((r) => (
                <TableRow key={r.programId}>
                  <TableCell>
                    <CompanyCell id={r.company.id} tab="deals" name={r.company.name} detail={`${r.company.exchange}:${r.company.ticker} · ${regionShort(r.company.region, r.company.country)}`} />
                  </TableCell>
                  <TableCell>
                    <div>
                      {int(r.metres)} m {r.drillType}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">{aud(r.budget)} budget</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <div className="font-medium">{aud(r.inShares)}</div>
                    <div className="text-xs text-muted-foreground">{Math.round(r.sharePct)}% of fee</div>
                  </TableCell>
                  <TableCell>
                    {r.runway === null ? (
                      <span className="text-muted-foreground">No filing</span>
                    ) : (
                      <Badge variant={r.runway < 6 ? 'warning' : 'success'}>{r.runway < 6 ? `~${Math.round(r.runway)} months` : `${Math.round(r.runway)} months`}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.statusLabel === 'New' ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                        <span className="font-medium">New</span>
                        <span className="text-muted-foreground">{r.submittedAt ? shortDate(r.submittedAt.toISOString().slice(0, 10)) : ''}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{r.statusLabel}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>

        <SectionCard title="Alerts" description={`${d.alerts.length} unread`} className="xl:col-span-2">
          <ul className="divide-y">
            {d.alerts.map(({ alert, companyName }) => {
              const p = alert.payload as Record<string, unknown>;
              const style = alertStyle[alert.type] ?? alertStyle.news;
              const Icon = style.icon;
              let text: React.ReactNode;
              if (alert.type === 'limit')
                text = (
                  <>
                    {String(p.key)} is <b className="font-semibold">{Number(p.sharePct).toFixed(1)}%</b> of your book, above your {String(p.limitPct)}% {dimLabel[String(p.dimension)]} limit.{' '}
                    <Link href="/exposure" className="font-medium text-primary hover:underline">
                      See exposure
                    </Link>
                  </>
                );
              else if (alert.type === 'hold')
                text = (
                  <>
                    {companyName} hold ends <b className="font-semibold">{shortDate(String(p.date))}</b>: {aud(Number(p.value))} becomes free to sell.
                  </>
                );
              else if (alert.type === 'price')
                text = (
                  <>
                    {companyName} is down {Math.round(Math.abs(Number(p.change)) * 100)}% in 30 trading days, now A${Number(p.close).toFixed(3)}.
                  </>
                );
              else if (alert.type === 'issuance_due')
                text = (
                  <>
                    {companyName} shares for {String(p.invoiceNo)} are {p.overdue ? 'overdue' : 'due'} {shortDate(String(p.dueBy))}.
                  </>
                );
              else
                text = (
                  <>
                    {String(p.headline)} on {shortDate(String(p.date))}.
                  </>
                );
              return (
                <li key={alert.id} className="flex gap-3 px-6 py-4 text-sm leading-relaxed">
                  <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full', style.tone)} title={style.label}>
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">{style.label}</span>
                  </span>
                  <span>{text}</span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>

      <SectionCard title="Signed deals in progress" description="From exchange approval through drilling and share issuance.">
        <Table className={cn(tableClass, 'min-w-[640px]')}>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Next step</TableHead>
              <TableHead className="text-right">Shares owed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.deals.map((x) => (
              <TableRow key={x.id}>
                <TableCell>
                  <CompanyCell id={x.company.id} tab="deals" name={x.company.name} detail={`${x.company.exchange}:${x.company.ticker}`} />
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{x.stage}</Badge>
                </TableCell>
                <TableCell className="whitespace-normal">{x.nextStep}</TableCell>
                <TableCell className={cn('text-right tabular-nums', x.owedShares ? 'font-medium' : 'text-muted-foreground')}>{x.owedShares ? int(x.owedShares) : 'None yet'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>
    </Shell>
  );
}
