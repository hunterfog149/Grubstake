import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { getDealDesk } from '@/lib/data';
import { aud, audSigned, int, longDate, pct, shortDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

const dimLabel: Record<string, string> = { company: 'per company', commodity: 'per commodity', country: 'per country' };

export default async function DealDesk() {
  const d = await getDealDesk();
  const newRequests = d.requests.filter((r) => r.statusLabel === 'New').length;
  const holdValue = d.holdsSoon.reduce((a, h) => a + h.value, 0);
  const firstHold = d.holdsSoon[0];

  return (
    <Shell current="desk" orgName={d.org.name} overLimits={d.overCount}>
      <div className="head">
        <div>
          <div className="eyebrow">{longDate(d.asOf)}</div>
          <h1>Deal desk</h1>
        </div>
      </div>

      <div className="kpis">
        <Link href="/positions" className="kpi">
          <div className="label">Book value, {d.positions.length} positions</div>
          <div className="value">{aud(d.summary.book)}</div>
          <div className={`sub ${d.summary.difference >= 0 ? 'pos' : 'neg'}`}>{audSigned(d.summary.difference)} vs services value</div>
        </Link>
        <Link href="/exposure" className="kpi">
          <div className="label">Limit breaches</div>
          <div className={`value ${d.overs.length ? 'neg' : ''}`}>{d.overs.length}</div>
          <div className="sub">
            {d.overs.length ? d.overs.map((o) => `${o.key.split(' ')[0]} ${pct(o.share)}`).join(', ') + ` (limit ${d.overs[0].limitPct}%)` : 'All within your limits'}
          </div>
        </Link>
        <Link href="/exposure" className="kpi">
          <div className="label">Holds ending in 30 days</div>
          <div className="value">{aud(holdValue)}</div>
          <div className="sub">{firstHold ? `${firstHold.companyName} · ${shortDate(firstHold.date)}` : 'None'}</div>
        </Link>
        <div className="kpi">
          <div className="label">New requests</div>
          <div className="value">{newRequests}</div>
          <div className="sub">Match your criteria</div>
        </div>
      </div>

      <div className="row">
        <section className="card scroll" style={{ flex: '3 1 560px' }} aria-labelledby="req-h">
          <div className="card-head">
            <h2 id="req-h">Requests matching your criteria</h2>
          </div>
          <table className="data" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Company</th>
                <th>Program</th>
                <th className="r">In shares</th>
                <th>Cash runway</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {d.requests.map((r) => (
                <tr key={r.programId}>
                  <td>
                    <span className="co-link">{r.company.name}</span>
                    <div className="sub-line">
                      {r.company.exchange}:{r.company.ticker} · {r.company.region === 'Western Australia' ? 'WA' : r.company.region === 'New South Wales' ? 'NSW' : r.company.country}
                    </div>
                  </td>
                  <td>
                    {int(r.metres)} m {r.drillType} · {aud(r.budget)}
                  </td>
                  <td className="r num" style={{ whiteSpace: 'nowrap' }}>
                    {aud(r.inShares)} · {Math.round(r.sharePct)}%
                  </td>
                  <td>
                    {r.runway === null ? (
                      <span className="muted">No filing</span>
                    ) : (
                      <span className={`badge ${r.runway < 6 ? 'warn' : 'good'}`}>{r.runway < 6 ? `~${Math.round(r.runway)} months` : `${Math.round(r.runway)} months`}</span>
                    )}
                  </td>
                  <td>
                    {r.statusLabel === 'New' ? (
                      <>
                        <span className="strong">New</span> · {r.submittedAt ? shortDate(r.submittedAt.toISOString().slice(0, 10)) : ''}
                      </>
                    ) : (
                      r.statusLabel
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card" style={{ flex: '2 1 320px' }} aria-labelledby="al-h">
          <div className="card-head">
            <h2 id="al-h">Alerts</h2>
          </div>
          <ul className="alerts">
            {d.alerts.map(({ alert, companyName }) => {
              const p = alert.payload as Record<string, unknown>;
              if (alert.type === 'limit')
                return (
                  <li key={alert.id}>
                    <span className="badge bad tag">LIMIT</span>
                    <span>
                      {String(p.key)} is <b>{Number(p.sharePct).toFixed(1)}%</b> of your book, above your {String(p.limitPct)}% {dimLabel[String(p.dimension)]} limit. <Link href="/exposure">See exposure</Link>
                    </span>
                  </li>
                );
              if (alert.type === 'hold')
                return (
                  <li key={alert.id}>
                    <span className="badge tag">HOLD</span>
                    <span>
                      {companyName} hold ends <b>{shortDate(String(p.date))}</b>: {aud(Number(p.value))} becomes free to sell.
                    </span>
                  </li>
                );
              if (alert.type === 'price')
                return (
                  <li key={alert.id}>
                    <span className="badge warn tag">PRICE</span>
                    <span>
                      {companyName} is down {Math.round(Math.abs(Number(p.change)) * 100)}% in 30 trading days, now A${Number(p.close).toFixed(3)}.
                    </span>
                  </li>
                );
              if (alert.type === 'issuance_due')
                return (
                  <li key={alert.id}>
                    <span className="badge warn tag">ISSUE</span>
                    <span>
                      {companyName} shares for {String(p.invoiceNo)} are {p.overdue ? 'overdue' : 'due'} {shortDate(String(p.dueBy))}.
                    </span>
                  </li>
                );
              return (
                <li key={alert.id}>
                  <span className="badge tag">NEWS</span>
                  <span>
                    {String(p.headline)} on {shortDate(String(p.date))}.
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="card scroll" aria-labelledby="deal-h">
        <div className="card-head">
          <h2 id="deal-h">Signed deals in progress</h2>
        </div>
        <table className="data" style={{ minWidth: 640 }}>
          <thead>
            <tr>
              <th>Company</th>
              <th>Stage</th>
              <th>Next step</th>
              <th className="r">Shares owed</th>
            </tr>
          </thead>
          <tbody>
            {d.deals.map((x) => (
              <tr key={x.id}>
                <td>
                  <span className="co-link">{x.company.name}</span> <span className="sub-line">{x.company.exchange}:{x.company.ticker}</span>
                </td>
                <td>{x.stage}</td>
                <td>{x.nextStep}</td>
                <td className={`r num ${x.owedShares ? 'strong' : 'muted'}`}>{x.owedShares ? int(x.owedShares) : 'None yet'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Shell>
  );
}
