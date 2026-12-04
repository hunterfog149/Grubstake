import Link from 'next/link';

type Page = 'desk' | 'positions' | 'exposure';

/** The contractor app's side menu. Screens not built yet show as "soon" (see README, What's next). */
export function Shell({ current, orgName, overLimits, children }: { current: Page; orgName: string; overLimits: number; children: React.ReactNode }) {
  const link = (page: Page, href: string, label: string, extra?: React.ReactNode) => (
    <Link href={href} aria-current={current === page ? 'page' : undefined}>
      {label}
      {extra}
    </Link>
  );
  const soon = (label: string) => (
    <span className="soon" aria-disabled="true">
      {label} <small>soon</small>
    </span>
  );
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand">
          <b>Grubstake</b>
          <span>{orgName}</span>
        </div>
        {link('desk', '/', 'Deal desk')}
        {soon('Requests')}
        {soon('Deals')}
        {link('positions', '/positions', 'Positions')}
        {link('exposure', '/exposure', 'Exposure', overLimits > 0 ? <span className="count" aria-label={`${overLimits} limits over`}>{overLimits}</span> : null)}
        {soon('Criteria and limits')}
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
