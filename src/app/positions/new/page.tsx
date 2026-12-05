import { FileSpreadsheet } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Card } from '@/components/ui/card';
import { formOptions } from '@/lib/holdings';
import { getExposure } from '@/lib/data';
import { HoldingForm } from './HoldingForm';

export const dynamic = 'force-dynamic';

export default async function AddHolding(props: PageProps<'/positions/new'>) {
  const { company } = await props.searchParams;
  const [opts, ex] = await Promise.all([formOptions(), getExposure()]);

  return (
    <Shell orgName={opts.org.name} overLimits={ex.overCount} asOf={ex.asOf}>
      <PageHeader title="Add a holding" description="Shares you already hold, for example from a deal agreed before Grubstake." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="px-6 py-6 lg:col-span-2">
          <HoldingForm companies={opts.companies} defaultCompanyId={typeof company === 'string' ? company : undefined} today={opts.today} />
        </Card>
        <Card className="h-fit gap-3 px-6 py-5 text-sm">
          <FileSpreadsheet className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">Several holdings?</p>
          <p className="text-muted-foreground">Import them from your spreadsheet in one go. Each row is matched to a listed company before anything is added.</p>
          <Link href="/positions/import" className="font-medium text-primary hover:underline">
            Import spreadsheet
          </Link>
        </Card>
      </div>
    </Shell>
  );
}
