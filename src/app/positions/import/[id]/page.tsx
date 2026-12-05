import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/Page';
import { Shell } from '@/components/Shell';
import { Badge } from '@/components/ui/badge';
import { getExposure } from '@/lib/data';
import { getImport, needsConfirming } from '@/lib/holdings';
import { nameSimilarity, normalizeTicker } from '@/lib/calc/importMatch';
import { mediumDate } from '@/lib/format';
import { ReviewForm, type ReviewRow } from './ReviewForm';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReviewImport(props: PageProps<'/positions/import/[id]'>) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const [review, ex] = await Promise.all([getImport(id), getExposure()]);
  if (!review) notFound();

  const rows: ReviewRow[] = review.rows.map((r) => {
    const notes: string[] = [];
    let state: ReviewRow['state'];
    if (r.status === 'imported') state = 'added';
    else if (r.status === 'no_match') {
      state = 'blocked';
      notes.push(r.fileTicker ? `No listed company with ticker ${r.fileTicker}.` : 'No ticker in this row.');
    } else if (r.status === 'missing_field') {
      state = 'blocked';
      if (r.missing.length) notes.push(`Missing ${r.missing.join(', ')}.`);
      notes.push(...r.problems.map((p) => `${p[0].toUpperCase()}${p.slice(1)}.`));
    } else if (needsConfirming(r.status, r.duplicate)) {
      state = 'confirm';
      const t = normalizeTicker(r.fileTicker);
      if (!t.wasCanonical && r.company) notes.push(`Ticker written as ${r.fileTicker}; matched to ${r.company.exchange}:${r.company.ticker}.`);
      if (r.company && nameSimilarity(r.fileName, r.company.name) < 0.8) notes.push(`Name in the file is "${r.fileName}".`);
      if (r.duplicate) notes.push('Looks like a lot already in your positions (same company and shares).');
    } else state = 'ready';
    if (state !== 'blocked' && state !== 'added' && !r.acquiredOn) notes.push(`No acquired date; ${mediumDate(review.uploadedOn)} will be used.`);
    return {
      id: r.id,
      rowNo: r.rowNo,
      fileName: r.fileName,
      fileTicker: r.fileTicker,
      company: r.company ? { id: r.company.id, name: r.company.name, code: `${r.company.exchange}:${r.company.ticker}` } : null,
      shares: r.shares,
      cost: r.cost,
      acquiredOn: r.acquiredOn ? mediumDate(r.acquiredOn) : null,
      hold: r.holdFree ? 'Free to sell' : r.holdUntil ? mediumDate(r.holdUntil) : null,
      state,
      notes,
    };
  });
  const done = review.import.status === 'imported';

  return (
    <Shell orgName={ex.org.name} overLimits={ex.overCount} asOf={ex.asOf}>
      <PageHeader
        title="Review import"
        description={
          <>
            {review.import.filename} · uploaded {mediumDate(review.uploadedOn)} · {rows.length} row{rows.length === 1 ? '' : 's'}
          </>
        }
      >
        {done ? <Badge variant="success">Added to positions</Badge> : <Badge variant="warning">Not added yet</Badge>}
      </PageHeader>
      <ReviewForm importId={id} rows={rows} done={done} />
      {!done && (
        <p className="text-sm text-muted-foreground">
          Something wrong in the file? Fix it and{' '}
          <Link href="/positions/import" className="font-medium text-primary hover:underline">
            import it again
          </Link>
          . This review is only kept for reference until you add it.
        </p>
      )}
    </Shell>
  );
}
