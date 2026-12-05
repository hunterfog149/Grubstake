import { cookies } from 'next/headers';
import { CalendarDays } from 'lucide-react';
import { AppSidebar } from '@/components/AppSidebar';
import { NewMenu } from '@/components/NewMenu';
import { SearchCommand } from '@/components/SearchCommand';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { longDate, mediumDate } from '@/lib/format';
import { getSearchIndex } from '@/lib/search';

/** App frame: collapsible sidebar (13rem, or a 3rem icon rail) and a slim top bar with search in the middle. */
export async function Shell({ orgName, overLimits, asOf, children }: { orgName: string; overLimits: number; asOf: string; children: React.ReactNode }) {
  // The sidebar remembers whether it was collapsed (the cookie is set by SidebarProvider).
  const [cookieStore, searchDocs] = await Promise.all([cookies(), getSearchIndex()]);
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false';

  return (
    <SidebarProvider defaultOpen={defaultOpen} style={{ '--sidebar-width': '13rem' } as React.CSSProperties}>
      <AppSidebar orgName={orgName} overLimits={overLimits} />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
            <span className="hidden truncate text-sm text-muted-foreground lg:inline">{orgName}</span>
          </div>
          <div className="flex shrink-0 justify-center sm:w-full sm:max-w-md">
            <SearchCommand docs={searchDocs} />
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
            <span className="hidden items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground md:inline-flex">
              <CalendarDays className="size-3.5" />
              <span className="xl:hidden">{mediumDate(asOf)}</span>
              <span className="hidden xl:inline">Prices as of {longDate(asOf)}</span>
            </span>
            <NewMenu />
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
