import { Shell } from '@/components/Shell';
import { getExposure } from '@/lib/data';
import { aud, int, pct, shortDate } from '@/lib/format';
import { GroupBy } from './GroupBy';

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
    <Shell current="exposure" orgName={d.org.name} overLimits={d.overCount}>
      <div className="head">
        <div>
          <div className="eyebrow">
            Book A${int(d.summary.book)} · {d.positions.length} positions · {shortDate(d.asOf)} close
          </div>
          <h1>Exposure</h1>
        </div>
      </div>

      {overs.length > 0 && (
        <div role="status" className="banner">
          <b>
            {overs.length} limit breach{overs.length > 1 ? 'es' : ''}
          </b>
          <span>
            {overs.map((o) => `${o.key} ${pct(o.share)}`).join(' and ')} of book, above your {overs[0].limitPct}% per-company limit.
          </span>
          {nears.map((n) => (
            <span key={n.key}>
              {n.key} is at {pct(n.share)}, just under your {n.limitPct}% limit.
            </span>
          ))}
        </div>
      )}

      <div className="kpis">
        <div className="kpi">
          <div className="label">Sellable in next 30 trading days</div>
          <div className="value">{aud(d.liquidity.sellable)}</div>
          <div className="sub">
            {pct(d.liquidity.sellable / d.liquidity.book)} of book, at {d.limits.volumeParticipationPct}% of daily volume
          </div>
        </div>
        <div className="kpi">
          <div className="label">Locked in holds</div>
          <div className="value">{aud(d.liquidity.locked)}</div>
          <div className="sub">
            {pct(d.liquidity.locked / d.liquidity.book)} of book; can&apos;t be sold in 30 days
          </div>
        </div>
        <div className="kpi">
          <div className="label">Owed, not yet issued</div>
          <div className="value">{aud(owedValue)}</div>
          <div className="sub">
            {(owedShares / 1e6).toFixed(1)}M shares{d.owed[0] ? `, ${d.owed.map((o) => o.invoiceNo).join(', ')}` : ''}
          </div>
        </div>
        <div className="kpi">
          <div className="label">Taking shares vs cash</div>
          <div className={`value ${d.summary.pct >= 0 ? 'pos' : 'neg'}`}>
            {d.summary.pct >= 0 ? '+' : '−'}
            {Math.abs(d.summary.pct * 100).toFixed(1)}%
          </div>
          <div className="sub">
            {aud(d.summary.cost)} of services now worth {aud(d.summary.book)}
          </div>
        </div>
      </div>

      <GroupBy groups={d.groups} />

      <div className="row">
        <section className="card scroll" style={{ flex: '3 1 560px' }} aria-labelledby="liq-h">
          <div className="card-head">
            <h2 id="liq-h">How fast each position could be sold</h2>
          </div>
          <table className="data" style={{ minWidth: 600 }}>
            <thead>
              <tr>
                <th>Company</th>
                <th className="r">Value</th>
                <th className="r">Days to sell</th>
                <th>Hold ends</th>
                <th className="r">Sellable, 30 days</th>
              </tr>
            </thead>
            <tbody className="num">
              {d.positions.map((p) => {
                const sellable = sellableById.get(p.companyId) ?? 0;
                const slow = d.limits.maxDaysToSell !== null && (p.daysToSell ?? 0) > d.limits.maxDaysToSell;
                return (
                  <tr key={p.companyId}>
                    <td className="strong" style={{ fontFamily: 'var(--sans)' }}>
                      {p.company.name}
                    </td>
                    <td className="r">{int(p.value)}</td>
                    <td className={`r ${slow ? 'neg strong' : ''}`}>{p.daysToSell ?? '—'}</td>
                    <td>{p.nextHoldEnd ?? <span className="pos">Free</span>}</td>
                    <td className={`r ${sellable ? '' : 'muted'}`}>{int(sellable)}</td>
                  </tr>
                );
              })}
              <tr className="total">
                <td style={{ fontFamily: 'var(--sans)' }}>Total</td>
                <td className="r">{int(d.liquidity.book)}</td>
                <td />
                <td />
                <td className="r">{int(d.liquidity.sellable)}</td>
              </tr>
            </tbody>
          </table>
          <p className="note">
            Days to sell assume you sell no more than {d.limits.volumeParticipationPct}% of the 30-day average daily volume.
            {d.limits.maxDaysToSell !== null ? ` Your limit is ${d.limits.maxDaysToSell} days.` : ''} {lockedCount} positions can&apos;t be fully sold in the next 30 trading days. Values in A$.
          </p>
        </section>

        <section className="card" style={{ flex: '2 1 300px' }} aria-labelledby="cal-h">
          <div className="card-head">
            <h2 id="cal-h">When holds end</h2>
          </div>
          <ol className="calendar">
            {d.calendar.map((e) => (
              <li key={`${e.companyId}-${e.lotNo}`}>
                <span className="num strong">{shortDate(e.date)}</span>
                <span>
                  {e.companyName}
                  {e.lotCount > 1 ? ` · lot ${e.lotNo} of ${e.lotCount}` : ''}
                </span>
                <span className="num">{aud(e.value)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Shell>
  );
}
