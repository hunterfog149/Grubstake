import Link from 'next/link';
import { Briefcase, Coins, FileSpreadsheet, HandCoins, LockOpen, Plus, TrendingUp } from 'lucide-react';
import { CompanyCell, CompanyLink, Notice, PageHeader, SectionCard, StatCard, StatGrid, tableClass } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Sparkline } from '@/components/Sparkline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getPositions } from '@/lib/data';
import { aud, audSigned, int, mediumDate, pct, price, shortDate, signed } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PriceHistory, type PriceSeries } from '@/components/PriceHistory';

export const dynamic = 'force-dynamic';

const kindBadge = { Owed: 'warning', Sale: 'outline', Issued: 'success', Imported: 'secondary', Correction: 'danger' } as const;

export default async function Positions(props: PageProps<'/positions'>) {
  const { imported } = await props.searchParams;
  const d = await getPositions();
  const freeCount = d.positions.filter((p) => !p.nextHoldEnd).length;

  // Closes arrive newest first in the company's currency. Converting at the latest rate keeps the
  // chart comparable with cost per share; the seed's FX is flat, so this is exact on sample data.
  const series: PriceSeries[] = d.positions.map((p) => {
    const latestLocal = p.closes[0]?.close ?? 0;
    const rate = latestLocal ? p.price / latestLocal : 1;
    return {
      companyId: p.companyId,
      name: p.company.name,
      ticker: p.company.ticker,
      costPerShare: p.costPerShare,
      points: [...p.closes].reverse().map((c) => ({ date: c.tradeDate, price: c.close * rate })),
    };
  });

  return (
    <Shell orgName={d.org.name} overLimits={d.overCount} asOf={d.asOf}>
      <PageHeader title="Positions" description={`Shares you hold, valued at the ${shortDate(d.asOf)} close. Values in A$.`}>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/positions/import">
              <FileSpreadsheet /> Import spreadsheet
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/positions/sale">
              <HandCoins /> Record sale
            </Link>
          </Button>
          <Button asChild>
            <Link href="/positions/new">
              <Plus /> Add holding
            </Link>
          </Button>
        </div>
      </PageHeader>
      {typeof imported === 'string' && Number(imported) > 0 && (
        <Notice>
          Imported {imported} row{imported === '1' ? '' : 's'}. Each is now a lot in your positions, traced back to its row in the file.
        </Notice>
      )}

      <StatGrid>
        <StatCard icon={Briefcase} label="Book value" value={aud(d.summary.book)} sub={`${d.positions.length} positions`} />
        <StatCard icon={Coins} label="Cost basis" value={aud(d.summary.cost)} sub="Services paid in shares" />
        <StatCard
          icon={TrendingUp}
          label="Unrealized gain / loss"
          value={audSigned(d.summary.difference)}
          tone={d.summary.difference >= 0 ? 'good' : 'bad'}
          sub={d.summary.cost ? `${pct(d.summary.difference / d.summary.cost)} on cost` : undefined}
        />
        <StatCard icon={LockOpen} label="Free to sell" value={`${freeCount} of ${d.positions.length}`} sub="Positions with no hold remaining" />
      </StatGrid>

      <PriceHistory series={series} />

      <SectionCard
        title="Holdings"
        description="Each share traces to a signed agreement and an invoice, or to the spreadsheet row it was imported from."
        footer="Cost basis is the value of the services paid in shares."
      >
        <Table className={cn(tableClass, 'min-w-[960px]')}>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Commodity</TableHead>
              <TableHead className="text-right">Shares</TableHead>
              <TableHead className="text-right">Cost / sh</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>90 days</TableHead>
              <TableHead className="text-right">Cost basis</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead className="text-right">Gain / loss</TableHead>
              <TableHead>Next hold ends</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {d.positions.map((p) => (
              <TableRow key={p.companyId}>
                <TableCell>
                  <CompanyCell id={p.companyId} name={p.company.name} detail={`${p.company.exchange}:${p.company.ticker} · ${p.sourceLabel}`} />
                </TableCell>
                <TableCell>{p.company.primaryCommodity}</TableCell>
                <TableCell className="text-right">{int(p.shares)}</TableCell>
                <TableCell className="text-right text-muted-foreground">{price(p.costPerShare)}</TableCell>
                <TableCell className="text-right">{price(p.price)}</TableCell>
                <TableCell className="py-1">
                  <Sparkline values={[...p.closes].reverse().map((c) => c.close)} label={`${p.company.name} price, last 90 days`} />
                </TableCell>
                <TableCell className="text-right text-muted-foreground">{int(p.costBasis)}</TableCell>
                <TableCell className="text-right font-medium">{int(p.value)}</TableCell>
                <TableCell className={cn('text-right', p.gain >= 0 ? 'text-success' : 'text-destructive')}>{signed(p.gain)}</TableCell>
                <TableCell>{p.nextHoldEnd ? mediumDate(p.nextHoldEnd) : <Badge variant="success">Free to sell</Badge>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="tabular-nums">
            <TableRow className="hover:bg-transparent">
              <TableCell className="font-semibold">Total</TableCell>
              <TableCell colSpan={5} />
              <TableCell className="text-right">{int(d.summary.cost)}</TableCell>
              <TableCell className="text-right font-semibold">{int(d.summary.book)}</TableCell>
              <TableCell className={cn('text-right', d.summary.difference >= 0 ? 'text-success' : 'text-destructive')}>{signed(d.summary.difference)}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </SectionCard>

      <SectionCard title="Ledger activity" footer="Entries are never edited. A correction is a new entry with a reason, linked to the one it fixes.">
        <Table className={cn(tableClass, 'min-w-[760px]')}>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Entry</TableHead>
              <TableHead>Company</TableHead>
              <TableHead className="text-right">Shares</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Source</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.activity.map((a) => (
              <TableRow key={a.key}>
                <TableCell className="text-muted-foreground tabular-nums">{mediumDate(a.date)}</TableCell>
                <TableCell>
                  <Badge variant={kindBadge[a.kind]}>{a.kind}</Badge>
                </TableCell>
                <TableCell>
                  <CompanyLink id={a.companyId} name={a.company} />
                </TableCell>
                <TableCell className={cn('text-right tabular-nums', a.shares < 0 && 'text-muted-foreground')}>{a.shares > 0 ? `+${int(a.shares)}` : `−${int(-a.shares)}`}</TableCell>
                <TableCell className="text-right tabular-nums">{price(a.price)}</TableCell>
                <TableCell className="text-muted-foreground">{a.source}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>
    </Shell>
  );
}
