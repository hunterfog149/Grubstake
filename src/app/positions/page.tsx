import { Shell } from '@/components/Shell';
import { getPositions } from '@/lib/data';
import { int, price, signed } from '@/lib/format';

export const dynamic = 'force-dynamic';

const kindBadge: Record<string, string> = { Owed: 'warn', Sale: '', Issued: 'good', Imported: '', Correction: 'bad' };

export default async function Positions() {
  const d = await getPositions();
  return (
    <Shell current="positions" orgName={d.org.name} overLimits={d.overCount}>
      <div className="head">
        <div>
          <div className="eyebrow">Prices at {d.asOf} close · values in A$</div>
          <h1>Positions</h1>
        </div>
      </div>

      <section className="card scroll" aria-label="Positions">
        <table className="data" style={{ minWidth: 900 }}>
          <thead>
            <tr>
              <th>Company</th>
              <th>Commodity</th>
              <th className="r">Shares</th>
              <th className="r">Cost / sh</th>
              <th className="r">Price</th>
              <th className="r">Cost basis</th>
              <th className="r">Value</th>
              <th className="r">Gain / loss</th>
              <th>Next hold ends</th>
            </tr>
          </thead>
          <tbody className="num">
            {d.positions.map((p) => (
              <tr key={p.companyId}>
                <td style={{ fontFamily: 'var(--sans)' }}>
                  <span className="co-link">{p.company.name}</span>
                  <div className="sub-line">
                    {p.company.exchange}:{p.company.ticker} · {p.sourceLabel}
                  </div>
                </td>
                <td style={{ fontFamily: 'var(--sans)' }}>{p.company.primaryCommodity}</td>
                <td className="r">{int(p.shares)}</td>
                <td className="r">{price(p.costPerShare)}</td>
                <td className="r">{price(p.price)}</td>
                <td className="r">{int(p.costBasis)}</td>
                <td className="r strong">{int(p.value)}</td>
                <td className={`r ${p.gain >= 0 ? 'pos' : 'neg'}`}>{signed(p.gain)}</td>
                <td>{p.nextHoldEnd ?? <span className="pos" style={{ fontFamily: 'var(--sans)' }}>Free to sell</span>}</td>
              </tr>
            ))}
            <tr className="total">
              <td style={{ fontFamily: 'var(--sans)' }}>Total</td>
              <td />
              <td />
              <td />
              <td />
              <td className="r">{int(d.summary.cost)}</td>
              <td className="r">{int(d.summary.book)}</td>
              <td className={`r ${d.summary.difference >= 0 ? 'pos' : 'neg'}`}>{signed(d.summary.difference)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </section>
      <p className="muted" style={{ margin: '-12px 0 0', fontSize: 13 }}>
        Cost basis is the value of the services paid in shares. Each share traces to a signed agreement and an invoice, or to the spreadsheet row it was imported from.
      </p>

      <section className="card scroll" aria-labelledby="act-h">
        <div className="card-head">
          <h2 id="act-h">Ledger activity</h2>
        </div>
        <table className="data" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Entry</th>
              <th>Company</th>
              <th className="r">Shares</th>
              <th className="r">Price</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {d.activity.map((a) => (
              <tr key={a.key}>
                <td className="num">{a.date}</td>
                <td>
                  <span className={`badge ${kindBadge[a.kind]}`}>{a.kind}</span>
                </td>
                <td>{a.company}</td>
                <td className="r num">{a.shares > 0 ? `+${int(a.shares)}` : `−${int(-a.shares)}`}</td>
                <td className="r num">{price(a.price)}</td>
                <td>{a.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">Entries are never edited. A correction is a new entry with a reason, linked to the one it fixes.</p>
      </section>
    </Shell>
  );
}
