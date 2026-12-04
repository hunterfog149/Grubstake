'use client';

import { useState } from 'react';
import { Bar, BarChart, Cell, LabelList, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Dimension, GroupShare } from '@/lib/calc/exposure';
import { aud } from '@/lib/format';

const TABS: { id: Dimension; label: string }[] = [
  { id: 'company', label: 'Company' },
  { id: 'commodity', label: 'Commodity' },
  { id: 'country', label: 'Country' },
  { id: 'exchange', label: 'Exchange' },
];

const config = { sharePct: { label: 'Share of book', color: 'var(--chart-1)' } } satisfies ChartConfig;
const fillFor = (status: GroupShare['status']) => (status === 'over' ? 'var(--destructive)' : status === 'near' ? 'var(--warning)' : 'var(--color-sharePct)');

/** Share of book by grouping (#14), with the limit for that grouping and each group's status (#15). */
export function ShareOfBook({ groups }: { groups: Record<Dimension, GroupShare[]> }) {
  const [dim, setDim] = useState<Dimension>('company');
  const rows = groups[dim].map((g) => ({ ...g, sharePct: g.share * 100 }));
  const limit = rows[0]?.limitPct ?? null;
  const top = Math.max(limit ?? 0, ...rows.map((r) => r.sharePct));
  const domainMax = Math.min(100, Math.ceil((top * 1.15) / 10) * 10);

  return (
    <Card className="min-w-0 gap-0 py-0">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b px-6 py-4">
        <div className="space-y-0.5">
          <h2 className="font-semibold">Share of book by {dim}</h2>
          <p className="text-sm text-muted-foreground">{limit === null ? 'No limit set for this grouping.' : `Dashed line: your ${limit}% limit per ${dim}.`}</p>
        </div>
        <Tabs value={dim} onValueChange={(v) => setDim(v as Dimension)}>
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <ChartContainer config={config} className="aspect-auto w-full px-4 py-4" style={{ height: rows.length * 44 + 32 }}>
        <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 56, top: 4, bottom: 4 }} barCategoryGap={10} accessibilityLayer>
          <XAxis type="number" domain={[0, domainMax]} hide />
          <YAxis type="category" dataKey="key" width={150} tickLine={false} axisLine={false} tick={{ fill: 'var(--foreground)', fontSize: 13 }} />
          <ChartTooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
            content={<ChartTooltipContent hideIndicator formatter={(v, _n, item) => `${Number(v).toFixed(1)}% · ${aud((item.payload as GroupShare).value)}`} />}
          />
          <Bar dataKey="sharePct" radius={[0, 6, 6, 0]} maxBarSize={28} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.key} fill={fillFor(r.status)} />
            ))}
            <LabelList dataKey="sharePct" position="right" className="fill-foreground tabular-nums" fontSize={12} formatter={(v) => `${Number(v).toFixed(1)}%`} />
          </Bar>
          {limit !== null && (
            <ReferenceLine
              x={limit}
              stroke="var(--foreground)"
              strokeDasharray="4 4"
              strokeOpacity={0.7}
              label={{ value: `Limit ${limit}%`, position: 'top', fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
          )}
        </BarChart>
      </ChartContainer>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t bg-muted/30 px-6 py-3 text-xs text-muted-foreground">
        <Legend color="var(--chart-1)" label="Within limit" />
        <Legend color="var(--warning)" label="Near limit" />
        <Legend color="var(--destructive)" label="Over limit" />
      </div>

      {/* The same numbers as text, for screen readers. */}
      <ul className="sr-only">
        {rows.map((r) => (
          <li key={r.key}>
            {r.key}: {r.sharePct.toFixed(1)}% of book, {aud(r.value)}
            {r.status === 'over' ? ', over limit' : r.status === 'near' ? ', near limit' : ''}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm" style={{ background: color }} aria-hidden="true" />
      {label}
    </span>
  );
}
