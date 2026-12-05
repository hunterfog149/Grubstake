import Link from 'next/link';
import { PageHeader } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Card } from '@/components/ui/card';
import { getExposure } from '@/lib/data';
import { formOptions } from '@/lib/holdings';
import { SaleForm } from './SaleForm';

export const dynamic = 'force-dynamic';

export default async function RecordSale(props: PageProps<'/positions/sale'>) {
  const { company } = await props.searchParams;
  const [opts, ex] = await Promise.all([formOptions(), getExposure()]);

  return (
    <Shell orgName={opts.org.name} overLimits={ex.overCount} asOf={ex.asOf}>
      <PageHeader title="Record a sale" description="Shares sold on market, from the broker note. Only shares whose hold has ended can be sold." />
      <Card className="max-w-3xl px-6 py-6">
        {opts.held.length ? (
          <SaleForm held={opts.held} defaultCompanyId={typeof company === 'string' ? company : undefined} today={opts.today} />
        ) : (
          <p className="text-sm text-muted-foreground">
            You don&apos;t hold any shares yet.{' '}
            <Link href="/positions/new" className="font-medium text-primary hover:underline">
              Add a holding
            </Link>{' '}
            first.
          </p>
        )}
      </Card>
    </Shell>
  );
}
