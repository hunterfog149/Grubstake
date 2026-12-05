'use client';

import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { pct, shortDate } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface PriceSeries {
  companyId: string;
  name: string;
  ticker: string;
  costPerShare: number;
  points: { date: string; price: number }[]; // oldest first, A$
}

const config = { price: { label: 'Close (A$)', color: 'var(--chart-2)' } } satisfies ChartConfig;

/** 90-day closes for one position at a time, against what each share cost you (#9, #10). */
export function PriceHistory({ series }: { series: PriceSeries[] }) {
  const [id, setId] = useState(series[0]?.companyId ?? '');
  const s = series.find((x) => x.companyId === id) ?? series[0];
  if (!s) return null;

  const first = s.points[0]?.price ?? 0;
  const last = s.points.at(-1)?.price ?? 0;
  const change = first ? last / first - 1 : 0;
  const vsCost = s.costPerShare ? last / s.costPerShare - 1 : 0;
  const prices = s.points.map((p) => p.price).concat(s.costPerShare);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const pad = (hi - lo) * 0.15 || hi * 0.1;

  return (
    <Card className="min-w-0 gap-0 py-0">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b px-6 py-4">
        <div className="space-y-0.5">
          <h2 className="font-semibold">Price vs your cost</h2>
          <p className="text-sm text-muted-foreground">Last 90 days of closes in A$. The dashed line is your cost per share.</p>
        </div>
        <Tabs value={s.companyId} onValueChange={setId}>
          <TabsList className="h-auto flex-wrap">
            {series.map((x) => (
              <TabsTrigger key={x.companyId} value={x.companyId} className="font-mono text-xs">
                {x.ticker}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-2 px-6 pt-4 text-sm">
        <div>
          <div className="text-muted-foreground">{s.name}</div>
          <div className="text-2xl font-semibold tabular-nums">A${last.toFixed(3)}</div>
        </div>
        <div>
          <div className="text-muted-foreground">90-day change</div>
          <div className={cn('text-lg font-medium tabular-nums', change >= 0 ? 'text-success' : 'text-destructive')}>
            {change >= 0 ? '+' : '−'}
            {pct(Math.abs(change))}
          </div>
        </div>
        <div>
          <div className="text-muted-foreground">vs your cost A${s.costPerShare.toFixed(3)}</div>
          <div className={cn('text-lg font-medium tabular-nums', vsCost >= 0 ? 'text-success' : 'text-destructive')}>
            {vsCost >= 0 ? '+' : '−'}
            {pct(Math.abs(vsCost))}
          </div>
        </div>
      </div>
      <ChartContainer config={config} className="aspect-auto h-64 w-full px-2 pt-2 pb-4">
        <AreaChart data={s.points} margin={{ left: 8, right: 16, top: 8 }} accessibilityLayer>
          <defs>
            <linearGradient id="fill-price" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-price)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--color-price)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={40} tickFormatter={shortDate} />
          <YAxis domain={[Math.max(0, lo - pad), hi + pad]} tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => v.toFixed(3)} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" labelFormatter={(v) => shortDate(String(v))} formatter={(v) => `A$${Number(v).toFixed(3)}`} />} />
          <ReferenceLine
            y={s.costPerShare}
            stroke="var(--foreground)"
            strokeDasharray="4 4"
            strokeOpacity={0.6}
            label={{ value: 'Your cost', position: 'insideTopRight', fill: 'var(--muted-foreground)', fontSize: 11 }}
          />
          <Area dataKey="price" type="monotone" stroke="var(--color-price)" strokeWidth={2} fill="url(#fill-price)" />
        </AreaChart>
      </ChartContainer>
    </Card>
  );
}
