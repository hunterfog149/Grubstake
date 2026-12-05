import { Download } from 'lucide-react';
import { PageHeader } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Card } from '@/components/ui/card';
import { getExposure } from '@/lib/data';
import { ImportForm } from './ImportForm';

export const dynamic = 'force-dynamic';

const COLUMNS: [string, string][] = [
  ['Name', 'Company name as you write it'],
  ['Ticker', 'CRL, ASX:CRL or ARG.V'],
  ['Shares', 'Whole shares held'],
  ['Cost', 'A$ value of the services paid in these shares'],
  ['Acquired', 'Issue date (optional; defaults to today)'],
  ['Hold until', 'Date the hold ends, or "free"'],
];

export default async function ImportPositions() {
  const ex = await getExposure();
  return (
    <Shell orgName={ex.org.name} overLimits={ex.overCount} asOf={ex.asOf}>
      <PageHeader title="Import positions" description="Bring in the share positions you track in a spreadsheet. Each row becomes a lot with its own cost and hold date." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="px-6 py-6 lg:col-span-2">
          <ImportForm />
        </Card>
        <Card className="h-fit gap-3 px-6 py-5 text-sm">
          <p className="font-medium">Columns the sheet needs</p>
          <dl className="grid gap-2">
            {COLUMNS.map(([name, desc]) => (
              <div key={name}>
                <dt className="font-mono text-xs font-medium">{name}</dt>
                <dd className="text-muted-foreground">{desc}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted-foreground">Other column names work too (Company, Code, Qty, Cost basis, Issue date, Escrow until). Dates can be 21/12/2026, 21-Dec-2026 or 2026-12-21.</p>
          <a href="/positions-template.csv" download className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
            <Download className="size-4" aria-hidden="true" />
            Download a blank template
          </a>
        </Card>
      </div>
    </Shell>
  );
}
