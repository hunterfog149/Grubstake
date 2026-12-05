import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function PageHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}

type Tone = 'default' | 'good' | 'bad';
const toneClass: Record<Tone, string> = { default: '', good: 'text-success', bad: 'text-destructive' };

/** A headline number. With href, the whole card links to the screen that explains it. */
export function StatCard({ label, value, sub, icon: Icon, href, tone = 'default', subTone = 'default' }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: LucideIcon; href?: string; tone?: Tone; subTone?: Tone }) {
  const body = (
    <Card className={cn('h-full gap-0 px-5 py-4', href && 'transition-colors group-hover:border-foreground/20 group-hover:bg-muted/30')}>
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          {Icon && <Icon className="size-4" />}
          {label}
        </span>
        {href && <ArrowUpRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />}
      </div>
      <div className={cn('mt-2 text-2xl font-semibold tracking-tight tabular-nums', toneClass[tone])}>{value}</div>
      {sub && <div className={cn('mt-1 text-xs text-muted-foreground', toneClass[subTone])}>{sub}</div>}
    </Card>
  );
  return href ? (
    <Link href={href} className="group rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

/** A titled card for tables and lists; content runs edge to edge, footer holds the fine print. */
export function SectionCard({ title, description, action, footer, className, children, id }: { title: string; description?: React.ReactNode; action?: React.ReactNode; footer?: React.ReactNode; className?: string; children: React.ReactNode; id?: string }) {
  const headingId = id ?? `${title.toLowerCase().replace(/[^a-z]+/g, '-')}-h`;
  return (
    <Card className={cn('min-w-0 gap-0 overflow-hidden py-0', className)} aria-labelledby={headingId} role="region">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
        <div className="space-y-0.5">
          <h2 id={headingId} className="font-semibold">
            {title}
          </h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
      {footer && <div className="mt-auto border-t bg-muted/30 px-6 py-3 text-xs leading-relaxed text-muted-foreground">{footer}</div>}
    </Card>
  );
}

/** Table styling shared by every SectionCard table: aligned to the card's padding, quiet headers. */
export const tableClass = '[&_tr>*:first-child]:pl-6 [&_tr>*:last-child]:pr-6 [&_th]:h-9 [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground [&_td]:py-3';

/** Confirmation after a form saves, shown at the top of the page it returns to. */
export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex gap-2.5 rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-sm">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

/** Link to a company's profile (position, deals and filings). */
export const companyHref = (companyId: string, tab?: 'position' | 'deals' | 'company') => `/companies/${companyId}${tab ? `?tab=${tab}` : ''}`;

export function CompanyLink({ id, name, tab, className }: { id: string; name: string; tab?: 'position' | 'deals' | 'company'; className?: string }) {
  return (
    <Link href={companyHref(id, tab)} className={cn('font-medium underline-offset-4 hover:text-primary hover:underline', className)}>
      {name}
    </Link>
  );
}

/** Company name (linked to its profile when id is given) with a ticker line: "ASX:SBG · WA". */
export function CompanyCell({ name, detail, id, tab }: { name: string; detail?: React.ReactNode; id?: string; tab?: 'position' | 'deals' | 'company' }) {
  return (
    <div className="min-w-0">
      <div className="font-medium">{id ? <CompanyLink id={id} name={name} tab={tab} /> : name}</div>
      {detail && <div className="font-mono text-xs text-muted-foreground">{detail}</div>}
    </div>
  );
}
