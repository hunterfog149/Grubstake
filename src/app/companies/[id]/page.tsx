import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Briefcase, ExternalLink, FileClock, HandCoins, Handshake, Inbox, LockOpen, PieChart, Plus, Timer, TrendingUp } from 'lucide-react';
import { Notice, SectionCard, StatCard, StatGrid, tableClass } from '@/components/Page';
import { PriceHistory } from '@/components/PriceHistory';
import { Shell } from '@/components/Shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getCompanyProfile, type CompanyProfile } from '@/lib/company';
import { aud, audSigned, int, mediumDate, pct, price, shortDate, signed } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DealCard } from './DealCard';

export const dynamic = 'force-dynamic';

const TABS = ['position', 'deals', 'company'] as const;
type Tab = (typeof TABS)[number];

const entryBadge = { imported: ['Imported', 'secondary'], issued: ['Issued', 'success'], sold: ['Sale', 'outline'], correction: ['Correction', 'danger'] } as const;

export default async function CompanyPage(props: PageProps<'/companies/[id]'>) {
  const { id } = await props.params;
  const { tab, done } = await props.searchParams;
  const p = await getCompanyProfile(id);
  if (!p) notFound();

  const { company, position } = p;
  const openDeals = p.deals.filter((d) => d.stage !== 'closed');
  const requested = TABS.includes(tab as Tab) ? (tab as Tab) : null;
  const defaultTab: Tab = requested ?? (position ? 'position' : 'deals');

  return (
    <Shell orgName={p.org.name} overLimits={p.overCount} asOf={p.asOf}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-card font-mono text-sm font-semibold shadow-sm">{company.ticker}</span>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
            <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <span className="font-mono">
                {company.exchange}:{company.ticker}
              </span>
              <span aria-hidden="true">·</span>
              <span>{company.primaryCommodity}</span>
              <span aria-hidden="true">·</span>
              <span>
                {company.region}, {company.country}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {position && <Badge variant="secondary">Position held</Badge>}
          {p.companyShare?.status === 'over' && <Badge variant="danger">Over {p.companyShare.limitPct}% limit</Badge>}
          {p.companyShare?.status === 'near' && <Badge variant="warning">Near {p.companyShare.limitPct}% limit</Badge>}
          {openDeals.length > 0 && (
            <Badge variant="outline">
              {openDeals.length} open deal{openDeals.length > 1 ? 's' : ''}
            </Badge>
          )}
        </div>
      </div>

      <StatGrid>
        {position ? (
          <>
            <StatCard icon={Briefcase} label={`Value · ${int(position.shares)} shares`} value={aud(position.value)} sub={`A$${price(position.price)} at the ${shortDate(p.asOf)} close`} />
            <StatCard
              icon={TrendingUp}
              label="Gain / loss"
              value={audSigned(position.gain)}
              tone={position.gain >= 0 ? 'good' : 'bad'}
              sub={`${pct(Math.abs(position.gainPct))} ${position.gain >= 0 ? 'above' : 'below'} cost of ${aud(position.costBasis)}`}
            />
            <StatCard
              icon={PieChart}
              href="/exposure"
              label="Share of book"
              value={p.companyShare ? pct(p.companyShare.share) : '—'}
              tone={p.companyShare?.status === 'over' ? 'bad' : 'default'}
              sub={p.companyShare?.limitPct != null ? `Limit ${p.companyShare.limitPct}% per company` : 'No per-company limit'}
            />
            <StatCard
              icon={LockOpen}
              label="Next hold ends"
              value={position.nextHoldEnd ? mediumDate(position.nextHoldEnd) : 'Free to sell'}
              sub={p.sellable ? `${int(p.sellable.shares)} shares sellable in 30 trading days` : undefined}
            />
          </>
        ) : (
          <>
            <StatCard icon={Briefcase} label="Position" value="None held" sub="Shares count once issued" />
            <StatCard
              icon={TrendingUp}
              label="Latest close"
              value={p.facts.latestClose !== null ? `${p.facts.currency}${price(p.facts.latestClose)}` : '—'}
              sub={p.facts.marketCap !== null ? `Market cap ${p.facts.currency}${aud(p.facts.marketCap).replace('A$', '')}` : undefined}
            />
            <StatCard icon={Handshake} label="Open deals" value={openDeals.length} sub={openDeals[0] ? openDeals[0].nextStep : 'None'} />
            <StatCard icon={Inbox} label="Requests" value={p.requests.length} sub={p.requests.length ? 'Waiting on your response' : 'None open'} />
          </>
        )}
      </StatGrid>

      {done === 'holding' && <Notice>Holding added. It is now a lot in the ledger below, with its own cost and hold date.</Notice>}
      {done === 'sale' && <Notice>Sale recorded against your oldest lots first. The realized gain is in the ledger below.</Notice>}

      <Tabs defaultValue={defaultTab} className="gap-4">
        <TabsList>
          <TabsTrigger value="position">Position</TabsTrigger>
          <TabsTrigger value="deals">
            Deals
            <span className="ml-1 rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">{p.deals.length + p.requests.length}</span>
          </TabsTrigger>
          <TabsTrigger value="company">Company</TabsTrigger>
        </TabsList>

        <TabsContent value="position" className="space-y-6">
          <PositionTab p={p} />
        </TabsContent>

        <TabsContent value="deals" className="space-y-6">
          <DealsTab p={p} />
        </TabsContent>

        <TabsContent value="company" className="space-y-6">
          <CompanyTab p={p} />
        </TabsContent>
      </Tabs>
    </Shell>
  );
}

