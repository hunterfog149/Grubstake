'use client';

import { useState } from 'react';
import type { Dimension, GroupShare } from '@/lib/calc/exposure';
import { aud } from '@/lib/format';

const TABS: { id: Dimension; label: string; noun: string }[] = [
  { id: 'company', label: 'Company', noun: 'company' },
  { id: 'commodity', label: 'Commodity', noun: 'commodity' },
  { id: 'country', label: 'Country', noun: 'country' },
  { id: 'exchange', label: 'Exchange', noun: 'exchange' },
];

/** Share of book by grouping (#14) with limit marks and status (#15). */
export function GroupBy({ groups }: { groups: Record<Dimension, GroupShare[]> }) {
  const [dim, setDim] = useState<Dimension>('company');
  const rows = groups[dim];
  const limit = rows[0]?.limitPct ?? null;
  const noun = TABS.find((t) => t.id === dim)!.noun;

  return (
    <section className="card card-body" aria-labelledby="mix-h">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <h2 id="mix-h">Share of book by {noun}</h2>
        <div className="seg" role="group" aria-label="Group by">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-pressed={dim === t.id} onClick={() => setDim(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="bars">
        {rows.map((r) => (
          <div className="bar-row" key={r.key}>
            <div className="strong">{r.key}</div>
            <div className="bar-track">
              <div className={`bar-fill ${r.status === 'over' ? 'over' : r.status === 'near' ? 'near' : ''}`} style={{ width: `${(r.share * 100).toFixed(1)}%` }} />
              {r.limitPct !== null && <div className="bar-limit" style={{ left: `${r.limitPct}%` }} aria-hidden="true" />}
            </div>
            <div className="num" style={{ textAlign: 'right' }}>
              <span className="strong">{(r.share * 100).toFixed(1)}%</span> <span className="muted">{aud(r.value)}</span>
              {(r.status === 'over' || r.status === 'near') && <div className={`bar-flag ${r.status}`}>{r.status === 'over' ? 'Over limit' : 'Near limit'}</div>}
            </div>
          </div>
        ))}
      </div>
      <p className="muted" style={{ margin: '16px 0 0', fontSize: 13 }}>
        Vertical mark: your limit for this grouping ({limit === null ? 'no limit set' : `${limit}% per ${noun}`}).
      </p>
    </section>
  );
}
