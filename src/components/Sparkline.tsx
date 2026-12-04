'use client';

import { Line, LineChart, YAxis } from 'recharts';

/** Tiny trend line for a table cell. Green when the last value is at or above the first. */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const up = values.at(-1)! >= values[0];
  return (
    <div role="img" aria-label={label} className="inline-block">
      <LineChart width={96} height={28} data={values.map((v) => ({ v }))} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Line dataKey="v" type="monotone" dot={false} isAnimationActive={false} strokeWidth={1.5} stroke={up ? 'var(--success)' : 'var(--destructive)'} />
      </LineChart>
    </div>
  );
}