function PositionTab({ p }: { p: CompanyProfile }) {
  const { company, position } = p;
  const chart = (
    <PriceHistory
      title={position ? 'Price vs your cost' : 'Share price'}
      series={[{ companyId: company.id, name: company.name, ticker: company.ticker, costPerShare: p.chart.costPerShare, points: p.chart.points, currency: p.chart.currency }]}
    />
  );
  if (!position) {
    return (
      <>
        <Card className="items-center gap-2 px-6 py-10 text-center">
          <Briefcase className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">You don&apos;t hold {company.name} shares</p>
          <p className="max-w-md text-sm text-muted-foreground">Shares appear here once they are issued under a deal, or when you add a holding you already have.</p>
          <Button className="mt-2" asChild>
            <Link href={`/positions/new?company=${company.id}`}>
              <Plus /> Add a holding
            </Link>
          </Button>
        </Card>
        {chart}
      </>
    );
  }

  const slow = p.limits.maxDaysToSell !== null && (position.daysToSell ?? 0) > p.limits.maxDaysToSell;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <Link href={`/positions/sale?company=${company.id}`}>
            <HandCoins /> Record sale
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/positions/new?company=${company.id}`}>
            <Plus /> Add holding
          </Link>
        </Button>
      </div>
      {chart}

      <div className="grid gap-6 xl:grid-cols-5">
        <SectionCard title="Lots" description="Each lot keeps its own cost and hold date. Sales use the oldest lots first." className="xl:col-span-3">
          <Table className={cn(tableClass, 'min-w-[620px]')}>
            <TableHeader>
              <TableRow>
                <TableHead>Lot</TableHead>
                <TableHead className="text-right">Shares</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Cost / sh</TableHead>
                <TableHead>Hold</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {p.lots.map((l) => (
                <TableRow key={l.sourceId}>
                  <TableCell className="whitespace-normal">
                    <div className="font-medium">
                      Lot {l.lotNo} · {mediumDate(l.acquiredOn)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {l.dealId ? (
                        <Link href={`?tab=deals#deal-${l.dealId}`} className="hover:text-foreground hover:underline">
                          {l.source}
                        </Link>
                      ) : (
                        l.source
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{int(l.shares)}</TableCell>
                  <TableCell className="text-right">{int(l.costAmount)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{price(l.costPerShare)}</TableCell>
                  <TableCell>{l.free ? <Badge variant="success">Free to sell</Badge> : <span>Until {mediumDate(l.holdUntil!)}</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>

        <SectionCard title="Liquidity" description={`Selling at most ${p.limits.volumeParticipationPct}% of daily volume.`} className="xl:col-span-2">
          <dl className="divide-y text-sm">
            <Fact icon={Timer} label="Days to sell the position">
              {slow ? <Badge variant="danger">{position.daysToSell} days</Badge> : (position.daysToSell ?? '—')}
              {p.limits.maxDaysToSell !== null && <span className="ml-1 text-muted-foreground">limit {p.limits.maxDaysToSell}</span>}
            </Fact>
            <Fact label="30-day average volume">{int(position.adv)} shares</Fact>
            <Fact label="Sellable in 30 trading days">{p.sellable ? `${int(p.sellable.shares)} shares · ${aud(p.sellable.value)}` : '—'}</Fact>
            <Fact label={`${company.primaryCommodity} share of book`}>
              {p.commodityShare ? pct(p.commodityShare.share) : '—'}
              {p.commodityShare?.limitPct != null && <span className="ml-1 text-muted-foreground">limit {p.commodityShare.limitPct}%</span>}
            </Fact>
            {p.owed.map((o) => (
              <Fact key={o.invoiceNo} icon={FileClock} label={`Owed on ${o.invoiceNo}, not yet issued`}>
                {int(o.sharesOwed ?? 0)} shares · due {shortDate(o.issueDueBy ?? p.asOf)}
              </Fact>
            ))}
          </dl>
        </SectionCard>
      </div>

      <SectionCard title="Ledger" footer="Entries are never edited. A correction is a new entry with a reason, linked to the one it fixes.">
        <Table className={cn(tableClass, 'min-w-[680px]')}>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Entry</TableHead>
              <TableHead className="text-right">Shares</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Source</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {p.ledger.map((e) => {
              const [label, variant] = entryBadge[e.type];
              return (
                <TableRow key={e.id}>
                  <TableCell className="text-muted-foreground tabular-nums">{mediumDate(e.date)}</TableCell>
                  <TableCell>
                    <Badge variant={variant}>{label}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{e.shares > 0 ? `+${int(e.shares)}` : `−${int(-e.shares)}`}</TableCell>
                  <TableCell className="text-right tabular-nums">{price(e.price)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {e.dealId ? (
                      <Link href={`?tab=deals#deal-${e.dealId}`} className="hover:text-foreground hover:underline">
                        {e.label}
                      </Link>
                    ) : (
                      e.label
                    )}
                    {e.realizedGain !== null && <span className={cn('ml-1', e.realizedGain >= 0 ? 'text-success' : 'text-destructive')}>· realized {signed(e.realizedGain)}</span>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </SectionCard>
    </>
  );
}

function DealsTab({ p }: { p: CompanyProfile }) {
  if (p.deals.length === 0 && p.requests.length === 0) {
    return (
      <Card className="items-center gap-2 px-6 py-10 text-center">
        <Handshake className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="font-medium">No deals with {p.company.name}</p>
        <p className="max-w-md text-sm text-muted-foreground">{p.position ? 'This position came from your spreadsheet import, not a deal in Grubstake.' : 'Deals start when the company sends you a drill request.'}</p>
      </Card>
    );
  }
  return (
    <>
      {p.requests.map((r) => (
        <Card key={r.id} className="gap-3 px-6 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold tracking-tight">{r.project}</h3>
            <Badge variant="default">New request</Badge>
          </div>
          <p className="text-sm">
            {int(r.metres)} m {r.drillType} · A${int(r.budget)} budget · asks to pay {r.sharePct}% (A${int((r.budget * r.sharePct) / 100)}) in shares
          </p>
          <p className="text-sm text-muted-foreground">
            {r.submittedOn ? `Sent ${mediumDate(r.submittedOn)}` : ''}
            {r.earliestStart ? ` · earliest start ${mediumDate(r.earliestStart)}` : ''}
            {r.expectedMonths ? ` · about ${r.expectedMonths} months` : ''}
          </p>
        </Card>
      ))}
      {p.deals.map((d) => (
        <DealCard key={d.id} deal={d} />
      ))}
    </>
  );
}

function CompanyTab({ p }: { p: CompanyProfile }) {
  const { company, facts } = p;
  const money = (n: number) => `${facts.currency}${aud(n).replace('A$', '')}`;
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <SectionCard title="Company" description="From the filings and market data feeds.">
        <dl className="divide-y text-sm">
          <Fact label="Listed on">
            <span className="font-mono">
              {company.exchange}:{company.ticker}
            </span>
          </Fact>
          <Fact label="Primary commodity">{company.primaryCommodity}</Fact>
          <Fact label="Where">
            {company.region}, {company.country}
          </Fact>
          <Fact label="Trades in">{company.currency}</Fact>
          <Fact label="Latest close">{facts.latestClose !== null ? `${facts.currency}${price(facts.latestClose)}` : '—'}</Fact>
          <Fact label="Shares outstanding">{facts.sharesOutstanding ? int(facts.sharesOutstanding) : '—'}</Fact>
          <Fact label="Market cap">{facts.marketCap !== null ? money(facts.marketCap) : '—'}</Fact>
        </dl>
      </SectionCard>

      <SectionCard title="Cash" description={facts.financials ? `Quarter to ${mediumDate(facts.financials.periodEnd)}, filed ${mediumDate(facts.financials.filedOn)}` : 'No quarterly filing loaded'}>
        {facts.financials ? (
          <dl className="divide-y text-sm">
            <Fact label="Cash">{money(facts.financials.cash)}</Fact>
            <Fact label="Quarterly spend">{money(facts.financials.quarterlySpend)}</Fact>
            <Fact label="Cash runway">
              {facts.financials.runway !== null ? (
                <Badge variant={facts.financials.runway < 6 ? 'warning' : 'success'}>About {Math.round(facts.financials.runway)} months</Badge>
              ) : (
                '—'
              )}
            </Fact>
            {facts.financials.sourceUrl && (
              <Fact label="Source">
                <SourceLink href={facts.financials.sourceUrl} />
              </Fact>
            )}
          </dl>
        ) : (
          <p className="px-6 py-5 text-sm text-muted-foreground">Cash and spend come from the company&apos;s quarterly filing once the filings feed loads it.</p>
        )}
      </SectionCard>

      <SectionCard title="Financings" description="Announced raises.">
        {facts.financings.length ? (
          <ul className="divide-y text-sm">
            {facts.financings.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
                <span>
                  <span className="font-medium">
                    {f.currency}
                    {aud(f.amount).replace('A$', '')} raise
                  </span>
                  {f.price !== null && (
                    <span className="text-muted-foreground">
                      {' '}
                      at {f.currency}
                      {price(f.price)}
                    </span>
                  )}
                  <span className="block text-xs text-muted-foreground">
                    {mediumDate(f.announcedOn)}
                    {f.sinceRaise !== null && ` · price ${f.sinceRaise >= 0 ? 'up' : 'down'} ${pct(Math.abs(f.sinceRaise), 0)} since`}
                  </span>
                </span>
                {f.sourceUrl && <SourceLink href={f.sourceUrl} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-5 text-sm text-muted-foreground">No financings on file.</p>
        )}
      </SectionCard>

      <SectionCard title="News" description="Company announcements.">
        {facts.news.length ? (
          <ul className="divide-y text-sm">
            {facts.news.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
                <span>
                  <span className="font-medium">{n.headline}</span>
                  <span className="block text-xs text-muted-foreground">
                    {mediumDate(n.date)} · {n.kind}
                  </span>
                </span>
                {n.sourceUrl && <SourceLink href={n.sourceUrl} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-5 text-sm text-muted-foreground">No announcements on file.</p>
        )}
      </SectionCard>
    </div>
  );
}

function Fact({ label, icon: Icon, children }: { label: string; icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-6 py-3">
      <dt className="flex items-center gap-2 text-muted-foreground">
        {Icon && <Icon className="size-4" />}
        {label}
      </dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function SourceLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
      Source <ExternalLink className="size-3" />
    </a>
  );
}
